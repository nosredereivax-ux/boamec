(function () {
  "use strict";

  const STORAGE_KEY = "boamec_pdv_caixa_v1";
  const APP_STORAGE_KEY = "boamec-production-state-v3";

  const pdvState = {
    cashSession: null,
    lastClosingBalance: 10.0,
    cart: [],
    searchQuery: "",
    quantity: 1,
    discount: 0,
    discountDraft: "0",
    isEditingDiscount: false,
    discountType: "amount",
    paymentMethod: "PIX",
    // M17: valor recebido em dinheiro (para calcular o troco).
    receivedAmount: 0,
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
    remoteProducts: [],
    isPdvActive: false,
    // A10: sequencia propria do PDV (nao compartilha state.sequence das OS).
    pdvSequence: 0,
    // B5: sequencia propria dos caixas (CX-0001...), persistida como a do
    // PDV — antes o codigo do caixa consumia state.sequence (numeracao das
    // OS) e cada abertura de caixa furava um numero de OS.
    cashSequence: 0,
    // A12: fechamentos de caixa persistidos (para listar/reimprimir).
    closings: [],
    // Fechamentos remotos: ultimo carregamento de caixa_fechamentos
    // (throttle de 60 s para nao buscar a cada abertura do PDV).
    remoteClosingsLoadedAt: 0,
    // A1: id do timeout que agenda showPdvHomeScreen() (cancelavel).
    pdvShowTimeout: null
  };

  const $pdv = (selector, root = document) => root.querySelector(selector);
  const $$pdv = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  // M24: escape de dados do usuario antes de interpolar em innerHTML
  // (nomes de produto/cliente, observacoes e operador vao para o HTML).
  function escHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }

  // B16: rotulos canonicos de forma de pagamento — os mesmos do modal de
  // recebimento da OS em app.js ("Pix", "Dinheiro", "Cartao de debito",
  // "Cartao de credito"). O PDV guarda codigos internamente (PIX,
  // DINHEIRO, CARTAO_CREDITO, CARTAO_DEBITO); a conversao acontece so na
  // exibicao e na gravacao da venda, para o banco, o caixa e os
  // relatorios usarem um unico conjunto de rotulos.
  const PAYMENT_METHOD_LABELS = {
    PIX: "Pix",
    DINHEIRO: "Dinheiro",
    CARTAOCREDITO: "Cartao de credito",
    CARTAODEDEBITO: "Cartao de debito"
  };
  function paymentMethodLabel(method) {
    const raw = String(method || "").trim();
    if (!raw) return "Pix";
    const key = raw
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    return PAYMENT_METHOD_LABELS[key] || raw;
  }

  // Formas de pagamento aceitas na configuracao da empresa: o PDV so
  // oferece as marcadas la (padrao: todas as quatro).
  function pdvPaymentMethodOptions() {
    const all = [["PIX", "Pix"], ["DINHEIRO", "Dinheiro"], ["CARTAO_CREDITO", "Cartao de credito"], ["CARTAO_DEBITO", "Cartao de debito"]];
    const accepted = (typeof acceptedPaymentMethods === "function" ? acceptedPaymentMethods() : null) || ["Pix", "Dinheiro", "Cartao de credito", "Cartao de debito"];
    return all.filter(([code, label]) => accepted.includes(label)).map(([code, label]) => `<option value="${code}" ${pdvState.paymentMethod === code ? "selected" : ""}>${label}</option>`).join("");
  }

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

  // M25: o host real e <main class="main-area"> — os demais seletores
  // nao existem no app e so mascaravam a busca.
  function findMainWorkspaceHost() {
    const candidates = [
      $pdv("main.main-area"),
      $pdv("main")
    ];

    for (const el of candidates) {
      if (el && el.offsetParent !== null) return el;
    }

    const otherScreens = $$pdv('[id^="screen-"]').filter((s) => s.id !== "screen-pdv");
    for (const scr of otherScreens) {
      if (scr.parentElement) return scr.parentElement;
    }

    return document.body;
  }

  function ensurePdvContainer() {
    let container = $pdv("#screen-pdv");
    if (!container) {
      const host = findMainWorkspaceHost();
      container = document.createElement("section");
      container.id = "screen-pdv";
      container.dataset.screen = "pdv";
      container.style.cssText = "padding:20px;width:100%;box-sizing:border-box;display:none;";
      host.appendChild(container);
    }
    return container;
  }

  function hidePdvScreen() {
    // A1/A4: cancela o showPdvHomeScreen() agendado (corrida de 30 ms) e
    // para o relogio do PDV — sem isso o PDV podia reativar por tras da
    // tela de destino (ou do login) e o intervalo seguia rodando.
    if (pdvState.pdvShowTimeout) {
      clearTimeout(pdvState.pdvShowTimeout);
      pdvState.pdvShowTimeout = null;
    }
    if (pdvState.clockTimer) {
      clearInterval(pdvState.clockTimer);
      pdvState.clockTimer = null;
    }
    // C12: lembra se o PDV estava ativo antes de esconde-lo. Quando ele
    // estava ativo, nenhuma outra tela tem "active" e a area principal
    // ficaria em branco: volta para a tela inicial. Quando a saida vem de
    // um clique na sidebar, o setScreen() da tela clicada roda em seguida
    // (fase de bolha) e prevalece sobre este retorno para home.
    const wasActive = pdvState.isPdvActive;
    pdvState.isPdvActive = false;
    // M18: sair do PDV persiste o carrinho em vez de descarta-lo — a
    // venda em curso volta ao reabrir (ou apos um refresh).
    savePersistedPdv();
    closeModal();
    const container = $pdv("#screen-pdv");
    if (container) {
      container.style.display = "none";
      container.classList.remove("active");
      container.innerHTML = "";
    }
    // Desfaz o display:none inline gravado por showPdvHomeScreen() nas
    // outras telas, devolvendo o controle da visibilidade à classe "active".
    // Sem isso, setScreen() em app.js só adiciona "active" e a tela de
    // destino continua escondida (área principal em branco após sair do PDV).
    $$pdv('[id^="screen-"]').forEach((el) => {
      if (el.id !== "screen-pdv") el.style.display = "";
    });
    if (wasActive && typeof window.setScreen === "function") {
      window.setScreen("home");
    }
  }

  function showPdvHomeScreen() {
    pdvState.isPdvActive = true;
    const container = ensurePdvContainer();

    // A4: visibilidade controlada pela classe "active" (CSS .screen), nao
    // por display:none inline nas outras telas — o inline sobrevivia ao
    // setScreen() e deixava a tela de destino em branco. O PDV mantem
    // display:block inline porque o container nasce com display:none
    // inline (ensurePdvContainer) e a classe sozinha nao o sobreporia.
    // B1: este laco espelha o de setScreen() em app.js, mas nao e morto:
    // o listener de captura do PDV chama showPdvHomeScreen() direto
    // (sem passar por setScreen) para cliques fora de data-screen="pdv",
    // e nesse caminho so ele esconde as outras telas. Nao remover.
    $$pdv('[id^="screen-"]').forEach((el) => {
      if (el.id === "screen-pdv") {
        el.style.display = "block";
        el.classList.remove("hidden", "d-none");
        el.classList.add("active");
      } else {
        el.style.display = "";
        el.classList.remove("active");
      }
    });

    renderPdvScreen(container);
    // A12: busca os fechamentos de outros aparelhos para a lista de
    // reimpressao (fire-and-forget, com throttle; falha e silenciosa).
    loadRemoteClosings();
  }

  // M25: operador vem do perfil do backend ou do nome exibido na
  // sidebar ([data-current-user-name]); o seletor .sidebar-user-name
  // nao existe e "Ederson Oliveira" era um fixo errado.
  function getOperatorInfo() {
    const backendUser = window.BOAMEC_BACKEND?.profile || {};
    const appUser =
      (typeof window.currentUser === "function" ? window.currentUser() : null) || {};
    const name =
      backendUser.nome ||
      $pdv("[data-current-user-name]")?.textContent?.trim() ||
      appUser.name ||
      "Operador";
    const role = backendUser.cargo || appUser.role || "Operador";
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
      }
    }

    for (const value of Object.values(rootObj)) {
      if (value && typeof value === "object" && !Array.isArray(value)) {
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
    // M8: o remoto prevalece sobre o local por id/codigo — as fontes
    // entram em ordem e a ultima escrita no Map vence (antes o remoto
    // so era usado quando nao havia nenhum produto local).
    const sources = [getAppState(), window.state, getProductsFromStorage(), pdvState.remoteProducts];
    const products = sources.flatMap((source) =>
      Array.isArray(source) ? source : collectProductArrays(source)
    );

    const uniqueProducts = new Map();
    for (const product of products) {
      if (!product || typeof product !== "object") continue;
      if (product.status && String(product.status).toLowerCase() === "inativo") continue;

      // M26: merge por codigo quando houver (remoto e local do mesmo
      // produto tem ids diferentes, mas o mesmo codigo) — o remoto
      // entra por ultimo nas fontes e prevalece; sem codigo, usa o id.
      const code = product.code ?? product.codigo ?? product.sku ?? "";
      const id =
        product.id ??
        product.uuid ??
        product.name ??
        product.nome;
      const key = code
        ? `code:${String(code)}`
        : id !== undefined && id !== null
          ? `id:${String(id)}`
          : null;

      if (key) {
        uniqueProducts.set(key, product);
      }
    }

    return uniqueProducts.size ? Array.from(uniqueProducts.values()) : pdvState.remoteProducts;
  }

  async function fetchProductsFromSupabaseIfNeeded(force = false) {
    const current = getProductsList();
    // M8: busca o remoto mesmo havendo produtos locais (ate ele ser
    // carregado uma vez), para o merge com prevalencia remota valer.
    if (!force && pdvState.remoteProducts.length > 0) return current;

    // M26: a busca usa o cliente do backend (BOAMEC_BACKEND.client) —
    // window.supabaseClient/window.sb nao existem e window.supabase e a
    // biblioteca, sem .from; sem backend ativo nao ha busca remota.
    const sb = window.BOAMEC_BACKEND?.enabled ? window.BOAMEC_BACKEND.client : null;

    if (!sb || typeof sb.from !== "function") return current;

    try {
      const empresaId =
        window.BOAMEC_BACKEND?.company?.id || window.BOAMEC_BACKEND?.profile?.empresa_id;
      let query = sb.from("produtos").select("*");
      if (empresaId) query = query.eq("empresa_id", empresaId);
      const { data, error } = await query.limit(200);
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

  // B5: codigo do caixa a partir da sequencia propria (cashSequence),
  // nao de state.sequence — abrir o caixa nao consome numero de OS.
  function nextCashCode() {
    pdvState.cashSequence = (Number(pdvState.cashSequence) || 0) + 1;
    return `CX-${String(pdvState.cashSequence).padStart(4, "0")}`;
  }

  // A10: sequencia propria do PDV, persistida no estado local do PDV.
  // Nao usa state.sequence (numeracao das OS) para nao furar a numeracao
  // das ordens de servico.
  function nextPdvCode() {
    pdvState.pdvSequence = (Number(pdvState.pdvSequence) || 0) + 1;
    return `PDV-${String(pdvState.pdvSequence).padStart(4, "0")}`;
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
        // A10/A12: restaura a sequencia do PDV e os fechamentos de caixa.
        if (typeof parsed.pdvSequence === "number") pdvState.pdvSequence = parsed.pdvSequence;
        // B5: restaura a sequencia dos caixas (CX-...).
        if (typeof parsed.cashSequence === "number") pdvState.cashSequence = parsed.cashSequence;
        if (Array.isArray(parsed.closings)) pdvState.closings = parsed.closings;
        // M18: carrinho, desconto, pagamento e OS resgatada sobrevivem
        // ao refresh (antes so caixa, vendas e fechamentos persistiam).
        if (Array.isArray(parsed.cart)) {
          pdvState.cart = parsed.cart;
          // Religa cada item ao produto vivo do cadastro (o restaurado
          // e uma copia solta); sem isso a baixa de estoque em
          // finalizeSale nao alcancaria o produto.
          pdvState.cart.forEach((item) => {
            const live = getProductsList().find(
              (p) => String(getProductId(p)) === String(item.id)
            );
            if (live) item.rawProduct = live;
          });
        }
        if (typeof parsed.discount === "number") {
          pdvState.discount = parsed.discount;
          pdvState.discountDraft = String(parsed.discount);
        }
        if (parsed.discountType === "amount" || parsed.discountType === "percent") {
          pdvState.discountType = parsed.discountType;
        }
        if (typeof parsed.paymentMethod === "string" && parsed.paymentMethod) {
          pdvState.paymentMethod = parsed.paymentMethod;
        }
        if (typeof parsed.receivedAmount === "number") pdvState.receivedAmount = parsed.receivedAmount;
        if (parsed.activeOrder && typeof parsed.activeOrder === "object") {
          pdvState.activeOrder = parsed.activeOrder;
        }
        if (typeof parsed.customerLabel === "string" && parsed.customerLabel) {
          pdvState.customerLabel = parsed.customerLabel;
        }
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

    // A19: OS em aberto derivadas das OS reais do app (nao pagas, com
    // valor maior que zero). Antes, openOrders so era preenchido a partir
    // de state.ordens_servico / state.workOrders, que nunca sao populados
    // — a lista de resgate estava sempre vazia.
    if (Array.isArray(st.orders)) {
      // B3: um so campo canonico por dado (antes id/codigo/numero,
      // cliente/cliente_nome e saldo_pendente/total/value repetiam o mesmo
      // valor e os leitores usavam cadeias de fallback). state.orders ja
      // usa os campos minusculos; nao ha chaves maiusculas legadas nele.
      pdvState.openOrders = st.orders
        .filter((o) => !o.paid && Number(o.value || 0) > 0 && o.origem !== "PDV")
        .map((o) => ({
          id: o.id,
          dbId: o.dbId || null,
          cliente_nome: o.client,
          veiculo: o.vehicle || "",
          placa: o.plate || "",
          saldo_pendente: Number(o.value || 0),
          value: Number(o.value || 0),
          openedAt: o.openedAt || null,
          status: o.status || ""
        }));
    }
  }

  function savePersistedPdv() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          cashSession: pdvState.cashSession,
          lastClosingBalance: pdvState.lastClosingBalance,
          salesHistory: pdvState.salesHistory.slice(0, 100),
          pdvSequence: pdvState.pdvSequence,
          // B5: a sequencia dos caixas persiste junto com a do PDV.
          cashSequence: pdvState.cashSequence,
          closings: (pdvState.closings || []).slice(0, 50),
          // M18: o estado da venda em curso persiste junto com o caixa.
          cart: pdvState.cart,
          discount: pdvState.discount,
          discountType: pdvState.discountType,
          paymentMethod: pdvState.paymentMethod,
          receivedAmount: pdvState.receivedAmount,
          activeOrder: pdvState.activeOrder,
          customerLabel: pdvState.customerLabel
        })
      );
    } catch (err) {
      console.warn("Falha ao salvar estado local do PDV:", err);
    }

    if (typeof window.saveState === "function") {
      try {
        window.saveState();
      } catch (err) {
        console.warn("saveState falhou:", err);
      }
    }
  }

  function getCashSummary() {
    const session = pdvState.cashSession;
    const initial = session ? Number(session.initialAmount || 0) : 0;
    const movements = session && Array.isArray(session.movements) ? session.movements : [];

    let salesCash = 0;
    let salesTotal = 0;
    let supplies = 0;
    let withdrawals = 0;
    let changeReturned = 0;
    const byMethod = {};

    for (const mov of movements) {
      const amount = Number(mov.amount || 0);
      // B16: agrupa pelo rotulo canonico (vendas antigas guardam "PIX" /
      // "DINHEIRO" e as novas "Pix" / "Dinheiro" — sem isso o caixa
      // mostrava duas linhas para o mesmo meio).
      const method = paymentMethodLabel(mov.paymentMethod);
      if (mov.type === "sale") {
        salesTotal += amount;
        if (method === "Dinheiro") {
          salesCash += amount;
        }
        if (!byMethod[method]) {
          byMethod[method] = { method, count: 0, total: 0 };
        }
        byMethod[method].count += 1;
        byMethod[method].total += amount;
      } else if (mov.type === "supply") {
        supplies += amount;
      } else if (mov.type === "withdrawal") {
        withdrawals += amount;
      } else if (mov.type === "change") {
        changeReturned += amount;
      }
    }

    const expectedCash = initial + salesCash + supplies - withdrawals - changeReturned;
    // M15: "vendas no dia" usa a data local, nao UTC — compara os
    // componentes locais da data de cada venda.
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const localDay = (iso) => {
      const d = new Date(iso || 0);
      if (Number.isNaN(d.getTime())) return "";
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    const todaySales = pdvState.salesHistory.filter((s) => localDay(s.createdAt) === todayStr);
    const todayCount = todaySales.length;
    const todayRevenue = todaySales.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
    const avgTicket = todayCount > 0 ? todayRevenue / todayCount : 0;

    return {
      isOpen: Boolean(session),
      cashCode: session?.id || "—",
      initial,
      supplies,
      withdrawals,
      changeReturned,
      salesTotal,
      expectedCash,
      systemBalance: expectedCash,
      todayCount,
      todayRevenue,
      avgTicket,
      byMethod: Object.values(byMethod),
      movements
    };
  }

  function openCashRegister(initialAmount, notes = "") {
    const code = nextCashCode();
    pdvState.cashSession = {
      id: code,
      openedAt: new Date().toISOString(),
      initialAmount: Number(initialAmount) || 0,
      notes: String(notes || "").trim(),
      movements: []
    };
    savePersistedPdv();
    if (pdvState.isPdvActive) renderPdvScreen();
    openModal(
      "Caixa aberto",
      `
        <div style="text-align:center;padding:12px 0;">
          <div style="width:52px;height:52px;border-radius:999px;background:#eef2ff;color:#4f46e5;display:inline-flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;margin-bottom:12px;">✓</div>
          <h4 style="margin:0 0 6px;font-size:20px;">Caixa aberto (${code})</h4>
          <p style="margin:0 0 18px;color:#64748b;">O PDV está pronto para operar. Suprimento inicial: <strong>${formatMoney(initialAmount)}</strong>.</p>
          <button type="button" class="pdv-btn pdv-btn-primary" data-pdv-close-modal="1">OK</button>
        </div>
      `
    );
  }

  // B1/B2: unico ponto de registro local de movimentacao no caixa.
  // Antes, addCashMovement e finalizeSale (venda e troco) empurravam
  // direto em cashSession.movements em tres lugares. O saldo local do
  // caixa deriva de movements via getCashSummary(); nao ha campo de
  // saldo separado para divergir do que foi registrado.
  function appendCashMovement(movement) {
    if (!pdvState.cashSession) return false;
    pdvState.cashSession.movements.push(movement);
    return true;
  }

  async function addCashMovement(type, amount, notes = "", paymentMethod = "DINHEIRO") {
    if (!pdvState.cashSession) {
      notify("Abra o caixa antes de registrar movimentações.", "warning");
      return false;
    }
    const cleanAmount = Math.max(0, Number(amount) || 0);
    if (cleanAmount <= 0) {
      notify("Informe um valor maior que zero.", "warning");
      return false;
    }

    const movement = {
      id: `MOV-${Date.now()}`,
      type,
      amount: cleanAmount,
      paymentMethod,
      notes: String(notes || "").trim(),
      createdAt: new Date().toISOString()
    };
    appendCashMovement(movement);

    // C2: o sync vive em window.BOAMEC_BACKEND.syncSaveFinanceMovement.
    // Com backend ativo, a falha no sync desfaz a movimentacao local e nao
    // mostra sucesso, para o usuario poder tentar de novo.
    const backend = window.BOAMEC_BACKEND?.enabled ? window.BOAMEC_BACKEND : null;
    if (backend && typeof backend.syncSaveFinanceMovement === "function") {
      try {
        const saved = await backend.syncSaveFinanceMovement({
          caixa_codigo: pdvState.cashSession.id,
          tipo: type === "supply" ? "entrada" : "saida",
          subtipo: type === "supply" ? "suprimento" : "sangria",
          valor: cleanAmount,
          observacao: notes
        });
        // B8: adota o id remoto da movimentacao (antes era ignorado).
        if (saved?.id) movement.dbId = saved.id;
      } catch (err) {
        pdvState.cashSession.movements.pop();
        console.error("Falha ao sincronizar movimentação de caixa:", err);
        notify("Nao foi possivel registrar a movimentacao no servidor. Tente novamente.", "error");
        return false;
      }
    }

    savePersistedPdv();
    closeModal();
    if (pdvState.isPdvActive) renderPdvScreen();
    notify(
      type === "supply" ? "Suprimento registrado no caixa." : "Sangria registrada no caixa.",
      "success"
    );
    return movement;
  }

  // A12 (tabela caixa_fechamentos, migration 202612090004): mapeia o
  // fechamento local para as colunas da tabela. total_cartao soma debito
  // e credito (o resumo separa os dois em byMethod). movimentos leva o
  // detalhe necessario para reimprimir: abertura, observacoes, movimentos
  // e totais por forma de pagamento.
  function buildCashClosingRow(closedSession) {
    const s = closedSession.summary || {};
    const byMethod = Array.isArray(s.byMethod) ? s.byMethod : [];
    const totalBy = (label) =>
      byMethod.filter((m) => m.method === label).reduce((acc, m) => acc + (Number(m.total) || 0), 0);
    return {
      caixa_codigo: closedSession.id || null,
      data_fechamento: closedSession.closedAt || new Date().toISOString(),
      operador: getOperatorInfo().name,
      valor_inicial: Number(s.initial || 0),
      valor_final: Number(closedSession.countedBalance || 0),
      diferenca: Number(closedSession.difference || 0),
      total_vendas: Number(s.salesTotal || 0),
      total_dinheiro: totalBy("Dinheiro"),
      total_cartao: totalBy("Cartao de debito") + totalBy("Cartao de credito"),
      total_pix: totalBy("Pix"),
      total_sangrias: Number(s.withdrawals || 0),
      total_suprimentos: Number(s.supplies || 0),
      total_troco: Number(s.changeReturned || 0),
      movimentos: {
        openedAt: closedSession.openedAt || null,
        notes: closedSession.closingNotes || "",
        movements: Array.isArray(s.movements) ? s.movements : [],
        byMethod
      }
    };
  }

  // A12: reconstrói o formato local de fechamento a partir de uma linha
  // de caixa_fechamentos, para a lista de reimpressao aceitar fechamentos
  // de outros aparelhos. esperado em caixa = contado - diferenca.
  function mapRemoteCashClosing(row) {
    if (!row || typeof row !== "object") return null;
    const detail = row.movimentos && typeof row.movimentos === "object" ? row.movimentos : {};
    const byMethod = Array.isArray(detail.byMethod)
      ? detail.byMethod
      : [
          { method: "Dinheiro", count: 0, total: Number(row.total_dinheiro || 0) },
          { method: "Pix", count: 0, total: Number(row.total_pix || 0) },
          { method: "Cartao", count: 0, total: Number(row.total_cartao || 0) }
        ].filter((m) => m.total > 0);
    const expectedCash = Number(row.valor_final || 0) - Number(row.diferenca || 0);
    return {
      id: row.caixa_codigo || `CX-${String(row.id || "").slice(0, 8)}`,
      dbId: row.id || null,
      openedAt: detail.openedAt || row.data_fechamento || null,
      closedAt: row.data_fechamento || null,
      countedBalance: Number(row.valor_final || 0),
      expectedCash,
      difference: Number(row.diferenca || 0),
      closingNotes: detail.notes || "",
      summary: {
        initial: Number(row.valor_inicial || 0),
        supplies: Number(row.total_suprimentos || 0),
        withdrawals: Number(row.total_sangrias || 0),
        changeReturned: Number(row.total_troco || 0),
        salesTotal: Number(row.total_vendas || 0),
        expectedCash,
        systemBalance: expectedCash,
        todayCount: 0,
        todayRevenue: 0,
        avgTicket: 0,
        byMethod,
        movements: Array.isArray(detail.movements) ? detail.movements : []
      }
    };
  }

  // A12: envia o fechamento para o Supabase sem bloquear o fechamento
  // em si. Falha (backend desligado, tabela ainda nao aplicada, rede)
  // mantem o fechamento local e avisa — nunca desfaz o fechamento.
  async function syncCashClosingToServer(closedSession) {
    const backend = window.BOAMEC_BACKEND?.enabled ? window.BOAMEC_BACKEND : null;
    if (!backend || typeof backend.syncSaveCashClosing !== "function") return;
    try {
      const saved = await backend.syncSaveCashClosing(buildCashClosingRow(closedSession));
      if (saved && saved.id) {
        // B8: adota o id remoto (o fechamento local passa a ser o mesmo
        // registro que a lista remota devolve — sem isso a mesclagem o
        // trataria como duplicata por (caixa_codigo + data_fechamento)).
        closedSession.dbId = saved.id;
        savePersistedPdv();
      } else {
        notify("Fechamento salvo apenas neste aparelho (não foi para o servidor).", "warning");
      }
    } catch (err) {
      console.warn("Falha ao sincronizar fechamento de caixa:", err);
      notify("Fechamento salvo apenas neste aparelho (não foi para o servidor).", "warning");
    }
  }

  // A12: carrega os fechamentos recentes do Supabase e mescla com os
  // locais, para a lista de reimpressao mostrar fechamentos de outros
  // aparelhos. Deduplica por id remoto (dbId) ou por (caixa_codigo +
  // data_fechamento). Falha de rede/tabela nao aplicada e silenciosa:
  // segue so com o historico local. Throttle de 60 s.
  async function loadRemoteClosings() {
    const backend = window.BOAMEC_BACKEND?.enabled ? window.BOAMEC_BACKEND : null;
    if (!backend || typeof backend.syncListCashClosings !== "function") return;
    const now = Date.now();
    if (now - (pdvState.remoteClosingsLoadedAt || 0) < 60000) return;
    pdvState.remoteClosingsLoadedAt = now;
    let rows = [];
    try {
      rows = await backend.syncListCashClosings(20);
    } catch (err) {
      console.warn("Falha ao carregar fechamentos remotos:", err);
      return;
    }
    if (!Array.isArray(rows) || !rows.length) return;
    const keyOf = (c) => (c.dbId ? `db:${c.dbId}` : `local:${c.id}|${c.closedAt}`);
    const seen = new Set((pdvState.closings || []).map(keyOf));
    let added = 0;
    for (const row of rows) {
      const closing = mapRemoteCashClosing(row);
      if (!closing) continue;
      if (seen.has(keyOf(closing))) continue;
      // Mesmo fechamento ja salvo localmente antes do sync devolver o id:
      // o local tem id+closedAt iguais mas sem dbId — adota o remoto.
      const localKey = `local:${closing.id}|${closing.closedAt}`;
      if (seen.has(localKey)) {
        const idx = (pdvState.closings || []).findIndex((c) => keyOf(c) === localKey);
        if (idx >= 0) pdvState.closings[idx] = closing;
        seen.add(keyOf(closing));
        added++;
        continue;
      }
      seen.add(keyOf(closing));
      pdvState.closings.push(closing);
      added++;
    }
    if (!added) return;
    pdvState.closings.sort((a, b) => new Date(b.closedAt || 0) - new Date(a.closedAt || 0));
    pdvState.closings = pdvState.closings.slice(0, 50);
    savePersistedPdv();
    if (pdvState.isPdvActive) renderPdvScreen();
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
    // A12: o fechamento passa a ser persistido (alem do saldo) para poder
    // ser listado e reimpresso depois, localmente e no Supabase
    // (caixa_fechamentos, migration 202612090004). O sync nao bloqueia
    // o fechamento: se falhar, o fechamento fica so neste aparelho e o
    // usuario e avisado.
    pdvState.closings = [closedSession, ...(pdvState.closings || [])].slice(0, 50);
    savePersistedPdv();
    syncCashClosingToServer(closedSession);
    if (pdvState.isPdvActive) renderPdvScreen();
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
    if (!prod) return false;
    const qty = Math.max(1, Number(qtyToAdd ?? pdvState.quantity) || 1);
    const id = String(getProductId(prod));
    const name = getProductName(prod);
    const code = getProductCode(prod);
    const price = getProductPrice(prod);
    // M30: produto sem preco valido nao entra no carrinho (antes era
    // possivel vender item de R$ 0,00).
    if (!(price > 0)) {
      notify(`Produto ${name} sem preço válido; confira o cadastro antes de vender.`, "warning");
      return false;
    }
    const stock = getProductStock(prod);

    // A11: nao permite vender mais do que existe em estoque. stock null
    // significa estoque nao controlado — nesse caso nao ha limite.
    const existing = pdvState.cart.find((item) => String(item.id) === id);
    const wanted = (existing ? existing.qty : 0) + qty;
    if (stock !== null && wanted > stock) {
      notify(`Estoque insuficiente para ${name}: disponivel ${stock}, solicitado ${wanted}.`, "warning");
      return false;
    }
    if (existing) {
      existing.qty += qty;
      if (!existing.price && price) existing.price = price;
    } else {
      pdvState.cart.push({
        id,
        code,
        name,
        price,
        qty,
        stock,
        rawProduct: prod
      });
    }

    notify(`Adicionado: ${qty}x ${name}`, "success");
    // M18: o carrinho persiste a cada adicao (refresh nao perde a venda).
    savePersistedPdv();
    return true;
  }

  function updateCartItemQty(index, delta) {
    const item = pdvState.cart[index];
    if (!item) return;
    const nextQty = item.qty + delta;
    if (nextQty <= 0) {
      pdvState.cart.splice(index, 1);
    } else {
      // A11: respeita o estoque tambem ao aumentar a quantidade no carrinho.
      if (item.stock !== null && item.stock !== undefined && nextQty > Number(item.stock)) {
        notify(`Estoque insuficiente para ${item.name}: disponivel ${item.stock}.`, "warning");
        return;
      }
      item.qty = nextQty;
    }
    // M18: quantidade do carrinho persiste a cada ajuste.
    savePersistedPdv();
  }

  function buildReceiptHtml(sale) {
    const itemsRows = (sale.items || [])
      .map(
        (it) => `
          <tr>
            <td style="padding:4px 0;border-bottom:1px solid #e2e8f0;">${escHtml(it.name)} (${it.qty}x)</td>
            <td style="padding:4px 0;border-bottom:1px solid #e2e8f0;text-align:right;">${formatMoney(it.qty * it.price)}</td>
          </tr>
        `
      )
      .join("");

    return `
      <div id="pdv-printable-area" style="font-family:Arial,sans-serif;color:#0f172a;max-width:520px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid #cbd5e1;padding-bottom:10px;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;font-size:18px;">BOAMEC — Comprovante PDV</h3>
            <div style="font-size:12px;color:#64748b;">Venda: <strong>${sale.code}</strong> • Caixa: ${sale.cashCode || "Avulso"}</div>
          </div>
          <div style="font-size:12px;color:#64748b;text-align:right;">${formatDateTime(sale.createdAt)}</div>
        </div>
        <div style="font-size:13px;margin-bottom:10px;">
          <strong>Cliente:</strong> ${escHtml(sale.customer || "Venda Balcão / Consumidor Final")}<br/>
          <strong>Pagamento:</strong> ${escHtml(paymentMethodLabel(sale.paymentMethod))}
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:12px;">
          <thead>
            <tr>
              <th style="text-align:left;border-bottom:1px solid #94a3b8;padding-bottom:4px;">Item</th>
              <th style="text-align:right;border-bottom:1px solid #94a3b8;padding-bottom:4px;">Valor</th>
            </tr>
          </thead>
          <tbody>${itemsRows}</tbody>
        </table>
        <div style="font-size:13px;line-height:1.6;">
          <div>Subtotal: <strong>${formatMoney(sale.subtotal)}</strong></div>
          <div>Desconto: <strong>-${formatMoney(sale.discountValue)}</strong></div>
          ${sale.receivedAmount ? `<div>Valor recebido: <strong>${formatMoney(sale.receivedAmount)}</strong></div>` : ""}
          ${sale.change ? `<div>Troco: <strong>${formatMoney(sale.change)}</strong></div>` : ""}
          <div style="font-size:16px;margin-top:4px;">Total pago: <strong>${formatMoney(sale.total)}</strong></div>
        </div>
      </div>
    `;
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
              <div style="font-size:12px;">Pagamento: <strong>${escHtml(paymentMethodLabel(saleRecord.paymentMethod))}</strong> • Cliente: ${escHtml(saleRecord.customer)}</div>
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
    pdvState.receivedAmount = 0;
    pdvState.customerLabel = "Venda Balcão / Consumidor Final";
    savePersistedPdv();
    closeModal();
    if (pdvState.isPdvActive) renderPdvScreen();
    await openQuickSaleModal();
  }

  // A19: da baixa na OS resgatada ao finalizar: marca como paga no estado
  // local, registra o recebimento no Supabase e tira da lista de abertas.
  // Sem isso a OS ficava pendente para sempre e a venda virava so uma
  // venda avulsa duplicada.
  async function settleRescuedOrder(rescued) {
    const st = getAppState();
    const osObj = Array.isArray(st.orders)
      ? st.orders.find((o) => String(o.dbId || o.id) === String(rescued.dbId || rescued.id))
      : null;
    const target = osObj || rescued;
    if (osObj) {
      osObj.paid = true;
      osObj.status = "Paga";
      osObj.statusKey = "paid";
    }
    pdvState.openOrders = pdvState.openOrders.filter(
      (o) => String(o.dbId || o.id) !== String(rescued.dbId || rescued.id)
    );
    const backend = window.BOAMEC_BACKEND?.enabled ? window.BOAMEC_BACKEND : null;
    if (backend && typeof backend.syncReceiveOrder === "function") {
      try {
        const ok = await backend.syncReceiveOrder(target);
        if (ok === false) {
          notify("OS resgatada marcada como paga neste aparelho, mas o recebimento nao foi sincronizado.", "warning");
        }
      } catch (err) {
        console.error("Falha ao registrar recebimento da OS resgatada:", err);
        notify("OS resgatada marcada como paga neste aparelho, mas o recebimento nao foi sincronizado.", "warning");
      }
    }
    if (typeof window.saveState === "function") {
      try { window.saveState(); } catch (_) {}
    }
  }

  async function finalizeSale() {
    const activeOrder = pdvState.activeOrder;
    if (!pdvState.cart.length && !activeOrder) {
      notify("Adicione ao menos um produto ao carrinho antes de finalizar.", "warning");
      return;
    }

    // C10: nao permite vender sem caixa aberto. O carrinho e preservado
    // para a venda ser concluida depois que o caixa for aberto.
    if (!pdvState.cashSession) {
      notify("Abra o caixa antes de finalizar a venda.", "warning");
      openOpenCashModal();
      return;
    }

    // A19: so a OS resgatada, sem itens no carrinho — nao ha venda avulsa
    // a registrar; apenas da baixa na OS.
    if (!pdvState.cart.length && activeOrder) {
      const code = activeOrder.id;
      await settleRescuedOrder(activeOrder);
      pdvState.activeOrder = null;
      pdvState.receivedAmount = 0;
      pdvState.customerLabel = "Venda Balcão / Consumidor Final";
      savePersistedPdv();
      if (pdvState.isPdvActive) renderPdvScreen();
      notify(`OS #${code} recebida.`, "success");
      return;
    }

    // A11: revalida o estoque antes de finalizar (o estoque pode ter
    // mudado depois que o item entrou no carrinho).
    for (const item of pdvState.cart) {
      if (item.stock !== null && item.stock !== undefined && item.qty > Number(item.stock)) {
        notify(`Estoque insuficiente para ${item.name}: disponivel ${item.stock}, solicitado ${item.qty}.`, "error");
        return;
      }
    }

    const totals = getCartTotals();
    // M30: venda de R$ 0,00 nao finaliza (desconto zerando o total ou
    // itens sem preco).
    if (!(totals.total > 0)) {
      notify("A venda precisa ter um valor total maior que zero.", "warning");
      return;
    }
    // M17: troco — so para pagamento em dinheiro. Valor recebido menor
    // que o total aborta a venda; o troco vira movimento "change".
    const isCashPayment = ["DINHEIRO", "Dinheiro"].includes(pdvState.paymentMethod);
    const receivedAmount = isCashPayment ? Number(pdvState.receivedAmount) || 0 : 0;
    if (isCashPayment && receivedAmount > 0 && receivedAmount < totals.total) {
      notify(`Valor recebido (${formatMoney(receivedAmount)}) menor que o total (${formatMoney(totals.total)}).`, "warning");
      return;
    }
    const changeAmount =
      isCashPayment && receivedAmount > 0 ? Math.max(0, receivedAmount - totals.total) : 0;
    pdvState.discount = totals.rawDiscount;
    pdvState.discountDraft = String(totals.rawDiscount);
    pdvState.isEditingDiscount = false;

    const saleCode = nextPdvCode();
    // C3: contrato alinhado com syncSavePdvSale — numero numerico (extraido
    // do codigo "PDV-0001"), clientName e discount, alem dos campos legados
    // code/customer/discountValue usados pelo recibo e pelo historico local.
    const saleNumber = Number(String(saleCode).split("-").pop());
    const saleRecord = {
      id: saleCode,
      code: saleCode,
      numero: saleNumber,
      origem: "PDV",
      cashCode: pdvState.cashSession?.id || null,
      orderId: pdvState.activeOrder?.id || null,
      customer: pdvState.customerLabel || "Venda Balcão / Consumidor Final",
      clientName: pdvState.customerLabel || "Venda Balcão / Consumidor Final",
      paymentMethod: paymentMethodLabel(pdvState.paymentMethod),
      subtotal: totals.subtotal,
      discountValue: totals.discountValue,
      discount: totals.discountValue,
      total: totals.total,
      // M17: valor recebido e troco (so para dinheiro; null/0 nos demais).
      receivedAmount: receivedAmount || null,
      change: changeAmount,
      // A10: campo do modelo de OS — sem ele, Financeiro e Relatorios
      // mostravam R$ 0,00 e a Home mostrava "OS NaN" para vendas do PDV.
      value: totals.total,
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

    // C2: as funcoes de sync vivem em window.BOAMEC_BACKEND, nao em window
    // (window.syncSavePdvSale / window.syncSaveProducts nunca existiram).
    // Com backend ativo, a falha no sync aborta a finalizacao sem toast de
    // sucesso e sem limpar o carrinho, para a venda poder ser tentada de
    // novo. A baixa local de estoque so acontece depois do sync remoto, para
    // uma nova tentativa nao baixar o estoque duas vezes.
    const backend = window.BOAMEC_BACKEND?.enabled ? window.BOAMEC_BACKEND : null;

    if (backend && typeof backend.syncSavePdvSale === "function") {
      try {
        await backend.syncSavePdvSale(saleRecord);
      } catch (err) {
        console.error("Falha ao persistir venda no Supabase:", err);
        notify("Nao foi possivel registrar a venda no servidor. A venda nao foi finalizada; confira a conexao e tente novamente.", "error");
        return;
      }
    }

    for (const item of pdvState.cart) {
      if (item.rawProduct && item.stock !== null) {
        const nextStock = Math.max(0, item.stock - item.qty);
        if ("stockQty" in item.rawProduct) item.rawProduct.stockQty = nextStock;
        else if ("estoque_atual" in item.rawProduct) item.rawProduct.estoque_atual = nextStock;
        else if ("estoque" in item.rawProduct) item.rawProduct.estoque = nextStock;
      }
    }

    if (backend && typeof backend.syncSaveProducts === "function") {
      try {
        await backend.syncSaveProducts(getProductsList());
      } catch (err) {
        console.warn("Falha ao sincronizar estoque em produtos:", err);
        notify("Estoque nao sincronizado com o servidor; confira os produtos.", "warning");
      }
    }

    // B1: registra pelo mesmo ponto local de addCashMovement (a venda
    // nao passa por syncSaveFinanceMovement — a linha financeira dela e
    // gravada dentro de syncSavePdvSale).
    if (pdvState.cashSession) {
      appendCashMovement({
        id: `SALE-${saleCode}`,
        type: "sale",
        amount: saleRecord.total,
        paymentMethod: saleRecord.paymentMethod,
        notes: `${saleCode} — ${saleRecord.customer}`,
        createdAt: saleRecord.createdAt
      });
    }

    // M17: registra o troco como movimento "change" (o resumo do caixa
    // ja o desconta do saldo esperado) e sincroniza como saida de troco;
    // a falha no sync do troco nao desfaz a venda, apenas avisa.
    if (changeAmount > 0 && pdvState.cashSession) {
      const changeMovement = {
        id: `CHANGE-${saleCode}`,
        type: "change",
        amount: changeAmount,
        paymentMethod: "Dinheiro",
        notes: `${saleCode} — troco`,
        createdAt: saleRecord.createdAt
      };
      appendCashMovement(changeMovement);
      if (backend && typeof backend.syncSaveFinanceMovement === "function") {
        try {
          const saved = await backend.syncSaveFinanceMovement({
            caixa_codigo: pdvState.cashSession.id,
            tipo: "saida",
            subtipo: "troco",
            valor: changeAmount,
            observacao: `Troco ${saleCode}`
          });
          // B8: adota o id remoto do troco (antes era ignorado).
          if (saved?.id) changeMovement.dbId = saved.id;
        } catch (err) {
          console.warn("Falha ao sincronizar troco no servidor:", err);
          notify("Troco registrado no caixa, mas nao sincronizado com o servidor.", "warning");
        }
      }
    }

    const st = getAppState();
    if (Array.isArray(st.orders)) {
      st.orders.unshift(saleRecord);
    }

    // A19: venda com OS resgatada — da baixa na OS apos registrar a venda.
    if (activeOrder) {
      await settleRescuedOrder(activeOrder);
    }

    pdvState.salesHistory.unshift(saleRecord);
    // B18: venda de balcao com cliente novo — salva o cliente no
    // cadastro (antes o nome digitado no PDV so ia para a venda/OS e
    // nunca para a lista de clientes). saveClientRecord mescla por nome,
    // sem duplicar; so chama quando o nome ainda nao existe, para nao
    // disparar o aviso de duplicata. Nao vale para OS resgatada (o
    // cliente ja existe) nem para o consumidor padrao. Nao-fatal: uma
    // falha aqui nao desfaz a venda.
    if (!activeOrder && typeof window.saveClientRecord === "function") {
      const customerName = String(saleRecord.clientName || "").trim();
      const alreadyKnown = (getAppState().clients || []).some(
        (c) => String(c.name || "").trim().toLowerCase() === customerName.toLowerCase()
      );
      if (customerName && customerName !== "Venda Balcão / Consumidor Final" && !alreadyKnown) {
        try {
          await window.saveClientRecord({ name: customerName, phones: [], address: "", vehicles: [] });
        } catch (err) {
          console.warn("[BOAMEC] Cliente do PDV nao foi salvo no cadastro:", err);
        }
      }
    }
    pdvState.lastReceiptHtml = buildReceiptHtml(saleRecord);
    pdvState.cart = [];
    pdvState.discount = 0;
    pdvState.discountDraft = "0";
    pdvState.activeOrder = null;
    pdvState.receivedAmount = 0;
    pdvState.customerLabel = "Venda Balcão / Consumidor Final";

    savePersistedPdv();
    if (pdvState.isPdvActive) renderPdvScreen();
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
        <div id="pdv-modal-card" style="background:#fff;border-radius:16px;max-width:780px;width:100%;max-height:90vh;overflow:auto;padding:24px;box-shadow:0 20px 45px rgba(15,23,42,0.22);position:relative;">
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
    pdvState.quickSaleMode = false;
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
    const summary = getCashSummary();
    openModal(
      "Fechamento do caixa",
      `
        <form id="pdv-close-cash-form">
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:14px;font-size:13px;color:#334155;">
            Saldo esperado em caixa: <strong>${formatMoney(summary.expectedCash)}</strong>
          </div>
          <div style="margin-bottom:14px;">
            <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Saldo contado no caixa</label>
            <input id="pdv-counted-balance" type="text" value="${formatNumberInput(summary.expectedCash)}" style="width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;font-size:16px;font-weight:700;text-align:right;" />
          </div>
          <div style="margin-bottom:18px;">
            <label style="display:block;font-size:13px;color:#475569;margin-bottom:6px;">Observações</label>
            <textarea id="pdv-close-notes" rows="3" placeholder="Observações do fechamento..." style="width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:10px;font-family:inherit;"></textarea>
          </div>
          <div style="display:flex;gap:10px;justify-content:center;">
            <button type="submit" class="pdv-btn pdv-btn-primary">Confirmar fechamento</button>
            <button type="button" class="pdv-btn pdv-btn-secondary" data-pdv-close-modal="1">Cancelar</button>
          </div>
        </form>
      `
    );

    $pdv("#pdv-close-cash-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const counted = parseMoneyInput($pdv("#pdv-counted-balance")?.value);
      const notes = $pdv("#pdv-close-notes")?.value || "";
      closeCashRegister(counted, notes);
    });
  }

  function openClosingReportModal(closedSession) {
    const op = getOperatorInfo();
    const s = closedSession.summary;
    const methodRows = s.byMethod.length
      ? s.byMethod
          .map(
            (m) => `
              <tr>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;">${escHtml(m.method)}</td>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;text-align:center;">${m.count}</td>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatMoney(m.total)}</td>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;text-align:right;">R$ 0,00</td>
              </tr>
            `
          )
          .join("")
      : `<tr><td colspan="4" style="padding:10px 4px;color:#64748b;text-align:center;">Sem pagamentos no período.</td></tr>`;

    const movRows = s.movements.length
      ? s.movements
          .map(
            (mv) => `
              <tr>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;">${formatDateTime(mv.createdAt)}</td>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;">${escHtml(mv.type)}</td>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;">${escHtml(mv.notes || "-")}</td>
                <td style="padding:6px 4px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatMoney(mv.amount)}</td>
              </tr>
            `
          )
          .join("")
      : `<tr><td colspan="4" style="padding:10px 4px;color:#64748b;text-align:center;">Sem movimentações.</td></tr>`;

    const reportHtml = `
      <div id="pdv-printable-area" style="font-size:13px;color:#1e293b;">
        <div style="margin-bottom:14px;border-bottom:1px solid #e2e8f0;padding-bottom:10px;">
          <div style="font-size:18px;font-weight:700;">Fechamento de Caixa #${closedSession.id.replace(/^CX-/, "")}</div>
          <div style="font-size:12px;color:#64748b;">
            Operador: ${escHtml(op.name)} • Abertura: ${formatDateTime(closedSession.openedAt)} • Fechamento: ${formatDateTime(closedSession.closedAt)}
          </div>
        </div>
        <div style="font-weight:700;font-size:11px;letter-spacing:0.05em;color:#64748b;margin-bottom:8px;">SALDO</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
          <div>Saldo inicial: <strong>${formatMoney(s.initial)}</strong></div>
          <div>Esperado em caixa: <strong>${formatMoney(s.expectedCash)}</strong></div>
          <div>Saldo do sistema: <strong>${formatMoney(s.systemBalance)}</strong></div>
          <div>Saldo contado: <strong>${formatMoney(closedSession.countedBalance)}</strong></div>
          <div style="grid-column:1/-1;">Diferença (sobra/falta): <strong>${formatMoney(closedSession.difference)}</strong></div>
        </div>
        <div style="font-weight:700;font-size:11px;letter-spacing:0.05em;color:#64748b;margin-bottom:8px;">RESUMO DO PERÍODO</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;">
          <div>Vendas PDV: <strong>${formatMoney(s.salesTotal)}</strong></div>
          <div>Recebimentos OS: <strong>R$ 0,00</strong></div>
          <div>Suprimentos: <strong>${formatMoney(s.supplies)}</strong></div>
          <div>Sangrias: <strong>${formatMoney(s.withdrawals)}</strong></div>
          <div>Troco devolvido: <strong>${formatMoney(s.changeReturned)}</strong></div>
        </div>
        <div style="font-weight:700;font-size:11px;letter-spacing:0.05em;color:#64748b;margin-bottom:6px;">POR FORMA DE PAGAMENTO</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
          <thead>
            <tr style="color:#64748b;font-size:12px;">
              <th style="text-align:left;">Método</th>
              <th style="text-align:center;">Qtd</th>
              <th style="text-align:right;">Total</th>
              <th style="text-align:right;">Taxa</th>
            </tr>
          </thead>
          <tbody>${methodRows}</tbody>
        </table>
        <div style="font-weight:700;font-size:11px;letter-spacing:0.05em;color:#64748b;margin-bottom:6px;">MOVIMENTAÇÕES DETALHADAS</div>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
          <thead>
            <tr style="color:#64748b;font-size:12px;">
              <th style="text-align:left;">Data/hora</th>
              <th style="text-align:left;">Tipo</th>
              <th style="text-align:left;">Descrição</th>
              <th style="text-align:right;">Valor</th>
            </tr>
          </thead>
          <tbody>${movRows}</tbody>
        </table>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;">
        <button type="button" class="pdv-btn pdv-btn-secondary" data-pdv-close-modal="1">Fechar</button>
        <button type="button" id="pdv-print-report-btn" class="pdv-btn pdv-btn-primary">Imprimir relatório</button>
      </div>
    `;

    // A12: lista os fechamentos anteriores (persistidos localmente) com
    // opcao de reimprimir cada um. O fechamento atual nao entra na lista.
    const previous = (pdvState.closings || []).filter((c) => c.id !== closedSession.id);
    const previousHtml = previous.length
      ? `<div style="margin-top:18px;border-top:1px solid #e2e8f0;padding-top:12px;">
          <div style="font-weight:700;font-size:12px;color:#64748b;margin-bottom:8px;">FECHAMENTOS ANTERIORES</div>
          ${previous
            .map(
              (c, idx) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">
              <div><strong>Caixa #${String(c.id || "").replace(/^CX-/, "")}</strong> • ${formatDateTime(c.closedAt)} • Contado: ${formatMoney(c.countedBalance)} • Diferença: ${formatMoney(c.difference)}</div>
              <button type="button" class="pdv-btn pdv-btn-secondary" data-pdv-closing-idx="${idx}" style="padding:6px 12px;font-size:12px;">Reimprimir</button>
            </div>`
            )
            .join("")}
        </div>`
      : "";

    pdvState.lastReceiptHtml = reportHtml;
    openModal("Resumo do fechamento", reportHtml + previousHtml);
    $pdv("#pdv-print-report-btn")?.addEventListener("click", () => printHtmlContent(reportHtml));
    $$pdv("[data-pdv-closing-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const closing = previous[Number(btn.dataset.pdvClosingIdx)];
        if (closing) openClosingReportModal(closing);
      });
    });
  }

  let currentQuickSaleCatalog = [];

  function renderQuickSaleDynamicSections(keepSearchFocus = false, keepDiscountFocus = false) {
    const backdrop = ensureModalRoot();
    const resultsBox = $pdv("#pdv-quick-results", backdrop);
    const cartBox = $pdv("#pdv-quick-cart-items", backdrop);
    const totalsBox = $pdv("#pdv-quick-totals", backdrop);
    const searchInput = $pdv("#pdv-modal-search", backdrop);
    const discountInput = $pdv("#pdv-modal-discount", backdrop);

    const query = (pdvState.searchQuery || "").trim().toLowerCase();
    currentQuickSaleCatalog = getProductsList().filter((p) => {
      if (!query) return true;
      const name = getProductName(p).toLowerCase();
      const code = getProductCode(p).toLowerCase();
      return name.includes(query) || code.includes(query);
    });

    if (resultsBox) {
      resultsBox.innerHTML = currentQuickSaleCatalog.length
        ? currentQuickSaleCatalog
            .slice(0, 30)
            .map((p, idx) => {
              const stock = getProductStock(p);
              const stockLabel = stock === null ? "" : ` • Estoque: ${stock}`;
              const codeLabel = getProductCode(p) ? `SKU: ${getProductCode(p)}` : "Sem código";
              return `
                <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div>
                    <div style="font-weight:600;font-size:14px;color:#0f172a;">${escHtml(getProductName(p))}</div>
                    <div style="font-size:12px;color:#64748b;">${escHtml(codeLabel)}${stockLabel}</div>
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    <div style="font-weight:700;font-size:14px;color:#0f172a;margin-bottom:4px;">${formatMoney(getProductPrice(p))}</div>
                    <button type="button" class="pdv-btn pdv-btn-primary pdv-add-item-btn" data-pdv-prod-index="${idx}" style="padding:6px 12px;font-size:12px;">Adicionar</button>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<div style="padding:20px;text-align:center;color:#64748b;border:1px dashed #cbd5e1;border-radius:10px;">Nenhum produto encontrado para "${escHtml(pdvState.searchQuery)}".</div>`;
    }

    if (cartBox) {
      cartBox.innerHTML = pdvState.cart.length
        ? pdvState.cart
            .map(
              (item, i) => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #e2e8f0;gap:8px;">
                  <div>
                    <div style="font-weight:600;font-size:13px;color:#0f172a;">${escHtml(item.name)}</div>
                    <div style="font-size:12px;color:#64748b;">${item.qty}x ${formatMoney(item.price)} = <strong>${formatMoney(item.qty * item.price)}</strong></div>
                  </div>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <button type="button" class="pdv-qty-btn" data-pdv-qty-delta="-1" data-pdv-cart-idx="${i}" style="width:26px;height:26px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-weight:700;">-</button>
                    <span style="min-width:22px;text-align:center;font-weight:700;">${item.qty}</span>
                    <button type="button" class="pdv-qty-btn" data-pdv-qty-delta="1" data-pdv-cart-idx="${i}" style="width:26px;height:26px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;cursor:pointer;font-weight:700;">+</button>
                  </div>
                </div>
              `
            )
            .join("")
        : `<div style="padding:16px;text-align:center;color:#64748b;font-size:13px;">Carrinho vazio. Clique em um produto para adicionar.</div>`;
    }

    if (totalsBox) {
      const totals = getCartTotals();
      const isCash = pdvState.paymentMethod === "DINHEIRO" || pdvState.paymentMethod === "Dinheiro";
      const received = Number(pdvState.receivedAmount) || 0;
      totalsBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
          <span>Subtotal</span><strong>${formatMoney(totals.subtotal)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
          <span>Desconto</span><strong>-${formatMoney(totals.discountValue)}</strong>
        </div>
        ${isCash ? `
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
          <span>Valor recebido</span><strong>${formatMoney(received)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
          <span>Troco</span><strong>${formatMoney(Math.max(0, received - totals.total))}</strong>
        </div>` : ""}
        <div style="display:flex;justify-content:space-between;font-size:16px;margin-bottom:10px;">
          <span>Total a pagar</span><strong>${formatMoney(totals.total)}</strong>
        </div>
      `;
    }

    // M17: o campo "Valor recebido" so aparece para dinheiro.
    const cashBox = $pdv("#pdv-modal-cash-box", backdrop);
    if (cashBox) {
      cashBox.style.display =
        pdvState.paymentMethod === "DINHEIRO" || pdvState.paymentMethod === "Dinheiro"
          ? ""
          : "none";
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
            <div id="pdv-quick-results" style="display:flex;flex-direction:column;gap:8px;max-height:310px;overflow:auto;"></div>
          </div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div style="font-weight:700;margin-bottom:8px;">Carrinho</div>
              <div id="pdv-quick-cart-items" style="max-height:170px;overflow:auto;margin-bottom:10px;"></div>
              <div style="margin-bottom:8px;">
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Cliente (opcional)</label>
                <input id="pdv-modal-customer" type="text" value="${escHtml(pdvState.customerLabel)}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;" />
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div>
                  <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Desconto</label>
                  <input id="pdv-modal-discount" type="text" inputmode="decimal" autocomplete="off" value="${pdvState.discountDraft}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;" />
                </div>
                <div>
                  <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Tipo desconto</label>
                  <select id="pdv-modal-discount-type" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;">
                    <option value="amount" ${pdvState.discountType === "amount" ? "selected" : ""}>Valor (R$)</option>
                    <option value="percent" ${pdvState.discountType === "percent" ? "selected" : ""}>Percentual (%)</option>
                  </select>
                </div>
              </div>
              <div style="margin-bottom:10px;">
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Forma de pagamento</label>
                <select id="pdv-modal-payment" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;">
                  ${pdvPaymentMethodOptions()}
                </select>
              </div>
              <div id="pdv-modal-cash-box" style="margin-bottom:10px;${pdvState.paymentMethod === "DINHEIRO" || pdvState.paymentMethod === "Dinheiro" ? "" : "display:none;"}">
                <label style="display:block;font-size:12px;color:#64748b;margin-bottom:4px;">Valor recebido (dinheiro)</label>
                <input id="pdv-modal-received" type="text" inputmode="decimal" autocomplete="off" value="${formatNumberInput(pdvState.receivedAmount || 0)}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:7px 8px;background:#fff;" />
                <div style="font-size:12px;color:#64748b;margin-top:4px;">O troco aparece no resumo abaixo e no comprovante.</div>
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
    const resultsBox = $pdv("#pdv-quick-results", backdrop);
    const cartBox = $pdv("#pdv-quick-cart-items", backdrop);
    const searchInput = $pdv("#pdv-modal-search", backdrop);
    const discountInput = $pdv("#pdv-modal-discount", backdrop);

    if (resultsBox && !resultsBox.dataset.boundAdd) {
      resultsBox.dataset.boundAdd = "1";
      resultsBox.addEventListener("click", (e) => {
        const addBtn = e.target.closest(".pdv-add-item-btn");
        if (!addBtn) return;
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(addBtn.dataset.pdvProdIndex);
        const chosen = currentQuickSaleCatalog[idx];
        if (!chosen) return;
        const qtyInput = $pdv("#pdv-modal-qty", backdrop);
        pdvState.quantity = Math.max(1, parseInt(qtyInput?.value, 10) || pdvState.quantity || 1);
        addProductToCart(chosen, pdvState.quantity);
        renderQuickSaleDynamicSections(false, false);
      });
    }

    if (cartBox && !cartBox.dataset.boundQty) {
      cartBox.dataset.boundQty = "1";
      cartBox.addEventListener("click", (e) => {
        const qtyBtn = e.target.closest(".pdv-qty-btn");
        if (!qtyBtn) return;
        e.preventDefault();
        e.stopPropagation();
        const cIdx = Number(qtyBtn.dataset.pdvCartIdx);
        const delta = Number(qtyBtn.dataset.pdvQtyDelta);
        updateCartItemQty(cIdx, delta);
        renderQuickSaleDynamicSections(false, false);
      });
    }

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
      savePersistedPdv();
    });

    discountInput?.addEventListener("focus", () => {
      pdvState.isEditingDiscount = true;
    });
    discountInput?.addEventListener("input", (e) => {
      pdvState.isEditingDiscount = true;
      pdvState.discountDraft = e.target.value;
      pdvState.discount = parseMoneyInput(e.target.value);
      savePersistedPdv();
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
      savePersistedPdv();
      renderQuickSaleDynamicSections(false, false);
    });
    $pdv("#pdv-modal-payment", backdrop)?.addEventListener("change", (e) => {
      pdvState.paymentMethod = e.target.value;
      savePersistedPdv();
      renderQuickSaleDynamicSections(false, false);
    });
    // M17: valor recebido em dinheiro — recalcula o troco no resumo.
    $pdv("#pdv-modal-received", backdrop)?.addEventListener("input", (e) => {
      pdvState.receivedAmount = parseMoneyInput(e.target.value);
      savePersistedPdv();
      renderQuickSaleDynamicSections(false, false);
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
        const code = String(os.id || "").toLowerCase();
        const client = String(os.cliente_nome || "").toLowerCase();
        return code.includes(term) || client.includes(term);
      });

      const body = list.length
        ? list
            .map(
              (os, idx) => `
                <div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <div>
                    <div style="font-weight:700;">OS #${os.id} — ${escHtml(os.cliente_nome || "Cliente")}</div>
                    <div style="font-size:12px;color:#64748b;">Veículo: ${escHtml(os.veiculo || "-")} • Pendente: ${formatMoney(os.saldo_pendente ?? 0)}</div>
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
              pdvState.customerLabel = chosen.cliente_nome || pdvState.customerLabel;
              // M18: a OS resgatada persiste junto com o carrinho.
              savePersistedPdv();
              closeModal();
              if (pdvState.isPdvActive) renderPdvScreen();
              notify(`OS #${chosen.id} colocada em atendimento.`, "success");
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

  function injectPdvStyles() {
    if ($pdv("#pdv-operational-styles")) return;
    const style = document.createElement("style");
    style.id = "pdv-operational-styles";
    style.textContent = `
      .pdv-shell { display:grid; grid-template-columns:260px 1fr; gap:20px; align-items:start; }
      @media (max-width: 960px) { .pdv-shell { grid-template-columns:1fr; } }
      .pdv-sidebar { background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:16px; display:flex; flex-direction:column; gap:14px; }
      .pdv-brand-row { display:flex; align-items:center; justify-content:space-between; gap:8px; }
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

  function renderPdvScreen(targetContainer = null) {
    if (!pdvState.isPdvActive) return;

    const container = targetContainer || ensurePdvContainer();
    if (!container) return;

    container.style.display = "block";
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
                <td>${escHtml(s.customer || "Consumidor Final")}</td>
                <td>${(s.items || []).reduce((acc, i) => acc + (i.qty || 1), 0)}</td>
                <td>${escHtml(s.status || "Concluída")}</td>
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
                <td><strong>#${os.id}</strong></td>
                <td>${escHtml(os.cliente_nome || "-")}</td>
                <td>${escHtml(os.veiculo || "-")}</td>
                <td>${escHtml(os.status || "Em aberto")}</td>
                <td><strong>${formatMoney(os.saldo_pendente ?? 0)}</strong></td>
                <td>${formatDateTime(os.openedAt)}</td>
              </tr>
            `
          )
          .join("")
      : `
        <tr>
          <td colspan="6">
            <div class="pdv-empty-box">
              <div style="font-size:24px;margin-bottom:6px;">📋</div>
              <div style="font-weight:700;color:#334155;">Nenhuma OS pendente</div>
              <div style="font-size:12px;margin-top:4px;">As OS com saldo aberto aparecerão aqui automaticamente.</div>
            </div>
          </td>
        </tr>
      `;

    container.innerHTML = `
      <div class="pdv-shell">
        <aside class="pdv-sidebar">
          <div class="pdv-brand-row">
            <strong style="font-size:16px;color:#0f172a;">BOAMEC PDV</strong>
          </div>

          <div class="pdv-side-card">
            <div class="pdv-side-label">OPERADOR</div>
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="width:36px;height:36px;border-radius:999px;background:#eef2ff;color:#4338ca;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">${escHtml(op.initials)}</div>
              <div>
                <div style="font-weight:700;font-size:13px;color:#0f172a;">${escHtml(op.name)}</div>
                <div style="font-size:12px;color:#64748b;">${escHtml(op.role)}</div>
              </div>
            </div>
          </div>

          <div class="pdv-side-card">
            <div class="pdv-side-label">CAIXA ATIVO</div>
            ${
              summary.isOpen
                ? `<div style="font-weight:700;font-size:16px;color:#0f172a;margin-bottom:4px;">${summary.cashCode}</div>
                   <div class="pdv-status-open">● Aberto desde ${formatDateTime(pdvState.cashSession.openedAt)}</div>`
                : `<div style="font-weight:700;font-size:16px;color:#0f172a;margin-bottom:4px;">—</div>
                   <div class="pdv-status-closed">● Caixa fechado</div>`
            }
          </div>

          <div class="pdv-side-card">
            <div class="pdv-side-label">SESSÃO ABERTA</div>
            <div id="pdv-session-elapsed" style="font-weight:700;font-size:16px;color:#0f172a;margin-bottom:4px;">${summary.isOpen ? formatElapsed(pdvState.cashSession.openedAt) : "--:--:--"}</div>
            <div style="font-size:12px;color:#64748b;">Tempo desde a abertura do caixa.</div>
          </div>

          <div class="pdv-side-card">
            <div class="pdv-side-label">DATA / HORA</div>
            <div id="pdv-live-clock" style="font-weight:700;font-size:15px;color:#0f172a;margin-bottom:4px;">${formatTimeOnly(now)}</div>
            <div id="pdv-live-date" style="font-size:12px;color:#64748b;">${formatShortDate(now)}</div>
          </div>

          <div class="pdv-order-box">
            <div class="pdv-side-label" style="color:#4338ca;">PEDIDO EM ATENDIMENTO</div>
            ${
              pdvState.activeOrder
                ? `<div style="font-weight:700;font-size:14px;color:#1e1b4b;">OS #${pdvState.activeOrder.id}</div>
                   <div style="font-size:12px;color:#4338ca;margin-top:4px;">${escHtml(pdvState.activeOrder.cliente_nome || "Cliente")}</div>`
                : `<div style="font-weight:700;font-size:14px;color:#1e1b4b;margin-bottom:4px;">Nenhum pedido resgatado</div>
                   <div style="font-size:12px;color:#4338ca;line-height:1.35;">Resgate uma OS por CPF ou abra uma venda rápida.</div>`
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
        </aside>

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

          <div class="pdv-kpis">
            <div class="pdv-kpi-card">
              <div style="color:#4f46e5;font-weight:700;">🧾</div>
              <div class="pdv-kpi-val">${summary.todayCount}</div>
              <div style="font-weight:600;font-size:13px;color:#334155;">Vendas no dia</div>
              <div class="pdv-kpi-sub">Operações finalizadas hoje no balcão.</div>
            </div>
            <div class="pdv-kpi-card">
              <div style="color:#059669;font-weight:700;">💵</div>
              <div class="pdv-kpi-val">${formatMoney(summary.todayRevenue)}</div>
              <div style="font-weight:600;font-size:13px;color:#334155;">Faturamento do dia</div>
              <div class="pdv-kpi-sub">Soma de todas as vendas concluídas hoje.</div>
            </div>
            <div class="pdv-kpi-card">
              <div style="color:#d97706;font-weight:700;">💼</div>
              <div class="pdv-kpi-val">${summary.cashCode}</div>
              <div style="font-weight:600;font-size:13px;color:#334155;">Caixa operacional</div>
              <div class="pdv-kpi-sub">Caixa em aberto para recebimentos.</div>
            </div>
            <div class="pdv-kpi-card">
              <div style="color:#e11d48;font-weight:700;">📊</div>
              <div class="pdv-kpi-val">${formatMoney(summary.avgTicket)}</div>
              <div style="font-weight:600;font-size:13px;color:#334155;">Ticket médio</div>
              <div class="pdv-kpi-sub">Valor médio por venda realizada hoje.</div>
            </div>
          </div>

          <div>
            <div class="pdv-section-title">OPERAÇÕES DE CAIXA</div>
            <div class="pdv-actions-grid">${cashActionCardsHtml}</div>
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

          <div class="pdv-table-card">
            <div style="font-weight:700;font-size:16px;color:#0f172a;">Últimas vendas</div>
            <div style="font-size:12px;color:#64748b;">Histórico das vendas diretas e recebimentos de balcão.</div>
            <div class="pdv-table-wrap">
              <table class="pdv-table">
                <thead>
                  <tr>
                    <th>Venda</th>
                    <th>Cliente</th>
                    <th>Itens</th>
                    <th>Status</th>
                    <th>Total</th>
                    <th>Data</th>
                  </tr>
                </thead>
                <tbody>${salesRowsHtml}</tbody>
              </table>
            </div>
            <div class="pdv-table-footer">
              <div>
                Por página
                <select id="pdv-sales-pagesize" style="margin-left:6px;padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;">
                  <option value="10" ${pdvState.salesPageSize === 10 ? "selected" : ""}>10</option>
                  <option value="25" ${pdvState.salesPageSize === 25 ? "selected" : ""}>25</option>
                </select>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span>Mostrando ${pdvState.salesHistory.length ? salesStart + 1 : 0}–${Math.min(salesStart + pdvState.salesPageSize, pdvState.salesHistory.length)} de ${pdvState.salesHistory.length}</span>
                <button type="button" id="pdv-sales-prev" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;">‹</button>
                <span style="padding:4px 9px;border-radius:6px;background:#4f46e5;color:#fff;font-weight:600;">${pdvState.salesPage}</span>
                <button type="button" id="pdv-sales-next" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;">›</button>
              </div>
            </div>
          </div>

          <div class="pdv-table-card">
            <div style="font-weight:700;font-size:16px;color:#0f172a;">Ordens de serviço em aberto</div>
            <div style="font-size:12px;color:#64748b;">Selecione uma OS com saldo pendente para finalizar o recebimento.</div>
            <div class="pdv-table-wrap">
              <table class="pdv-table">
                <thead>
                  <tr>
                    <th>OS</th>
                    <th>Cliente</th>
                    <th>Veículo</th>
                    <th>Status</th>
                    <th>Pendente</th>
                    <th>Atualizado</th>
                  </tr>
                </thead>
                <tbody>${ordersRowsHtml}</tbody>
              </table>
            </div>
            <div class="pdv-table-footer">
              <div>
                Por página
                <select id="pdv-orders-pagesize" style="margin-left:6px;padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;">
                  <option value="10" ${pdvState.ordersPageSize === 10 ? "selected" : ""}>10</option>
                  <option value="25" ${pdvState.ordersPageSize === 25 ? "selected" : ""}>25</option>
                </select>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span>Mostrando ${pdvState.openOrders.length ? ordersStart + 1 : 0}–${Math.min(ordersStart + pdvState.ordersPageSize, pdvState.openOrders.length)} de ${pdvState.openOrders.length}</span>
                <button type="button" id="pdv-orders-prev" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;">‹</button>
                <span style="padding:4px 9px;border-radius:6px;background:#4f46e5;color:#fff;font-weight:600;">${pdvState.ordersPage}</span>
                <button type="button" id="pdv-orders-next" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;">›</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    bindPdvEvents(container);
    startClockLoop();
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
          loadRemoteClosings();
          renderPdvScreen(container);
        },
        true
      );
    }

    $pdv("#pdv-card-open-cash", container)?.addEventListener("click", openOpenCashModal);
    $pdv("#pdv-card-close-cash", container)?.addEventListener("click", openCloseCashModal);
    $pdv("#pdv-card-supply", container)?.addEventListener("click", () => openMovementModal("supply"));
    $pdv("#pdv-card-withdraw", container)?.addEventListener("click", () => openMovementModal("withdrawal"));

    $pdv("#pdv-card-rescue-os", container)?.addEventListener("click", openRescueOrderModal);
    $pdv("#pdv-card-quick-sale", container)?.addEventListener("click", openQuickSaleModal);
    $pdv("#pdv-card-reprint", container)?.addEventListener("click", handleReprint);

    $pdv("#pdv-side-finish-btn", container)?.addEventListener("click", () => {
      if (pdvState.cart.length) {
        finalizeSale();
      } else {
        openQuickSaleModal();
      }
    });

    $pdv("#pdv-exit-btn", container)?.addEventListener("click", () => {
      if (pdvState.cashSession) {
        openCloseCashModal();
      } else {
        hidePdvScreen();
      }
    });

    $pdv("#pdv-sales-pagesize", container)?.addEventListener("change", (e) => {
      pdvState.salesPageSize = Number(e.target.value) || 10;
      pdvState.salesPage = 1;
      renderPdvScreen(container);
    });
    $pdv("#pdv-sales-prev", container)?.addEventListener("click", () => {
      if (pdvState.salesPage > 1) {
        pdvState.salesPage -= 1;
        renderPdvScreen(container);
      }
    });
    $pdv("#pdv-sales-next", container)?.addEventListener("click", () => {
      const maxP = Math.max(1, Math.ceil(pdvState.salesHistory.length / pdvState.salesPageSize));
      if (pdvState.salesPage < maxP) {
        pdvState.salesPage += 1;
        renderPdvScreen(container);
      }
    });

    $pdv("#pdv-orders-pagesize", container)?.addEventListener("change", (e) => {
      pdvState.ordersPageSize = Number(e.target.value) || 10;
      pdvState.ordersPage = 1;
      renderPdvScreen(container);
    });
    $pdv("#pdv-orders-prev", container)?.addEventListener("click", () => {
      if (pdvState.ordersPage > 1) {
        pdvState.ordersPage -= 1;
        renderPdvScreen(container);
      }
    });
    $pdv("#pdv-orders-next", container)?.addEventListener("click", () => {
      const maxP = Math.max(1, Math.ceil(pdvState.openOrders.length / pdvState.ordersPageSize));
      if (pdvState.ordersPage < maxP) {
        pdvState.ordersPage += 1;
        renderPdvScreen(container);
      }
    });
  }

  function startClockLoop() {
    if (pdvState.clockTimer) clearInterval(pdvState.clockTimer);
    pdvState.clockTimer = setInterval(() => {
      if (!pdvState.isPdvActive) return;
      const screen = $pdv("#screen-pdv");
      if (!screen || screen.style.display === "none") return;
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

    if (!pdvState.isPdvActive && !modalVisible) return;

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
      const navItem = e.target.closest("button, a, [role='button'], li");
      if (!navItem) return;

      const text = (navItem.textContent || "").trim().toLowerCase();
      const attrScreen = (navItem.getAttribute("data-screen") || "").trim().toLowerCase();
      const href = (navItem.getAttribute("href") || "").trim().toLowerCase();
      const id = (navItem.id || "").trim().toLowerCase();

      const isPdvClick =
        attrScreen === "pdv" ||
        href === "#pdv" ||
        href.endsWith("/pdv") ||
        id.includes("pdv") ||
        text === "pdv";

      const isSidebarOrTopNav =
        Boolean(navItem.closest("aside, nav, header, .sidebar, .menu")) ||
        [
          "início",
          "inicio",
          "agenda",
          "+ nova os",
          "nova os",
          "financeiro",
          "clientes",
          "mecânicos",
          "mecanicos",
          "produtos",
          "relatórios",
          "relatorios",
          "menu",
          "sair"
        ].includes(text);

      if (isPdvClick) {
        // A1: o PDV passa pela mesma verificacao de permissao do setScreen
        // ("os"). Sem isso, um usuario sem a permissao abria o PDV mesmo
        // com o acesso negado. O timeout fica guardado para ser cancelado
        // por hidePdvScreen() (corrida de 30 ms). Quando o clique e num
        // botao data-screen="pdv", o setScreen() do app.js ja abre o PDV —
        // aqui so agendamos para os demais caminhos (href/id/texto).
        if (typeof window.access === "function" && !window.access("os", "PDV")) return;
        if (attrScreen === "pdv") return;
        if (pdvState.pdvShowTimeout) clearTimeout(pdvState.pdvShowTimeout);
        pdvState.pdvShowTimeout = setTimeout(() => {
          pdvState.pdvShowTimeout = null;
          showPdvHomeScreen();
        }, 30);
        return;
      }

      if (isSidebarOrTopNav) {
        hidePdvScreen();
      }
    },
    true
  );

  window.renderPdvScreen = renderPdvScreen;
  window.getPdvClosings = () => pdvState.closings || [];
  window.showPdvHomeScreen = showPdvHomeScreen;
  window.hidePdvScreen = hidePdvScreen;
})();
