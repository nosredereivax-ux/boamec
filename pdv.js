(function () {
  "use strict";

  const pdvState = {
    search: "",
    quantity: 1,
    discount: 0,
    discountDraft: "0",
    isEditingDiscount: false,
    discountType: "amount",
    paymentMethod: "PIX",
    customerLabel: "Venda Balcão / Consumidor Final",
    activeOrder: null,
    salesHistory: [],
    openOrders: [],
    salesPage: 1,
    salesPageSize: 10,
    ordersPage: 1,
    ordersPageSize: 10,
    lastReceiptHtml: "",
    lastCompletedSale: null,
    postSaleModalOpen: false,
    quickSaleMode: false,
    clockTimer: null,
    remoteProducts: []
  };

  const $pdv = (selector, root = document) => root.querySelector(selector);
  const $$pdv = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function formatMoney(value) {
    const num = Number(value) || 0;
    return num.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    });
  }

  function formatNumberInput(value) {
    const num = Number(value) || 0;
    return num.toFixed(2).replace(".", ",");
  }

  function parseMoneyInput(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
    if (!raw && raw !== 0) return 0;
    const str = String(raw).trim();
    if (!str) return 0;
    const cleaned = str
      .replace(/[^\d,.-]/g, "")
      .replace(/\.(?=\d{3}(?:,|$))/g, "")
      .replace(",", ".");
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function formatDateTime(isoOrDate) {
    const d = isoOrDate ? new Date(isoOrDate) : new Date();
    if (Number.isNaN(d.getTime())) return "--/--/---- --:--";
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function formatTimeOnly(dateObj = new Date()) {
    return dateObj.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  function formatShortDate(dateObj = new Date()) {
    return dateObj.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function formatElapsed(openedAtIso) {
    if (!openedAtIso) return "--:--:--";
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(openedAtIso).getTime()) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
    const s = String(diffSec % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function notify(message, type = "info") {
    if (typeof window.toast === "function") {
      window.toast(message, type);
      return;
    }
    console.log(`[PDV ${type.toUpperCase()}]:`, message);
  }

  function getAppState() {
    try {
      if (typeof state !== "undefined" && state && typeof state === "object") {
        return state;
      }
    } catch (_) {}
    return window.state || {};
  }

  function clearExternalQuickSaleFlags() {
    pdvState.postSaleModalOpen = false;
    pdvState.quickSaleMode = false;

    const st = getAppState();
    if (st && typeof st === "object") {
      if ("pdvQuickSaleOpen" in st) st.pdvQuickSaleOpen = false;
      if ("quickSaleOpen" in st) st.quickSaleOpen = false;
      if ("pdvMode" in st && st.pdvMode !== "home") st.pdvMode = "home";
      if ("pdvSubscreen" in st) st.pdvSubscreen = null;
      if ("pdvView" in st && st.pdvView !== "home") st.pdvView = "home";
    }
  }

  function isPdvScreenActive() {
    const screen = $pdv("#screen-pdv");
    if (screen && screen.offsetParent !== null) return true;
    const text = document.body?.innerText || "";
    return text.includes("PDV — Venda avulsa") || text.includes("BOAMEC PDV");
  }

  function getOperatorInfo() {
    const st = getAppState();
    const user = st.currentUser || st.user || st.session?.user || {};
    const name =
      user.nome ||
      user.name ||
      $pdv(".sidebar-user-name")?.textContent?.trim() ||
      "Ederson Oliveira";
    const role = user.cargo || user.role || user.perfil || "Operador";
    const initials =
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toUpperCase())
        .join("") || "EO";

    return { name, role, initials };
  }

  function collectProductArrays(rootObj, visited = new Set(), products = []) {
    if (!rootObj || typeof rootObj !== "object" || visited.has(rootObj)) return products;
    visited.add(rootObj);

    const keys = [
      "products",
      "produtos",
      "productList",
      "productsList",
      "items",
      "catalog",
      "inventory",
      "estoque"
    ];

    for (const key of keys) {
      if (Array.isArray(rootObj[key])) {
        products.push(...rootObj[key]);
        for (const item of rootObj[key]) {
          if (item && typeof item === "object") {
            collectProductArrays(item, visited, products);
          }
        }
      }
    }

    for (const value of Object.values(rootObj)) {
      if (value && typeof value === "object") {
        collectProductArrays(value, visited, products);
      }
    }

    return products;
  }

  function getProductsFromStorage() {
    try {
      const raw = localStorage.getItem(APP_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return collectProductArrays(parsed);
    } catch (_) {
      return [];
    }
  }

  function getProductsList() {
    const sources = [getAppState(), window.state, getProductsFromStorage(), window];
    const products = sources.flatMap((source) =>
      Array.isArray(source) ? source : collectProductArrays(source)
    );

    const uniqueProducts = new Map();
    for (const product of products) {
      if (!product || typeof product !== "object") continue;
      const id =
        product.id ??
        product.uuid ??
        product.code ??
        product.codigo ??
        product.sku ??
        product.name ??
        product.nome;

      if (id !== undefined && id !== null) {
        uniqueProducts.set(String(id), product);
      }
    }

    return uniqueProducts.size ? Array.from(uniqueProducts.values()) : pdvState.remoteProducts;
  }

  async function fetchProductsFromSupabaseIfNeeded(force = false) {
    const current = getProductsList();
    if (!force && current.length > 0) return current;

    const sb =
      window.BOAMEC_BACKEND?.client ||
      window.supabaseClient ||
      window.sb ||
      (window.supabase && typeof window.supabase.from === "function" ? window.supabase : null);

    if (!sb || typeof sb.from !== "function") return current;

    try {
      const { data, error } = await sb.from("produtos").select("*").limit(200);
      if (!error && Array.isArray(data) && data.length > 0) {
        pdvState.remoteProducts = data;
        return data;
      }
    } catch (err) {
      console.warn("Falha ao buscar produtos no Supabase para o PDV:", err);
    }

    return current;
  }

  function getProductId(prod) {
    return (
      prod?.id ?? prod?.uuid ?? prod?.code ?? prod?.codigo ?? prod?.sku ?? prod?.name ?? prod?.nome
    );
  }

  function getProductName(prod) {
    return prod?.name || prod?.nome || prod?.description || prod?.descricao || "Produto sem nome";
  }

  function getProductCode(prod) {
    return prod?.code || prod?.codigo || prod?.sku || prod?.cod || "";
  }

  function getProductPrice(prod) {
    const raw =
      prod?.price ?? prod?.preco_venda ?? prod?.precoVenda ?? prod?.preco ?? prod?.valor ?? 0;
    return parseMoneyInput(raw);
  }

  function getProductStock(prod) {
    const raw =
      prod?.stockQty ??
      prod?.estoque_atual ??
      prod?.estoque ??
      prod?.stock ??
      prod?.quantidade;

    return raw === undefined || raw === null ? null : Number(raw);
  }

  function getProductName(prod) {
    return prod.name || prod.nome || "Produto";
  }

  function loadPersistedPdv() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.cashSession) pdvState.cashSession = parsed.cashSession;
        if (typeof parsed.lastClosingBalance === "number") {
          pdvState.lastClosingBalance = parsed.lastClosingBalance;
        }
        if (Array.isArray(parsed.salesHistory)) pdvState.salesHistory = parsed.salesHistory;
      }
    } catch (err) {
      console.warn("Falha ao ler estado local do PDV:", err);
    }

    const st = getAppState();
    if (!pdvState.salesHistory.length && Array.isArray(st.orders)) {
      pdvState.salesHistory = st.orders.filter(
        (item) => item.origem === "PDV" || String(item.codigo || "").startsWith("PDV-")
      );
    }

    if (Array.isArray(st.ordens_servico)) {
      pdvState.openOrders = st.ordens_servico.filter((os) => {
        const status = String(os.status || "").toLowerCase();
        const pending = Number(os.saldo_pendente ?? os.pendente ?? os.total ?? 0);
        return (
          pending > 0 &&
          !["cancelada", "cancelado", "concluida", "concluída", "pago"].includes(status)
        );
      });
    } else if (Array.isArray(st.workOrders)) {
      pdvState.openOrders = st.workOrders.filter(
        (os) => Number(os.saldo_pendente ?? os.pendente ?? 0) > 0
      );
    }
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
    }

    savePersistedPdv();
    closeModal();
    renderPdvScreen();
    notify(
      type === "supply" ? "Suprimento registrado no caixa." : "Sangria registrada no caixa.",
      "success"
    );
  }

  function closeCashRegister(countedBalance, notes = "") {
    if (!pdvState.cashSession) return;
    const summary = getCashSummary();
    const counted = Number(countedBalance) || 0;
    const diff = counted - summary.expectedCash;
    const closedSession = {
      ...pdvState.cashSession,
      closedAt: new Date().toISOString(),
      countedBalance: counted,
      expectedCash: summary.expectedCash,
      difference: diff,
      closingNotes: String(notes || "").trim(),
      summary
    };

    pdvState.lastClosingBalance = counted;
    pdvState.cashSession = null;
    savePersistedPdv();
    renderPdvScreen();
    openClosingReportModal(closedSession);
  }

  function getCartTotals() {
    const subtotal = pdvState.cart.reduce(
      (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
      0
    );

    const rawDiscount = pdvState.isEditingDiscount
      ? parseMoneyInput(pdvState.discountDraft)
      : Number(pdvState.discount) || 0;

    let discountValue = 0;
    if (pdvState.discountType === "percent") {
      const pct = Math.min(100, Math.max(0, rawDiscount));
      discountValue = (subtotal * pct) / 100;
    } else {
      discountValue = Math.min(subtotal, Math.max(0, rawDiscount));
    }

    const total = Math.max(0, subtotal - discountValue);
    return { subtotal, discountValue, total, rawDiscount };
  }

  function addProductToCart(prod, qtyToAdd = null) {
    const qty = Math.max(1, Number(qtyToAdd ?? pdvState.quantity) || 1);
    const id = getProductId(prod);
    const name = getProductName(prod);
    const code = getProductCode(prod);
    const price = getProductPrice(prod);
    const stock = getProductStock(prod);

    if (stock !== null && stock <= 0) {
      notify(`Produto "${name}" sem estoque disponível.`, "warning");
      return;
    }

    if (existing) {
      const nextQty = stock !== null ? Math.min(stock, existing.qty + qty) : existing.qty + qty;
      existing.qty = nextQty;
      if (!existing.price && price) existing.price = price;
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

  function openPostSaleModal(saleRecord) {
    pdvState.lastCompletedSale = saleRecord;
    pdvState.postSaleModalOpen = true;

    const receiptHtml = buildReceiptHtml(saleRecord);
    pdvState.lastReceiptHtml = receiptHtml;

    openModal(
      `Venda concluída — ${saleRecord.code}`,
      `
        <div id="pdv-post-sale-box">
          <div style="background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;border-radius:12px;padding:12px 14px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div style="font-weight:700;font-size:15px;">Venda ${saleRecord.code} finalizada com sucesso</div>
              <div style="font-size:12px;">Pagamento: <strong>${saleRecord.paymentMethod}</strong> • Cliente: ${saleRecord.customer}</div>
            </div>
            <div style="font-size:18px;font-weight:800;">${formatMoney(saleRecord.total)}</div>
          </div>

          <div style="max-height:240px;overflow:auto;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:16px;background:#fff;">
            ${receiptHtml}
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;">
            <div style="font-size:12px;color:#64748b;">
              Atalhos: <strong>[F2 / P]</strong> Imprimir • <strong>[F8 / Enter]</strong> Nova venda • <strong>[Esc]</strong> Fechar
            </div>
            <div style="display:flex;gap:10px;">
              <button type="button" id="pdv-post-print-btn" class="pdv-btn pdv-btn-secondary">🖨️ Imprimir (F2)</button>
              <button type="button" id="pdv-post-new-sale-btn" class="pdv-btn pdv-btn-primary">⚡ Nova venda (F8)</button>
            </div>
          </div>
        </div>
      `
    );

    const printBtn = $pdv("#pdv-post-print-btn");
    const newSaleBtn = $pdv("#pdv-post-new-sale-btn");

    printBtn?.addEventListener("click", () => printHtmlContent(receiptHtml));
    newSaleBtn?.addEventListener("click", () => startNewQuickSaleFromPostSale());
    newSaleBtn?.focus();
  }

  async function startNewQuickSaleFromPostSale() {
    pdvState.postSaleModalOpen = false;
    pdvState.cart = [];
    pdvState.discount = 0;
    pdvState.discountDraft = "0";
    pdvState.isEditingDiscount = false;
    pdvState.searchQuery = "";
    pdvState.quantity = 1;
    pdvState.activeOrder = null;
    pdvState.customerLabel = "Venda Balcão / Consumidor Final";
    closeModal();
    renderPdvScreen();
    await openQuickSaleModal();
  }

  async function finalizeSale() {
    if (!pdvState.cart.length) {
      if (typeof toast === "function") toast("Adicione ao menos um produto ao carrinho.");
      return;
    }

    const totals = getCartTotals();
    pdvState.discount = totals.rawDiscount;
    pdvState.discountDraft = String(totals.rawDiscount);
    pdvState.isEditingDiscount = false;

    const saleCode = nextSequenceCode("PDV");
    const saleRecord = {
      id: saleCode,
      code: saleCode,
      origem: "PDV",
      cashCode: pdvState.cashSession?.id || null,
      orderId: pdvState.activeOrder?.id || null,
      customer: pdvState.customerLabel || "Venda Balcão / Consumidor Final",
      paymentMethod: pdvState.paymentMethod || "PIX",
      subtotal: totals.subtotal,
      discountValue: totals.discountValue,
      total: totals.total,
      items: pdvState.cart.map((it) => ({
        id: it.id,
        code: it.code,
        name: it.name,
        qty: it.qty,
        price: it.price
      })),
      status: "Concluída",
      createdAt: new Date().toISOString()
    };

    for (const item of pdvState.cart) {
      if (item.rawProduct && item.stock !== null) {
        const nextStock = Math.max(0, item.stock - item.qty);
        if ("stockQty" in item.rawProduct) item.rawProduct.stockQty = nextStock;
        else if ("estoque_atual" in item.rawProduct) item.rawProduct.estoque_atual = nextStock;
        else if ("estoque" in item.rawProduct) item.rawProduct.estoque = nextStock;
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
    pdvState.discount = 0;
    pdvState.discountDraft = "0";
    pdvState.activeOrder = null;
    pdvState.customerLabel = "Venda Balcão / Consumidor Final";

    renderPdvScreen();
    notify(`Venda ${saleCode} finalizada (${formatMoney(saleRecord.total)}).`, "success");
    openPostSaleModal(saleRecord);
  }

  function ensureModalRoot() {
    let backdrop = $pdv("#pdv-modal-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "pdv-modal-backdrop";
      backdrop.style.cssText =
        "position:fixed;inset:0;background:rgba(15,23,42,0.45);display:none;align-items:center;justify-content:center;z-index:9999;padding:16px;";
      backdrop.innerHTML = `
        <div id="pdv-modal-card" style="background:#fff;border-radius:16px;max-width:740px;width:100%;max-height:90vh;overflow:auto;padding:24px;box-shadow:0 20px 45px rgba(15,23,42,0.22);position:relative;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <h3 id="pdv-modal-title" style="margin:0;font-size:18px;color:#0f172a;"></h3>
            <button type="button" id="pdv-modal-close" aria-label="Fechar" style="border:none;background:#f1f5f9;color:#334155;width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:16px;">✕</button>
          </div>
          <div id="pdv-modal-body"></div>
        </div>
      `;
      document.body.appendChild(backdrop);

      backdrop.addEventListener("click", (e) => {
        if (
          e.target === backdrop ||
          e.target.id === "pdv-modal-close" ||
          e.target.dataset.pdvCloseModal
        ) {
          closeModal();
        }
      });
    }
    return backdrop;
  }

  function openModal(title, bodyHtml) {
    const backdrop = ensureModalRoot();
    $pdv("#pdv-modal-title", backdrop).textContent = title;
    $pdv("#pdv-modal-body", backdrop).innerHTML = bodyHtml;
    backdrop.style.display = "flex";
  }

  function closeModal() {
    pdvState.postSaleModalOpen = false;
    const backdrop = $pdv("#pdv-modal-backdrop");
    if (backdrop) backdrop.style.display = "none";
  }

  function openOpenCashModal() {
    const suggested = formatNumberInput(pdvState.lastClosingBalance);
    openModal(
      "Suprimento inicial",
      `
        <form id="pdv-open-cash-form">
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Valor inicial contado</label>
            <div style="display:flex;align-items:center;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;">
              <span style="color:#64748b;margin-right:8px;font-weight:600;">R$</span>
              <input id="pdv-initial-amount" type="text" value="${suggested}" style="border:none;background:transparent;width:100%;text-align:right;font-size:16px;font-weight:700;color:#0f172a;outline:none;" />
            </div>
            <div style="font-size:12px;color:#64748b;margin-top:6px;">
              Sugerido: o que sobrou no último fechamento (${formatMoney(pdvState.lastClosingBalance)}). Edite se precisar.
            </div>
          </div>
          <div style="margin-bottom:18px;">
            <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Observações</label>
            <textarea id="pdv-initial-notes" rows="3" placeholder="Ex.: troco conferido em cédulas e moedas..." style="width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px;font-family:inherit;resize:vertical;"></textarea>
          </div>
          <div style="display:flex;gap:10px;justify-content:center;">
            <button type="submit" class="pdv-btn pdv-btn-primary">Confirmar abertura</button>
            <button type="button" class="pdv-btn pdv-btn-secondary" data-pdv-close-modal="1">Cancelar</button>
          </div>
        </form>
      `
    );

    const form = $pdv("#pdv-open-cash-form");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = parseMoneyInput($pdv("#pdv-initial-amount")?.value);
      const notes = $pdv("#pdv-initial-notes")?.value || "";
      closeModal();
      openCashRegister(val, notes);
    });
  }

  function openMovementModal(type) {
    if (!pdvState.cashSession) {
      openOpenCashModal();
      return;
    }
    const isSupply = type === "supply";
    openModal(
      isSupply ? "Receber Suprimento" : "Realizar Sangria",
      `
        <form id="pdv-movement-form">
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Valor (R$)</label>
            <input id="pdv-mov-amount" type="text" value="0,00" style="width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:15px;" />
          </div>
          <div style="margin-bottom:16px;">
            <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Observações</label>
            <textarea id="pdv-mov-notes" rows="2" placeholder="${isSupply ? "Reforço de troco no caixa..." : "Retirada para guarda segura..."}" style="width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px;font-family:inherit;"></textarea>
          </div>
          <div style="display:flex;gap:10px;justify-content:flex-end;">
            <button type="button" class="pdv-btn pdv-btn-secondary" data-pdv-close-modal="1">Cancelar</button>
            <button type="submit" class="pdv-btn pdv-btn-primary">${isSupply ? "Confirmar suprimento" : "Confirmar sangria"}</button>
          </div>
        </form>
      `
    );

    $pdv("#pdv-movement-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const amt = parseMoneyInput($pdv("#pdv-mov-amount")?.value);
      const notes = $pdv("#pdv-mov-notes")?.value || "";
      addCashMovement(type, amt, notes);
    });
  }

  function openCloseCashModal() {
    if (!pdvState.cashSession) {
      notify("Não há caixa aberto no momento.", "info");
      return;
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

  function renderQuickSaleDynamicSections(keepSearchFocus = false, keepDiscountFocus = false) {
    const backdrop = ensureModalRoot();
    const resultsBox = $pdv("#pdv-quick-results", backdrop);
    const cartBox = $pdv("#pdv-quick-cart-items", backdrop);
    const totalsBox = $pdv("#pdv-quick-totals", backdrop);
    const searchInput = $pdv("#pdv-modal-search", backdrop);
    const discountInput = $pdv("#pdv-modal-discount", backdrop);

    const q = norm(pdvState.search);
    const filteredProducts = getProductsList().filter((p) => {
      if (!q) return true;
      return [getProductName(p), getProductCode(p)].some((v) => norm(v).includes(q));
    });

    if (resultsBox) {
      resultsBox.innerHTML = filteredProducts.length
        ? filteredProducts
            .slice(0, 20)
            .map((p, idx) => {
              const stock = getProductStock(p);
              const stockLabel = stock === null ? "" : ` • Estoque: ${stock}`;
              const codeLabel = getProductCode(p) ? `SKU: ${getProductCode(p)}` : "Sem código";
              return `
                <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div>
                    <div style="font-weight:600;font-size:14px;">${getProductName(p)}</div>
                    <div style="font-size:12px;color:#64748b;">${codeLabel}${stockLabel}</div>
                  </div>
                  <div style="text-align:right;">
                    <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${formatMoney(getProductPrice(p))}</div>
                    <button type="button" class="pdv-btn pdv-btn-primary" data-pdv-add-prod-id="${encodeURIComponent(String(getProductId(p) ?? idx))}" style="padding:6px 10px;font-size:12px;">Adicionar</button>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div style="padding:20px;text-align:center;color:#64748b;border:1px dashed #cbd5e1;border-radius:10px;">Nenhum produto encontrado para "${pdvState.searchQuery}".</div>`;

      $$pdv("[data-pdv-add-prod-id]", resultsBox).forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = decodeURIComponent(btn.dataset.pdvAddProdId || "");
          const chosen =
            filteredProducts.find((item, i) => String(getProductId(item) ?? i) === targetId) ||
            filteredProducts[0];
          if (chosen) {
            const qtyInput = $pdv("#pdv-modal-qty", backdrop);
            pdvState.quantity = Math.max(1, parseInt(qtyInput?.value, 10) || pdvState.quantity || 1);
            addProductToCart(chosen, pdvState.quantity);
            renderQuickSaleDynamicSections(false, false);
          }
        });
      });
    }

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
              `
            )
            .join("")
        : `<div style="padding:16px;text-align:center;color:#64748b;font-size:13px;">Carrinho vazio. Clique em um produto para adicionar.</div>`;

      $$pdv("[data-pdv-qty-delta]", cartBox).forEach((btn) => {
        btn.addEventListener("click", () => {
          const cIdx = Number(btn.dataset.pdvCartIdx);
          const delta = Number(btn.dataset.pdvQtyDelta);
          updateCartItemQty(cIdx, delta);
          renderQuickSaleDynamicSections(false, false);
        });
      });
    }

    if (totalsBox) {
      const totals = getCartTotals();
      totalsBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
          <span>Subtotal</span><strong>${formatMoney(totals.subtotal)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
          <span>Desconto</span><strong>-${formatMoney(totals.discountValue)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:16px;margin-bottom:10px;">
          <span>Total a pagar</span><strong>${formatMoney(totals.total)}</strong>
        </div>
      `;
    }

    if (discountInput && !pdvState.isEditingDiscount) {
      discountInput.value = String(pdvState.discountDraft ?? pdvState.discount ?? 0);
    }

    if (keepSearchFocus && searchInput && document.activeElement !== searchInput) {
      searchInput.focus();
      const len = searchInput.value.length;
      try {
        searchInput.setSelectionRange(len, len);
      } catch (_) {}
    }

    if (keepDiscountFocus && discountInput && document.activeElement !== discountInput) {
      discountInput.focus();
    }
  }

  async function openQuickSaleModal() {
    if (!pdvState.cashSession) {
      openOpenCashModal();
      return;
    }

    pdvState.quickSaleMode = true;
    pdvState.discountDraft = String(pdvState.discount ?? 0);
    pdvState.isEditingDiscount = false;

    openModal(
      "Venda Rápida",
      `
        <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:16px;">
          <div>
            <div style="display:grid;grid-template-columns:80px 1fr;gap:8px;margin-bottom:10px;">
              <div>
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Qtd</label>
                <input id="pdv-modal-qty" type="number" min="1" value="${pdvState.quantity}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px;" />
              </div>
              <div>
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Buscar por nome ou código/SKU</label>
                <input id="pdv-modal-search" type="text" value="${pdvState.searchQuery}" placeholder="Digite o nome ou código..." autocomplete="off" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px;" />
              </div>
            </div>
            <div id="pdv-quick-results" style="display:flex;flex-direction:column;gap:8px;max-height:300px;overflow:auto;"></div>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="font-weight:700;margin-bottom:8px;">Carrinho</div>
              <div id="pdv-quick-cart-items" style="max-height:170px;overflow:auto;margin-bottom:10px;"></div>
              <div style="margin-bottom:8px;">
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Cliente (opcional)</label>
                <input id="pdv-modal-customer" type="text" value="${pdvState.customerLabel}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;" />
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div>
                  <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Desconto</label>
                  <input id="pdv-modal-discount" type="text" inputmode="decimal" autocomplete="off" value="${pdvState.discountDraft}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;" />
                </div>
                <div class="module-actions-inline">
                  <button data-pdv-qty="${idx}:-1" type="button">-</button>
                  <button data-pdv-qty="${idx}:1" type="button">+</button>
                  <button data-pdv-remove="${idx}" type="button">Remover</button>
                </div>
              </div>
              <div style="margin-bottom:10px;">
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Forma de pagamento</label>
                <select id="pdv-modal-payment" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;">
                  <option value="PIX" ${pdvState.paymentMethod === "PIX" ? "selected" : ""}>PIX</option>
                  <option value="DINHEIRO" ${pdvState.paymentMethod === "DINHEIRO" ? "selected" : ""}>Dinheiro</option>
                  <option value="CARTAO_CREDITO" ${pdvState.paymentMethod === "CARTAO_CREDITO" ? "selected" : ""}>Cartão de Crédito</option>
                  <option value="CARTAO_DEBITO" ${pdvState.paymentMethod === "CARTAO_DEBITO" ? "selected" : ""}>Cartão de Débito</option>
                </select>
              </div>
            </div>
            <div>
              <div id="pdv-quick-totals"></div>
              <button type="button" id="pdv-modal-finish-btn" class="pdv-btn pdv-btn-primary" style="width:100%;">Finalizar Venda (F4)</button>
            </div>
          </div>
        </div>
      `
    );

    const backdrop = ensureModalRoot();
    const searchInput = $pdv("#pdv-modal-search", backdrop);
    const discountInput = $pdv("#pdv-modal-discount", backdrop);
    searchInput?.focus();

    $pdv("#pdv-modal-qty", backdrop)?.addEventListener("input", (e) => {
      pdvState.quantity = Math.max(1, parseInt(e.target.value, 10) || 1);
    });
    searchInput?.addEventListener("input", (e) => {
      pdvState.searchQuery = e.target.value || "";
      renderQuickSaleDynamicSections(true, false);
    });
    $pdv("#pdv-modal-customer", backdrop)?.addEventListener("input", (e) => {
      pdvState.customerLabel = e.target.value;
    });

    discountInput?.addEventListener("focus", () => {
      pdvState.isEditingDiscount = true;
    });
    discountInput?.addEventListener("input", (e) => {
      pdvState.isEditingDiscount = true;
      pdvState.discountDraft = e.target.value;
      pdvState.discount = parseMoneyInput(e.target.value);
      renderQuickSaleDynamicSections(false, true);
    });
    discountInput?.addEventListener("blur", (e) => {
      pdvState.isEditingDiscount = false;
      const parsed = parseMoneyInput(e.target.value);
      pdvState.discount = parsed;
      pdvState.discountDraft = String(parsed);
      e.target.value = String(parsed);
      renderQuickSaleDynamicSections(false, false);
    });
    discountInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const parsed = parseMoneyInput(e.target.value);
        pdvState.discount = parsed;
        pdvState.discountDraft = String(parsed);
        e.target.value = String(parsed);
        renderQuickSaleDynamicSections(false, true);
      }
    });

    $pdv("#pdv-modal-discount-type", backdrop)?.addEventListener("change", (e) => {
      pdvState.discountType = e.target.value;
      renderQuickSaleDynamicSections(false, false);
    });
    $pdv("#pdv-modal-payment", backdrop)?.addEventListener("change", (e) => {
      pdvState.paymentMethod = e.target.value;
    });

    $pdv("#pdv-modal-finish-btn", backdrop)?.addEventListener("click", async () => {
      closeModal();
      await finalizeSale();
    });

    renderQuickSaleDynamicSections(false, false);
    await fetchProductsFromSupabaseIfNeeded(false);
    renderQuickSaleDynamicSections(false, false);
  }

  function openRescueOrderModal() {
    const queryTerm = "";
    const renderList = (filterText) => {
      const term = String(filterText || "").trim().toLowerCase();
      const list = pdvState.openOrders.filter((os) => {
        if (!term) return true;
        const code = String(os.codigo || os.numero || os.id || "").toLowerCase();
        const client = String(os.cliente_nome || os.cliente || "").toLowerCase();
        const cpf = String(os.cliente_cpf || os.cpf || "").toLowerCase();
        return code.includes(term) || client.includes(term) || cpf.includes(term);
      });

      const body = list.length
        ? list
            .map(
              (os, idx) => `
                <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <div>
                    <div style="font-weight:700;">OS #${os.codigo || os.numero || os.id} — ${os.cliente_nome || os.cliente || "Cliente"}</div>
                    <div style="font-size:12px;color:#64748b;">Veículo: ${os.veiculo || "-"} • Pendente: ${formatMoney(os.saldo_pendente ?? os.pendente ?? os.total ?? 0)}</div>
                  </div>
                  <button type="button" class="pdv-btn pdv-btn-primary" data-pdv-select-os="${idx}" style="padding:6px 12px;font-size:12px;">Resgatar</button>
                </div>
              `
            )
            .join("")
        : `<div style="padding:20px;text-align:center;color:#64748b;">Nenhuma ordem de serviço em aberto encontrada.</div>`;

      const container = $pdv("#pdv-rescue-results");
      if (container) {
        container.innerHTML = body;
        $$pdv("[data-pdv-select-os]", container).forEach((btn) => {
          btn.addEventListener("click", () => {
            const chosen = list[Number(btn.dataset.pdvSelectOs)];
            if (chosen) {
              pdvState.activeOrder = chosen;
              pdvState.customerLabel = chosen.cliente_nome || chosen.cliente || pdvState.customerLabel;
              closeModal();
              renderPdvScreen();
              notify(`OS #${chosen.codigo || chosen.numero || chosen.id} colocada em atendimento.`, "success");
            }
          });
        });
      }
    };

    openModal(
      "Resgatar ordem de serviço",
      `
        <div style="margin-bottom:12px;">
          <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Buscar por CPF do cliente, nome ou número da OS</label>
          <input id="pdv-rescue-input" type="text" value="${queryTerm}" placeholder="Digite CPF, nome ou OS..." style="width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;" />
        </div>
        <div id="pdv-rescue-results" style="max-height:300px;overflow:auto;"></div>
      `
    );

    renderList("");
    $pdv("#pdv-rescue-input")?.addEventListener("input", (e) => renderList(e.target.value));
  }

  function printHtmlContent(html) {
    const win = window.open("", "_blank", "width=720,height=640");
    if (!win) {
      notify("Permita pop-ups para imprimir o comprovante ou relatório.", "warning");
      return;
    }
    win.document.write(`
      <!doctype html>
      <html>
        <head><title>Impressão — BOAMEC PDV</title></head>
        <body style="padding:24px;">${html}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 200);
  }

  function handleReprint() {
    if (pdvState.lastReceiptHtml) {
      openModal(
        "Reimpressão de comprovante",
        `${pdvState.lastReceiptHtml}<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;"><button type="button" class="pdv-btn pdv-btn-secondary" data-pdv-close-modal="1">Fechar</button><button type="button" id="pdv-reprint-now" class="pdv-btn pdv-btn-primary">Imprimir (F2)</button></div>`
      );
      $pdv("#pdv-reprint-now")?.addEventListener("click", () =>
        printHtmlContent(pdvState.lastReceiptHtml)
      );
      return;
    }

    if (pdvState.salesHistory.length) {
      const html = buildReceiptHtml(pdvState.salesHistory[0]);
      pdvState.lastReceiptHtml = html;
      handleReprint();
      return;
    }

    notify("Ainda não há comprovante ou venda concluída para reimprimir.", "info");
  }

  function navigateBackToPanel() {
    clearExternalQuickSaleFlags();
    closeModal();
    const dashBtn =
      $pdv('[data-screen="dashboard"]') ||
      $pdv('[data-screen="inicio"]') ||
      $pdv('[data-screen="home"]');
    if (dashBtn) {
      dashBtn.click();
      return;
    }
    window.location.hash = "#dashboard";
  }

  function showPdvHomeScreen() {
    clearExternalQuickSaleFlags();
    closeModal();

    const screen = $pdv("#screen-pdv");
    if (screen) {
      $$pdv('[id^="screen-"], [data-screen]').forEach((el) => {
        if (el.id === "screen-pdv" || el.dataset?.screen === "pdv") {
          el.style.display = "block";
          el.classList.remove("hidden", "d-none");
          el.classList.add("active");
        } else if (el.id && el.id.startsWith("screen-")) {
          el.style.display = "none";
          el.classList.remove("active");
        }
      });
    }

    renderPdvScreen();
  }

  function injectPdvStyles() {
    if ($pdv("#pdv-operational-styles")) return;
    const style = document.createElement("style");
    style.id = "pdv-operational-styles";
    style.textContent = `
      .pdv-shell { display:grid; grid-template-columns:260px 1fr; gap:20px; align-items:start; }
      @media (max-width: 960px) { .pdv-shell { grid-template-columns:1fr; } }
      .pdv-sidebar { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:16px; display:flex; flex-direction:column; gap:14px; }
      .pdv-brand-row { display:flex; align-items:center; justify-content:space-between; gap:8px; }
      .pdv-back-btn { border:1px solid #cbd5e1; background:#fff; color:#334155; border-radius:8px; padding:6px 10px; font-size:12px; font-weight:600; cursor:pointer; }
      .pdv-side-card { border:1px solid #e2e8f0; border-radius:12px; padding:12px; background:#fff; }
      .pdv-side-label { font-size:11px; font-weight:700; letter-spacing:0.05em; color:#64748b; text-transform:uppercase; margin-bottom:6px; }
      .pdv-status-closed { color:#d97706; font-size:12px; font-weight:600; display:flex; align-items:center; gap:6px; }
      .pdv-status-open { color:#059669; font-size:12px; font-weight:600; display:flex; align-items:center; gap:6px; }
      .pdv-order-box { background:#eef2ff; border:1px solid #c7d2fe; border-radius:12px; padding:12px; }
      .pdv-side-footer { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:4px; }
      .pdv-exit-btn { border:1px solid #fecaca; background:#fef2f2; color:#dc2626; border-radius:10px; padding:10px 8px; font-size:12px; font-weight:600; cursor:pointer; }
      .pdv-finish-side-btn { border:none; background:#6366f1; color:#fff; border-radius:10px; padding:10px 8px; font-size:12px; font-weight:700; cursor:pointer; }
      .pdv-main { display:flex; flex-direction:column; gap:18px; }
      .pdv-header { display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; }
      .pdv-header h1 { margin:0; font-size:24px; color:#0f172a; }
      .pdv-header p { margin:4px 0 0; font-size:13px; color:#64748b; }
      .pdv-header-actions { display:flex; gap:8px; align-items:center; }
      .pdv-pill-btn { border:1px solid #c7d2fe; background:#eef2ff; color:#4338ca; border-radius:999px; padding:7px 14px; font-size:12px; font-weight:600; cursor:pointer; }
      .pdv-refresh-btn { border:1px solid #cbd5e1; background:#fff; color:#334155; border-radius:10px; padding:7px 12px; font-size:12px; font-weight:600; cursor:pointer; }
      .pdv-kpis { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:14px; }
      @media (max-width: 1100px) { .pdv-kpis { grid-template-columns:repeat(2, minmax(0, 1fr)); } }
      .pdv-kpi-card { background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:16px; }
      .pdv-kpi-val { font-size:22px; font-weight:700; color:#0f172a; margin:8px 0 4px; }
      .pdv-kpi-sub { font-size:12px; color:#64748b; }
      .pdv-section-title { font-size:11px; font-weight:700; letter-spacing:0.06em; color:#64748b; text-transform:uppercase; margin-bottom:10px; }
      .pdv-actions-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:14px; }
      @media (max-width: 900px) { .pdv-actions-grid { grid-template-columns:1fr; } }
      .pdv-action-card { background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:16px; text-align:left; cursor:pointer; transition:border-color 0.15s ease, transform 0.15s ease; }
      .pdv-action-card:hover { border-color:#818cf8; transform:translateY(-1px); }
      .pdv-action-title { font-weight:700; font-size:15px; color:#0f172a; margin:10px 0 4px; }
      .pdv-action-desc { font-size:12px; color:#64748b; line-height:1.4; }
      .pdv-table-card { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:18px; }
      .pdv-table-wrap { overflow-x:auto; margin-top:12px; }
      .pdv-table { width:100%; border-collapse:collapse; font-size:13px; }
      .pdv-table th { text-align:left; font-size:11px; color:#64748b; text-transform:uppercase; border-bottom:1px solid #e2e8f0; padding:8px; }
      .pdv-table td { padding:10px 8px; border-bottom:1px solid #f1f5f9; color:#1e293b; }
      .pdv-empty-box { padding:32px 16px; text-align:center; color:#64748b; }
      .pdv-table-footer { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:14px; font-size:12px; color:#64748b; }
      .pdv-btn { border:none; border-radius:10px; padding:10px 18px; font-size:14px; font-weight:600; cursor:pointer; }
      .pdv-btn-primary { background:#4f46e5; color:#fff; }
      .pdv-btn-secondary { background:#f1f5f9; color:#334155; }
    `;
    document.head.appendChild(style);
  }

  function renderPdvScreen() {
    const container = $pdv("#screen-pdv");
    if (!container) return;

    clearExternalQuickSaleFlags();
    injectPdvStyles();
    loadPersistedPdv();

    const op = getOperatorInfo();
    const summary = getCashSummary();
    const now = new Date();

    const totalSalesPages = Math.max(
      1,
      Math.ceil(pdvState.salesHistory.length / pdvState.salesPageSize)
    );
    pdvState.salesPage = Math.min(pdvState.salesPage, totalSalesPages);
    const salesStart = (pdvState.salesPage - 1) * pdvState.salesPageSize;
    const pageSales = pdvState.salesHistory.slice(salesStart, salesStart + pdvState.salesPageSize);

    const totalOrdersPages = Math.max(
      1,
      Math.ceil(pdvState.openOrders.length / pdvState.ordersPageSize)
    );
    pdvState.ordersPage = Math.min(pdvState.ordersPage, totalOrdersPages);
    const ordersStart = (pdvState.ordersPage - 1) * pdvState.ordersPageSize;
    const pageOrders = pdvState.openOrders.slice(ordersStart, ordersStart + pdvState.ordersPageSize);

    const cashActionCardsHtml = summary.isOpen
      ? `
        <button type="button" class="pdv-action-card" id="pdv-card-close-cash">
          <div>🔒</div>
          <div class="pdv-action-title">Fechar Caixa</div>
          <div class="pdv-action-desc">Encerre o turno do caixa, informe o saldo contado e registre a diferença.</div>
        </button>
        <button type="button" class="pdv-action-card" id="pdv-card-supply">
          <div>➕</div>
          <div class="pdv-action-title">Receber Suprimento</div>
          <div class="pdv-action-desc">Registre uma entrada de dinheiro no caixa sem vínculo com venda.</div>
        </button>
        <button type="button" class="pdv-action-card" id="pdv-card-withdraw">
          <div>➖</div>
          <div class="pdv-action-title">Realizar Sangria</div>
          <div class="pdv-action-desc">Retire valores do caixa para guarda segura sem fechar o turno.</div>
        </button>
      `
      : `
        <button type="button" class="pdv-action-card" id="pdv-card-open-cash">
          <div>🔓</div>
          <div class="pdv-action-title">Abrir Caixa</div>
          <div class="pdv-action-desc">Inicie um novo turno de caixa com saldo inicial e registre a abertura.</div>
        </button>
        <button type="button" class="pdv-action-card" id="pdv-card-supply" style="opacity:0.7;">
          <div>➕</div>
          <div class="pdv-action-title">Receber Suprimento</div>
          <div class="pdv-action-desc">Registre uma entrada de dinheiro no caixa sem vínculo com venda.</div>
        </button>
        <button type="button" class="pdv-action-card" id="pdv-card-withdraw" style="opacity:0.7;">
          <div>➖</div>
          <div class="pdv-action-title">Realizar Sangria</div>
          <div class="pdv-action-desc">Retire valores do caixa para guarda segura sem fechar o turno.</div>
        </button>
      `;

    const salesRowsHtml = pageSales.length
      ? pageSales
          .map(
            (s) => `
              <tr>
                <td><strong>${s.code}</strong></td>
                <td>${s.customer || "Consumidor Final"}</td>
                <td>${(s.items || []).reduce((acc, i) => acc + (i.qty || 1), 0)}</td>
                <td>${s.status || "Concluída"}</td>
                <td><strong>${formatMoney(s.total)}</strong></td>
                <td>${formatDateTime(s.createdAt)}</td>
              </tr>
            `
          )
          .join("")
      : `
        <tr>
          <td colspan="6">
            <div class="pdv-empty-box">
              <div style="font-size:24px;margin-bottom:6px;">🧾</div>
              <div style="font-weight:700;color:#334155;">Nenhuma venda no PDV</div>
              <div style="font-size:12px;margin-top:4px;">As vendas rápidas aparecem aqui assim que forem concluídas.</div>
            </div>
          </td>
        </tr>
      `;

    const ordersRowsHtml = pageOrders.length
      ? pageOrders
          .map(
            (os) => `
              <tr>
                <td><strong>#${os.codigo || os.numero || os.id}</strong></td>
                <td>${os.cliente_nome || os.cliente || "-"}</td>
                <td>${os.veiculo || "-"}</td>
                <td>${os.status || "Em aberto"}</td>
                <td><strong>${formatMoney(os.saldo_pendente ?? os.pendente ?? os.total ?? 0)}</strong></td>
                <td>${formatDateTime(os.updated_at || os.created_at)}</td>
              </tr>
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

          <div class="pdv-side-footer">
            <button type="button" class="pdv-exit-btn" id="pdv-exit-btn">
              Encerrar sessão
              <div style="font-size:10px;font-weight:400;margin-top:2px;">Clique aqui ou F9</div>
            </button>
            <button type="button" class="pdv-finish-side-btn" id="pdv-side-finish-btn">
              $ Finalizar (F4)
            </button>
          </div>

        <div class="pdv-main">
          <div class="pdv-header">
            <div>
              <h1>Ponto de Venda</h1>
              <p>Operações rápidas de balcão — vendas, recebimentos e caixa • Atalhos: F2 Imprimir, F4 Finalizar, F8 Nova venda, F9 Fechar caixa.</p>
            </div>
            <div class="pdv-header-actions">
              <button type="button" class="pdv-pill-btn" id="pdv-company-filter">Todas as empresas</button>
              <button type="button" class="pdv-refresh-btn" id="pdv-refresh-btn">↻ Atualizar</button>
            </div>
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

          <div>
            <div class="pdv-section-title">OPERAÇÕES DE VENDA</div>
            <div class="pdv-actions-grid">
              <button type="button" class="pdv-action-card" id="pdv-card-rescue-os">
                <div>🔍</div>
                <div class="pdv-action-title">Resgatar ordem de serviço</div>
                <div class="pdv-action-desc">Busque ordens em aberto pelo CPF do cliente e finalize o recebimento.</div>
              </button>
              <button type="button" class="pdv-action-card" id="pdv-card-quick-sale">
                <div>⚡</div>
                <div class="pdv-action-title">Venda Rápida (F8)</div>
                <div class="pdv-action-desc">Lance itens avulsos e conclua a venda na hora.</div>
              </button>
              <button type="button" class="pdv-action-card" id="pdv-card-reprint">
                <div>🖨️</div>
                <div class="pdv-action-title">Reimpressão (F2)</div>
                <div class="pdv-action-desc">Reimprima cupom ou comprovante de venda.</div>
              </button>
            </div>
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

  function bindPdvEvents(container) {
    const refreshBtn = $pdv("#pdv-refresh-btn", container);
    if (refreshBtn) {
      refreshBtn.addEventListener(
        "click",
        async (event) => {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();

          await fetchProductsFromSupabaseIfNeeded(true);
          loadPersistedPdv();
          renderPdvScreen();
        },
        true
      );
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
    });
    $pdv("#pdv-orders-prev", container)?.addEventListener("click", () => {
      if (pdvState.ordersPage > 1) {
        pdvState.ordersPage -= 1;
        renderPdvScreen();
      }
    });
    $pdv("#pdv-orders-next", container)?.addEventListener("click", () => {
      const maxP = Math.max(1, Math.ceil(pdvState.openOrders.length / pdvState.ordersPageSize));
      if (pdvState.ordersPage < maxP) {
        pdvState.ordersPage += 1;
        renderPdvScreen();
      }
    });
  }

  function startClockLoop() {
    if (pdvState.clockTimer) clearInterval(pdvState.clockTimer);
    pdvState.clockTimer = setInterval(() => {
      const screen = $pdv("#screen-pdv");
      if (!screen || screen.offsetParent === null) return;
      const now = new Date();
      const clockEl = $pdv("#pdv-live-clock", screen);
      const dateEl = $pdv("#pdv-live-date", screen);
      const elapsedEl = $pdv("#pdv-session-elapsed", screen);
      if (clockEl) clockEl.textContent = formatTimeOnly(now);
      if (dateEl) dateEl.textContent = formatShortDate(now);
      if (elapsedEl && pdvState.cashSession) {
        elapsedEl.textContent = formatElapsed(pdvState.cashSession.openedAt);
      }
    }, 1000);
  }

  function isTextInputElement(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
  }

  document.addEventListener("keydown", (e) => {
    const modalBackdrop = $pdv("#pdv-modal-backdrop");
    const modalVisible = modalBackdrop && modalBackdrop.style.display === "flex";
    const screen = $pdv("#screen-pdv");
    const pdvVisible = screen && screen.offsetParent !== null;

    if (!pdvVisible && !modalVisible) return;

    if (e.key === "Escape" && modalVisible) {
      e.preventDefault();
      closeModal();
      return;
    }

    if (e.key === "F2") {
      e.preventDefault();
      if (pdvState.lastReceiptHtml) {
        printHtmlContent(pdvState.lastReceiptHtml);
      } else {
        handleReprint();
      }
      return;
    }

    if (e.key === "F4") {
      e.preventDefault();
      if (pdvState.cart.length) {
        closeModal();
        finalizeSale();
      } else {
        openQuickSaleModal();
      }
      return;
    }

    if (e.key === "F8") {
      e.preventDefault();
      if (pdvState.postSaleModalOpen) {
        startNewQuickSaleFromPostSale();
      } else {
        openQuickSaleModal();
      }
      return;
    }

    if (e.key === "F9") {
      e.preventDefault();
      openCloseCashModal();
      return;
    }

    if (pdvState.postSaleModalOpen && modalVisible) {
      const keyLower = (e.key || "").toLowerCase();
      if (keyLower === "p") {
        e.preventDefault();
        printHtmlContent(pdvState.lastReceiptHtml);
      } else if (e.key === "Enter" && !isTextInputElement(document.activeElement)) {
        e.preventDefault();
        startNewQuickSaleFromPostSale();
      }
    }
  });

  document.addEventListener(
    "click",
    (e) => {
      const backBtn = e.target.closest("button, a");
      if (backBtn && isPdvScreenActive()) {
        const label = (backBtn.textContent || "").trim().toLowerCase();
        if (
          backBtn.id !== "pdv-back-panel" &&
          (label.includes("voltar ao início") || label.includes("voltar ao inicio"))
        ) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setTimeout(() => showPdvHomeScreen(), 20);
          return;
        }
      }

      const trigger = e.target.closest('[data-screen="pdv"], #menu-pdv, [href="#pdv"]');
      if (trigger) {
        clearExternalQuickSaleFlags();
        setTimeout(() => showPdvHomeScreen(), 50);
      }
    },
    true
  );

  window.renderPdvScreen = renderPdvScreen;
  window.showPdvHomeScreen = showPdvHomeScreen;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      clearExternalQuickSaleFlags();
      if ($pdv("#screen-pdv")) renderPdvScreen();
    });
  } else if ($pdv("#screen-pdv")) {
    clearExternalQuickSaleFlags();
    renderPdvScreen();
  }
})();
