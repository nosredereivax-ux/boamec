(function () {
  "use strict";

  const pdvState = {
    search: "",
    quantity: 1,
    clientName: "",
    discountType: "value", // "value" | "percent"
    discountValue: 0,
    paymentMethod: "Pix",
    cashReceived: 0,
    cart: [],
    lastReceipt: null,
  };

  function getProductsList() {
    return Array.isArray(state.products)
      ? state.products.filter((p) => (p.status || "ativo") === "ativo")
      : [];
  }

  function getProductStock(prod) {
    return Number(prod.stockQty ?? prod.estoque_atual ?? 0);
  }

  function getProductPrice(prod) {
    return Number(prod.price ?? prod.preco_venda ?? 0);
  }

  function getProductCode(prod) {
    return prod.code || prod.codigo || "";
  }

  function getProductName(prod) {
    return prod.name || prod.nome || "Produto";
  }

  function getProductImage(prod) {
    return prod.imageUrl || prod.imagem_url || "";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function calcTotals() {
    const subtotal = pdvState.cart.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
      0
    );
    const rawDisc = Math.max(0, Number(pdvState.discountValue || 0));
    const discount =
      pdvState.discountType === "percent"
        ? Math.min(subtotal, (subtotal * Math.min(100, rawDisc)) / 100)
        : Math.min(subtotal, rawDisc);
    const total = Math.max(0, subtotal - discount);
    const cashReceived = Math.max(0, Number(pdvState.cashReceived || 0));
    const change =
      pdvState.paymentMethod === "Dinheiro" ? Math.max(0, cashReceived - total) : 0;

    return { subtotal, discount, total, change };
  }

  function addToPdvCart(productId, qtyToAdd = null) {
    const prod = getProductsList().find((p) => String(p.id) === String(productId));
    if (!prod) return;

    const stock = getProductStock(prod);
    if (stock <= 0) {
      if (typeof toast === "function") toast("Produto sem estoque disponível.");
      return;
    }

    const desiredQty = Math.max(1, Number(qtyToAdd ?? pdvState.quantity ?? 1) || 1);
    const existing = pdvState.cart.find((item) => String(item.id) === String(prod.id));
    const currentInCart = existing ? existing.qty : 0;

    if (currentInCart + desiredQty > stock) {
      if (typeof toast === "function") {
        toast(`Estoque disponível: ${stock} un.`);
      }
      return;
    }

    if (existing) {
      existing.qty += desiredQty;
    } else {
      pdvState.cart.push({
        id: prod.id,
        name: getProductName(prod),
        code: getProductCode(prod),
        price: getProductPrice(prod),
        stock,
        qty: desiredQty,
      });
    }

    pdvState.quantity = 1;
    pdvState.lastReceipt = null;
    renderPdvScreen();
  }

  function changeCartQty(index, delta) {
    const item = pdvState.cart[index];
    if (!item) return;

    const nextQty = item.qty + delta;
    if (nextQty <= 0) {
      pdvState.cart.splice(index, 1);
    } else if (nextQty > item.stock) {
      if (typeof toast === "function") {
        toast(`Limite do estoque: ${item.stock} un.`);
      }
      return;
    } else {
      item.qty = nextQty;
    }
    renderPdvScreen();
  }

  function removeCartItem(index) {
    pdvState.cart.splice(index, 1);
    renderPdvScreen();
  }

  function clearPdvCart() {
    pdvState.cart = [];
    pdvState.discountValue = 0;
    pdvState.cashReceived = 0;
    pdvState.clientName = "";
    pdvState.lastReceipt = null;
    renderPdvScreen();
  }

  async function finalizePdvSale() {
    if (!pdvState.cart.length) {
      if (typeof toast === "function") toast("Adicione ao menos um produto ao carrinho.");
      return;
    }

    const { subtotal, discount, total, change } = calcTotals();
    if (pdvState.paymentMethod === "Dinheiro" && Number(pdvState.cashReceived || 0) < total) {
      if (typeof toast === "function") toast("Valor recebido em dinheiro é menor que o total.");
      return;
    }

    for (const item of pdvState.cart) {
      const prod = (state.products || []).find((p) => String(p.id) === String(item.id));
      if (prod) {
        const nextStock = Math.max(0, getProductStock(prod) - item.qty);
        prod.stockQty = nextStock;
        prod.estoque_atual = nextStock;
      }
    }

    // Registra venda concluída também como OS paga/balcão ou registro rápido no estado
    const saleNumber = ++state.sequence;
    const saleId = String(saleNumber).padStart(4, "0");
    const saleRecord = {
      id: saleId,
      client: pdvState.clientName.trim() || "Venda Balcão / Consumidor Final",
      phone: "",
      plate: "BALCÃO",
      vehicle: "Venda avulsa (PDV)",
      color: "",
      mechanic: "Balcão",
      status: "Paga",
      statusKey: "paid",
      value: total,
      openedAt: new Date().toISOString(),
      km: "",
      complaint: `Venda PDV (${pdvState.paymentMethod})`,
      paid: true,
      paymentMethod: pdvState.paymentMethod,
      services: [],
      parts: pdvState.cart.map((i) => ({
        name: `${i.name} (${i.qty}x)`,
        value: Number(i.price || 0) * Number(i.qty || 0),
      })),
    };

    state.orders = [saleRecord, ...(state.orders || [])];
    if (typeof saveState === "function") saveState();

    let syncError = null;
    if (window.BOAMEC_BACKEND?.enabled && typeof window.BOAMEC_BACKEND.syncSavePdvSale === "function") {
      try {
        await window.BOAMEC_BACKEND.syncSavePdvSale({
          numero: saleNumber,
          items: pdvState.cart,
          clientName: saleRecord.client,
          paymentMethod: pdvState.paymentMethod,
          subtotal,
          discount,
          total,
        });
      } catch (err) {
        syncError = err;
        console.error("[BOAMEC PDV] Erro ao sincronizar venda:", err);
      }
    }

    pdvState.lastReceipt = {
      code: saleId,
      date: new Date().toLocaleString("pt-BR"),
      client: saleRecord.client,
      paymentMethod: pdvState.paymentMethod,
      items: pdvState.cart.map((i) => ({ ...i })),
      subtotal,
      discount,
      total,
      change,
    };

    pdvState.cart = [];
    pdvState.discountValue = 0;
    pdvState.cashReceived = 0;
    pdvState.clientName = "";

    renderPdvScreen();
    if (typeof renderAll === "function") renderAll();
    if (typeof toast === "function") {
      toast(
        syncError
          ? "Venda salva localmente, mas não sincronizou com o servidor."
          : "Venda finalizada com sucesso!"
      );
    }
  }

  function printPdvReceipt() {
    if (!pdvState.lastReceipt) return;
    const r = pdvState.lastReceipt;
    const rows = r.items
      .map(
        (i) =>
          `<tr><td>${escapeHtml(i.name)} (${i.qty}x)</td><td style="text-align:right;">${money(
            i.price * i.qty
          )}</td></tr>`
      )
      .join("");
    const html = `
      <div class="print-os">
        <div class="print-os-header">
          <strong>${escapeHtml(state.company?.tradeName || "BOAMEC")}</strong>
          <span>Comprovante de Venda PDV — ${escapeHtml(r.code)}</span>
          <span>${escapeHtml(r.date)}</span>
        </div>
        <div class="print-grid">
          <span><b>Cliente:</b> ${escapeHtml(r.client)}</span>
          <span><b>Pagamento:</b> ${escapeHtml(r.paymentMethod)}</span>
        </div>
        <table class="print-table">
          <thead><tr><th>Item</th><th style="text-align:right;">Valor</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="print-total">
          <strong>Total</strong>
          <strong>${money(r.total)}</strong>
        </div>
      </div>
    `;
    if (typeof showModal === "function") {
      showModal(
        "Comprovante PDV",
        r.code,
        html,
        `<button class="danger" data-action="confirm-print" type="button">Imprimir</button><button data-action="close-modal" type="button">Fechar</button>`,
        "print-modal"
      );
    }
  }

  function renderPdvScreen() {
    const container = $("screen-pdv");
    if (!container) return;

    const q = norm(pdvState.search);
    const filteredProducts = getProductsList().filter((p) => {
      if (!q) return true;
      return [getProductName(p), getProductCode(p)].some((v) => norm(v).includes(q));
    });

    const clientOptions = (state.clients || [])
      .map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`)
      .join("");

    const { subtotal, discount, total, change } = calcTotals();

    const productsHtml = filteredProducts.length
      ? filteredProducts
          .map((prod) => {
            const stock = getProductStock(prod);
            const price = getProductPrice(prod);
            const code = getProductCode(prod);
            const name = getProductName(prod);
            const img = getProductImage(prod);
            return `
              <button class="module-item" data-pdv-add="${escapeHtml(prod.id)}" type="button" style="text-align:left;width:100%;display:flex;justify-content:space-between;align-items:center;gap:12px;">
                <div style="display:flex;align-items:center;gap:12px;">
                  ${
                    img
                      ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(name)}" style="width:44px;height:44px;object-fit:cover;border-radius:8px;" />`
                      : ""
                  }
                  <div>
                    <strong>${escapeHtml(name)}</strong>
                    <span>${code ? `SKU: ${escapeHtml(code)} · ` : ""}Estoque: ${stock} un.</span>
                  </div>
                </div>
                <strong>${money(price)}</strong>
              </button>
            `;
          })
          .join("")
      : `<div class="empty-state">Nenhum produto encontrado para "${escapeHtml(pdvState.search)}".</div>`;

    const cartHtml = pdvState.cart.length
      ? pdvState.cart
          .map(
            (item, idx) => `
              <div class="module-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div>
                  <strong>${escapeHtml(item.name)}</strong>
                  <span>${item.qty}x ${money(item.price)} = ${money(item.qty * item.price)}</span>
                </div>
                <div class="module-actions-inline">
                  <button data-pdv-qty="${idx}:-1" type="button">-</button>
                  <button data-pdv-qty="${idx}:1" type="button">+</button>
                  <button data-pdv-remove="${idx}" type="button">Remover</button>
                </div>
              </div>
            `
          )
          .join("")
      : `<div class="empty-state">Carrinho vazio. Clique em um produto para adicionar.</div>`;

    const receiptHtml = pdvState.lastReceipt
      ? `
        <div class="confirm-card" style="margin-top:16px;">
          <strong>Venda concluída (${escapeHtml(pdvState.lastReceipt.code)})</strong>
          <span>Cliente: ${escapeHtml(pdvState.lastReceipt.client)} · ${escapeHtml(
            pdvState.lastReceipt.paymentMethod
          )}</span>
          <span>Total pago: ${money(pdvState.lastReceipt.total)}</span>
          <div class="action-row" style="margin-top:10px;">
            <button class="soft-button" data-pdv-print type="button">Imprimir comprovante</button>
            <button class="soft-button" data-pdv-clear type="button">Nova venda</button>
          </div>
        </div>
      `
      : "";

    container.innerHTML = `
      <header class="topbar compact">
        <div>
          <p class="eyebrow">Caixa rápido</p>
          <h1 id="pdv-title">PDV — Venda avulsa</h1>
        </div>
        <button class="secondary-button" data-screen="home" type="button">Voltar ao início</button>
      </header>

      <div class="schedule-grid">
        <section class="schedule-panel">
          <div class="section-heading compact-heading">
            <h2>Produtos</h2>
          </div>
          <div class="form-grid" style="margin-bottom:12px;">
            <label class="field" style="max-width:110px;">
              <span>Qtd</span>
              <input id="pdv-qty-input" type="number" min="1" value="${escapeHtml(pdvState.quantity)}" />
            </label>
            <label class="field">
              <span>Buscar por nome ou código/SKU</span>
              <input id="pdv-search-input" type="search" value="${escapeHtml(pdvState.search)}" placeholder="Digite o nome ou código..." />
            </label>
          </div>
          <div class="module-list" style="max-height:420px;overflow-y:auto;">
            ${productsHtml}
          </div>
        </section>

        <section class="schedule-panel">
          <div class="section-heading compact-heading">
            <h2>Carrinho</h2>
            ${
              pdvState.cart.length
                ? `<button class="text-button" data-pdv-clear type="button">Limpar</button>`
                : ""
            }
          </div>

          <div class="module-list" style="margin-bottom:14px;">
            ${cartHtml}
          </div>

          <label class="field">
            <span>Cliente (opcional)</span>
            <input id="pdv-client-input" list="pdv-clients-datalist" value="${escapeHtml(pdvState.clientName)}" placeholder="Venda Balcão / Consumidor Final" />
            <datalist id="pdv-clients-datalist">${clientOptions}</datalist>
          </label>

          <div class="form-grid">
            <label class="field">
              <span>Desconto</span>
              <input id="pdv-discount-value" type="number" min="0" step="0.01" value="${escapeHtml(pdvState.discountValue)}" />
            </label>
            <label class="field">
              <span>Tipo desconto</span>
              <select id="pdv-discount-type">
                <option value="value" ${pdvState.discountType === "value" ? "selected" : ""}>Valor (R$)</option>
                <option value="percent" ${pdvState.discountType === "percent" ? "selected" : ""}>Porcentagem (%)</option>
              </select>
            </label>
          </div>

          <label class="field">
            <span>Forma de pagamento</span>
            <select id="pdv-payment-method">
              <option value="Pix" ${pdvState.paymentMethod === "Pix" ? "selected" : ""}>PIX</option>
              <option value="Dinheiro" ${pdvState.paymentMethod === "Dinheiro" ? "selected" : ""}>Dinheiro</option>
              <option value="Cartão de Crédito" ${
                pdvState.paymentMethod === "Cartão de Crédito" ? "selected" : ""
              }>Cartão de Crédito</option>
              <option value="Cartão de Débito" ${
                pdvState.paymentMethod === "Cartão de Débito" ? "selected" : ""
              }>Cartão de Débito</option>
            </select>
          </label>

          ${
            pdvState.paymentMethod === "Dinheiro"
              ? `
                <label class="field">
                  <span>Valor recebido (R$)</span>
                  <input id="pdv-cash-received" type="number" min="0" step="0.01" value="${escapeHtml(pdvState.cashReceived)}" />
                </label>
                <div class="detail-row">
                  <span>Troco</span>
                  <strong>${money(change)}</strong>
                </div>
              `
              : ""
          }

          <div class="detail-row">
            <span>Subtotal</span>
            <strong>${money(subtotal)}</strong>
          </div>
          <div class="detail-row">
            <span>Desconto</span>
            <strong>- ${money(discount)}</strong>
          </div>
          <div class="detail-row">
            <span>Total a pagar</span>
            <strong>${money(total)}</strong>
          </div>

          <button class="primary-button" data-pdv-finish type="button" style="width:100%;margin-top:12px;" ${
            pdvState.cart.length ? "" : "disabled"
          }>
            Finalizar Venda
          </button>

          ${receiptHtml}
        </section>
      </div>
    `;

    if (typeof renderIcons === "function") renderIcons(container);
  }

  document.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-pdv-add]");
    if (addBtn) {
      addToPdvCart(addBtn.dataset.pdvAdd);
      return;
    }

    const qtyBtn = e.target.closest("[data-pdv-qty]");
    if (qtyBtn) {
      const [idxStr, deltaStr] = qtyBtn.dataset.pdvQty.split(":");
      changeCartQty(Number(idxStr), Number(deltaStr));
      return;
    }

    const remBtn = e.target.closest("[data-pdv-remove]");
    if (remBtn) {
      removeCartItem(Number(remBtn.dataset.pdvRemove));
      return;
    }

    if (e.target.closest("[data-pdv-clear]")) {
      clearPdvCart();
      return;
    }

    if (e.target.closest("[data-pdv-finish]")) {
      finalizePdvSale();
      return;
    }

    if (e.target.closest("[data-pdv-print]")) {
      printPdvReceipt();
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "pdv-search-input") {
      pdvState.search = e.target.value;
      renderPdvScreen();
      const input = $("pdv-search-input");
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    } else if (e.target.id === "pdv-qty-input") {
      pdvState.quantity = Math.max(1, Number(e.target.value || 1) || 1);
    } else if (e.target.id === "pdv-client-input") {
      pdvState.clientName = e.target.value;
    } else if (e.target.id === "pdv-discount-value") {
      pdvState.discountValue = Number(e.target.value || 0);
      renderPdvScreen();
    } else if (e.target.id === "pdv-cash-received") {
      pdvState.cashReceived = Number(e.target.value || 0);
      renderPdvScreen();
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "pdv-discount-type") {
      pdvState.discountType = e.target.value;
      renderPdvScreen();
    } else if (e.target.id === "pdv-payment-method") {
      pdvState.paymentMethod = e.target.value;
      renderPdvScreen();
    }
  });

  const openScreen = window.setScreen;
  window.setScreen = function (screen) {
    openScreen(screen);
    if (screen === "pdv" && document.getElementById("screen-pdv")?.classList.contains("active")) {
      renderPdvScreen();
    }
  };

  window.BOAMEC_PDV = {
    render: renderPdvScreen,
  };
})();
