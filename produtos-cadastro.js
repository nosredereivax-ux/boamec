/* Cadastro de produtos: lista, formulário manual e revisão de itens lidos por IA. */
const cadastroProduto = { editandoId: "", revisao: null, arquivoManual: null, salvando: false };

/* Produtos (estoque): KPIs, alertas de estoque baixo, movimentacoes e
   balancos de estoque (contagem fisica). O estoque minimo ja existe no
   banco (produtos.estoque_minimo) mas nao era lido nem gravado: o
   mapeamento e o sync passam a inclui-lo (minQty). */
function produtoAtivo(p) { return (p.status || "ativo") === "ativo"; }
function minEstoque(p) { return Math.max(0, Number(p.minQty || 0)); }
function estoqueBaixo(p) { return Number(p.stockQty || 0) <= minEstoque(p); }
function valorInvestidoProdutos() {
  return state.products.reduce((total, p) => total + Number(p.stockQty || 0) * Number(p.cost || 0), 0);
}
function tipoMovimentoLabel(t) {
  return { entrada: "Entrada", saida: "Saída", ajuste: "Ajuste" }[t] || t;
}

function lowStockItemHtml(p) {
  const min = minEstoque(p);
  return `<div class="module-item" data-search="${escaparHtmlProduto(norm(`${p.code || ""} ${p.name || ""}`))}"><div><strong>${escaparHtmlProduto(p.code)} · ${escaparHtmlProduto(p.name)}</strong><span>Estoque ${Number(p.stockQty || 0)} · Mínimo ${min}${Number(p.stockQty || 0) === 0 ? " · Sem estoque" : ""}</span></div><button data-action="open-stock-movement" data-product="${escaparHtmlProduto(p.id)}" type="button">Movimentar</button></div>`;
}

function movimentoResumoHtml(m) {
  return `<div class="module-item" data-search="${escaparHtmlProduto(norm(`${m.productCode || ""} ${m.productName || ""} ${m.type || ""} ${m.reason || ""}`))}"><div><strong>${tipoMovimentoLabel(m.type)} · ${escaparHtmlProduto(m.productName || "")}</strong><span>${fmtDate(m.createdAt)} · Qtd ${Number(m.quantity || 0)} · Estoque após ${m.stockAfter == null ? "—" : Number(m.stockAfter)}${m.reason ? ` · ${escaparHtmlProduto(m.reason)}` : ""}${m.dbId ? "" : " · só neste aparelho"}</span></div></div>`;
}

function balancoResumoHtml(c) {
  const divergentes = (c.items || []).filter((i) => Number(i.divergence || 0) !== 0).length;
  return `<div class="module-item" data-search="${escaparHtmlProduto(norm(c.title || ""))}"><div><strong>${escaparHtmlProduto(c.title)} · ${c.status === "finalizada" ? "Finalizada" : "Aberta"}</strong><span>${fmtDate(c.createdAt)} · ${(c.items || []).length} produtos · ${divergentes} divergência(s)${c.ajustesAplicados ? " · Ajustes aplicados" : ""}</span></div><button data-action="open-stock-count" data-id="${escaparHtmlProduto(c.id)}" type="button">Abrir</button></div>`;
}

function openProductsModule() {
  const ativos = state.products.filter(produtoAtivo);
  const baixos = ativos.filter(estoqueBaixo);
  const movimentos = (state.stockMovements || []).slice(0, 10);
  const balancos = (state.stockCounts || []).slice(0, 10);
  showModal(
    "Módulo",
    "Produtos",
    `<div class="inventory-strip produto-kpi">
      <article><span>Produtos ativos</span><strong>${ativos.length}</strong></article>
      <article><span>Estoque baixo</span><strong>${baixos.length}</strong></article>
      <article><span>Valor investido</span><strong>${money(valorInvestidoProdutos())}</strong></article>
    </div>
    <label class="modal-search"><span data-icon="search"></span><input data-modal-search="products" placeholder="Buscar produto" /></label>
    <h3 class="produto-secao">Estoque baixo</h3>
    <div class="module-list">${baixos.length ? baixos.map(lowStockItemHtml).join("") : `<div class="empty-state">Nenhum produto em estoque baixo.</div>`}</div>
    <h3 class="produto-secao">Movimentações recentes</h3>
    <div class="module-list">${movimentos.length ? movimentos.map(movimentoResumoHtml).join("") : `<div class="empty-state">Nenhuma movimentação registrada.</div>`}</div>
    <h3 class="produto-secao">Balanços de estoque</h3>
    <div class="module-list">${balancos.length ? balancos.map(balancoResumoHtml).join("") : `<div class="empty-state">Nenhuma contagem criada.</div>`}</div>
    <h3 class="produto-secao">Todos os produtos</h3>
    <div class="module-list">${state.products.slice(0,100).map(produtoResumoHtml).join("")}</div>`,
    `<button class="danger" data-action="new-product" type="button">Novo produto</button><button data-action="new-stock-movement" type="button">Nova movimentação</button><button data-action="new-stock-count" type="button">Nova contagem</button><button data-action="generate-low-stock-order" type="button">Pedido do estoque baixo</button>`
  );
  carregarEstoqueRemotoProdutos();
}

// Carrega movimentacoes e balancos do Supabase e mescla com os locais
// (dedupe por id do servidor). So recarrega 1x a cada 60 s e so redesenha
// o modulo se ele ainda estiver aberto e sem busca digitada.
let estoqueRemotoUltimaCarga = 0;
async function carregarEstoqueRemotoProdutos() {
  const backend = window.BOAMEC_BACKEND;
  if (!backend?.enabled) return;
  if (Date.now() - estoqueRemotoUltimaCarga < 60000) return;
  estoqueRemotoUltimaCarga = Date.now();
  try {
    const [movs, bals] = await Promise.all([
      typeof backend.syncListStockMovements === "function" ? backend.syncListStockMovements(50) : [],
      typeof backend.syncListStockCounts === "function" ? backend.syncListStockCounts(20) : [],
    ]);
    let mudou = false;
    (movs || []).forEach((row) => {
      if ((state.stockMovements || []).some((m) => m.dbId === row.id || m.id === row.id)) return;
      const prod = state.products.find((p) => p.id === row.produto_id || (row.produto_codigo && p.code === row.produto_codigo));
      state.stockMovements = [{
        id: row.id, dbId: row.id,
        productId: row.produto_id, productCode: row.produto_codigo || "",
        productName: prod ? prod.name : (row.produto_codigo || "Produto"),
        type: row.tipo, quantity: Number(row.quantidade || 0),
        stockAfter: row.estoque_apos == null ? null : Number(row.estoque_apos),
        reason: row.motivo || row.observacao || "",
        createdAt: row.data_movimento || row.created_at,
      }, ...(state.stockMovements || [])];
      mudou = true;
    });
    (bals || []).forEach((row) => {
      if ((state.stockCounts || []).some((c) => c.dbId === row.id || c.id === row.id)) return;
      state.stockCounts = [{
        id: row.id, dbId: row.id, title: row.titulo, status: row.status,
        ajustesAplicados: Boolean(row.ajustes_aplicados),
        createdBy: row.criado_por || "", createdAt: row.created_at,
        finalizedAt: row.finalizado_em || null,
        items: (row.estoque_balanco_itens || []).map((it) => ({
          productId: it.produto_id, productCode: it.produto_codigo || "",
          productName: it.produto_nome || "",
          systemQty: Number(it.estoque_sistema || 0),
          countedQty: it.quantidade_contada == null ? null : Number(it.quantidade_contada),
          divergence: Number(it.divergencia || 0),
        })),
      }, ...(state.stockCounts || [])];
      mudou = true;
    });
    if (!mudou) return;
    state.stockMovements = (state.stockMovements || []).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 200);
    state.stockCounts = (state.stockCounts || []).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 50);
    saveState();
    const busca = document.querySelector("[data-modal-search='products']");
    if (document.getElementById("modal")?.classList.contains("show")
      && document.getElementById("modal-title")?.textContent === "Produtos"
      && !busca?.value) openProductsModule();
  } catch (err) {
    console.error("[BOAMEC] Falha ao carregar estoque remoto:", err);
  }
}

function openStockMovementForm(productId = "") {
  const produtos = state.products.filter(produtoAtivo);
  if (!produtos.length) { toast("Cadastre um produto antes de movimentar o estoque."); return; }
  const selecionado = produtos.find((p) => p.id === productId) || produtos[0];
  showModal(
    "Estoque",
    "Nova movimentação",
    `<label class="field"><span>Produto</span><select data-movimento-produto>${produtos.map((p) => `<option value="${escaparHtmlProduto(p.id)}" ${p.id === selecionado.id ? "selected" : ""}>${escaparHtmlProduto(p.code ? `${p.code} · ` : "")}${escaparHtmlProduto(p.name)} (estoque ${Number(p.stockQty || 0)})</option>`).join("")}</select></label>
    <label class="field"><span>Tipo</span><select data-movimento-tipo><option value="entrada">Entrada (soma)</option><option value="saida">Saída (subtrai)</option><option value="ajuste">Ajuste (define o novo estoque)</option></select></label>
    <label class="field"><span>Quantidade</span><input data-movimento-quantidade type="number" min="0" step="1" inputmode="numeric" placeholder="Ex: 10" /></label>
    <label class="field"><span>Motivo / observação</span><input data-movimento-motivo placeholder="Ex: Compra, venda avulsa, perda, contagem" /></label>
    <p class="produto-aviso">Entrada soma, saída subtrai e ajuste define o estoque final. A saída nunca deixa o estoque negativo.</p>`,
    `<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="save-stock-movement" type="button">Salvar movimentação</button>`
  );
}

async function saveStockMovement() {
  const produto = state.products.find((p) => p.id === (document.querySelector("[data-movimento-produto]")?.value || ""));
  if (!produto) { toast("Escolha um produto."); return; }
  const tipo = document.querySelector("[data-movimento-tipo]")?.value || "entrada";
  const qtd = Math.trunc(Number(document.querySelector("[data-movimento-quantidade]")?.value || ""));
  const motivo = document.querySelector("[data-movimento-motivo]")?.value.trim() || "";
  if (!(qtd > 0)) { toast("Informe uma quantidade maior que zero."); return; }
  const atual = Number(produto.stockQty || 0);
  const novo = tipo === "entrada" ? atual + qtd : tipo === "saida" ? atual - qtd : qtd;
  if (novo < 0) { toast(`Saída maior que o estoque (${atual}). Ajuste a quantidade.`); return; }
  produto.stockQty = novo;
  const movimento = {
    id: `m${Date.now()}`, dbId: "", productId: produto.id, productCode: produto.code || "",
    productName: produto.name, type: tipo, quantity: qtd, stockAfter: novo,
    reason: motivo, createdAt: new Date().toISOString(),
  };
  state.stockMovements = [movimento, ...(state.stockMovements || [])].slice(0, 200);
  saveState();
  // O novo estoque precisa ir para o cadastro de produtos, senao o
  // proximo load do Supabase sobrescreve com o valor antigo.
  if (window.BOAMEC_BACKEND?.enabled && typeof window.BOAMEC_BACKEND.syncSaveProducts === "function") {
    try { await window.BOAMEC_BACKEND.syncSaveProducts(state.products); }
    catch (err) { console.error("[BOAMEC] Erro ao sincronizar estoque apos movimentacao:", err); toast("Estoque atualizado apenas neste aparelho: não foi possível sincronizar o produto."); }
  }
  if (window.BOAMEC_BACKEND?.enabled && typeof window.BOAMEC_BACKEND.syncSaveStockMovement === "function") {
    const salvo = await window.BOAMEC_BACKEND.syncSaveStockMovement({ ...movimento, produto_id: produto.id, valor_unitario: produto.cost || 0 });
    if (salvo && salvo.id) { movimento.dbId = salvo.id; saveState(); }
    else toast("Movimentação salva apenas neste aparelho: não foi possível sincronizar.");
  }
  openProductsModule();
  toast("Movimentação salva");
}

function createStockCount() {
  const produtos = state.products.filter(produtoAtivo);
  if (!produtos.length) { toast("Cadastre um produto antes de contar o estoque."); return; }
  const numero = (state.stockCounts || []).length + 1;
  const contagem = {
    id: `c${Date.now()}`, dbId: "", title: `Contagem #${numero}`, status: "aberta",
    ajustesAplicados: false, createdBy: currentUser()?.name || "Operador",
    createdAt: new Date().toISOString(), finalizedAt: null,
    items: produtos.map((p) => ({
      productId: p.id, productCode: p.code || "", productName: p.name,
      systemQty: Number(p.stockQty || 0), countedQty: null, divergence: 0,
    })),
  };
  state.stockCounts = [contagem, ...(state.stockCounts || [])].slice(0, 50);
  saveState();
  openStockCountDetail(contagem.id);
}

function lerItensContagem(c) {
  document.querySelectorAll("[data-contagem-item]").forEach((input) => {
    const it = c.items[Number(input.dataset.contagemItem)];
    if (!it) return;
    const valor = input.value.trim() === "" ? null : Math.trunc(Number(input.value));
    it.countedQty = valor == null || !Number.isFinite(valor) || valor < 0 ? null : valor;
    it.divergence = it.countedQty == null ? 0 : it.countedQty - Number(it.systemQty || 0);
  });
}

async function sincronizarBalanco(c) {
  const backend = window.BOAMEC_BACKEND;
  if (!backend?.enabled || typeof backend.syncSaveStockCount !== "function") return false;
  const salvo = await backend.syncSaveStockCount(c);
  if (salvo && salvo.id) {
    if (!c.dbId) c.dbId = salvo.id;
    saveState();
    return true;
  }
  toast("Balanço salvo apenas neste aparelho: não foi possível sincronizar.");
  return false;
}

function openStockCountDetail(id) {
  const c = (state.stockCounts || []).find((x) => x.id === id);
  if (!c) { toast("Contagem não encontrada."); return; }
  const divergentes = c.items.filter((i) => Number(i.divergence || 0) !== 0);
  const linhas = c.items.map((it, idx) => `<tr><td>${escaparHtmlProduto(it.productName)}${it.productCode ? ` <small>(${escaparHtmlProduto(it.productCode)})</small>` : ""}</td><td class="produto-coluna-numero">${Number(it.systemQty || 0)}</td><td class="produto-coluna-numero"><input type="number" min="0" step="1" inputmode="numeric" data-contagem-item="${idx}" value="${it.countedQty == null ? "" : Number(it.countedQty)}" ${c.status === "finalizada" ? "disabled" : ""} /></td><td class="produto-coluna-numero">${it.countedQty == null ? "—" : Number(it.divergence || 0)}</td></tr>`).join("");
  showModal(
    "Estoque",
    c.title,
    `<p class="produto-aviso">Criada em ${fmtDate(c.createdAt)} por ${escaparHtmlProduto(c.createdBy || "")} · Status: ${c.status === "finalizada" ? "Finalizada" : "Aberta"}${c.ajustesAplicados ? " · Ajustes aplicados" : ""}</p>
    <p class="produto-aviso">Finalizar a contagem não muda o estoque. Para corrigir o estoque com as divergências, use “Aplicar ajustes”: cada divergência vira uma movimentação de ajuste, para ficar rastreável.</p>
    <div class="produto-tabela-wrap"><table class="produto-tabela"><thead><tr><th scope="col">Produto</th><th scope="col" class="produto-coluna-numero">Sistema</th><th scope="col" class="produto-coluna-numero">Contado</th><th scope="col" class="produto-coluna-numero">Divergência</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <p><strong>${divergentes.length} item(ns) com divergência.</strong></p>`,
    `${c.status === "aberta" ? `<button class="danger" data-action="save-stock-count" data-id="${escaparHtmlProduto(c.id)}" type="button">Salvar contagem</button><button data-action="finalize-stock-count" data-id="${escaparHtmlProduto(c.id)}" type="button">Finalizar</button>` : ""}${c.status === "finalizada" && divergentes.length && !c.ajustesAplicados ? `<button class="danger" data-action="apply-stock-count" data-id="${escaparHtmlProduto(c.id)}" type="button">Aplicar ajustes</button>` : ""}<button data-action="back-to-products" type="button">Voltar</button>`,
    "wide-modal"
  );
}

async function saveStockCountDetail(id) {
  const c = (state.stockCounts || []).find((x) => x.id === id);
  if (!c) return;
  lerItensContagem(c);
  saveState();
  await sincronizarBalanco(c);
  openStockCountDetail(id);
  toast("Contagem salva");
}

async function finalizeStockCount(id) {
  const c = (state.stockCounts || []).find((x) => x.id === id);
  if (!c) return;
  lerItensContagem(c);
  c.status = "finalizada";
  c.finalizedAt = new Date().toISOString();
  saveState();
  await sincronizarBalanco(c);
  openStockCountDetail(id);
  toast("Contagem finalizada. O estoque não foi alterado: use “Aplicar ajustes” para corrigir as divergências.");
}

async function applyStockCountAdjustments(id) {
  const c = (state.stockCounts || []).find((x) => x.id === id);
  if (!c || c.status !== "finalizada" || c.ajustesAplicados) return;
  const divergentes = c.items.filter((i) => i.countedQty != null && Number(i.divergence || 0) !== 0);
  if (!divergentes.length) { toast("Nenhuma divergência para ajustar."); return; }
  let aplicados = 0;
  for (const it of divergentes) {
    const produto = state.products.find((p) => p.id === it.productId);
    if (!produto) continue;
    produto.stockQty = Number(it.countedQty);
    const movimento = {
      id: `m${Date.now()}${aplicados}`, dbId: "", productId: produto.id, productCode: produto.code || "",
      productName: produto.name, type: "ajuste", quantity: Number(it.countedQty),
      stockAfter: Number(it.countedQty),
      reason: `Ajuste da ${c.title} (sistema ${Number(it.systemQty || 0)} → contado ${Number(it.countedQty)})`,
      createdAt: new Date().toISOString(),
    };
    state.stockMovements = [movimento, ...(state.stockMovements || [])].slice(0, 200);
    aplicados++;
    if (window.BOAMEC_BACKEND?.enabled && typeof window.BOAMEC_BACKEND.syncSaveStockMovement === "function") {
      const salvo = await window.BOAMEC_BACKEND.syncSaveStockMovement({ ...movimento, produto_id: produto.id, valor_unitario: produto.cost || 0 });
      if (salvo && salvo.id) movimento.dbId = salvo.id;
    }
  }
  c.ajustesAplicados = true;
  saveState();
  if (window.BOAMEC_BACKEND?.enabled && typeof window.BOAMEC_BACKEND.syncSaveProducts === "function") {
    try { await window.BOAMEC_BACKEND.syncSaveProducts(state.products); }
    catch (err) { console.error("[BOAMEC] Erro ao sincronizar estoque apos ajustes do balanco:", err); toast("Estoque atualizado apenas neste aparelho: não foi possível sincronizar os produtos."); }
  }
  await sincronizarBalanco(c);
  openStockCountDetail(id);
  toast(`${aplicados} ajuste(s) aplicado(s) ao estoque.`);
}

function openProductForm(id = "") {
  cadastroProduto.editandoId = id;
  cadastroProduto.revisao = null;
  renderCadastroProduto();
}

function renderCadastroProduto() {
  if (cadastroProduto.revisao) return renderRevisaoProdutos();

  const existente = state.products.find((p) => p.id === cadastroProduto.editandoId);
  const bloco = existente ? "" : blocoIaProdutoHtml();
  cadastroProduto.arquivoManual = null;
  showModal(
    "Produto",
    existente ? "Editar produto" : "Novo produto",
    `${bloco}${formularioProdutoHtml(existente || {})}`,
    `<button data-action="close-modal" type="button">Cancelar</button>`,
    "wide-modal"
  );
  ligarCadastroProduto();
}

function renderRevisaoProdutos() {
  const itens = cadastroProduto.revisao;
  showModal(
    "Revisão da fatura",
    "Revisar produtos lidos",
    `     <div class="produto-aviso" role="note"><strong>Revise antes de salvar.</strong> A IA leu a foto da fatura. Confira nomes, custos e preços; a foto de cada produto pode ser enviada em cada linha.</div>
     <div class="produto-margem-lote">
       <label class="field">
         <span>Margem única para todos (%)</span>
         <input inputmode="decimal" placeholder="Ex: 40" data-margem-lote />
       </label>
       <button type="button" data-margem-aplicar>Aplicar a todos</button>
     </div>
     <div class="produto-tabela-wrap">
       <table class="produto-tabela">
         <thead>
           <tr>
             <th scope="col">Foto</th>
             <th scope="col">Produto lido</th>
             <th scope="col">Código</th>
             <th scope="col" class="produto-coluna-numero">Qtd</th>
             <th scope="col" class="produto-coluna-numero">Custo (R$)</th>
             <th scope="col" class="produto-coluna-numero">Margem (%)</th>
             <th scope="col" class="produto-coluna-numero">Venda (R$)</th>
           </tr>
         </thead>
         <tbody>${itens.map(linhaRevisaoHtml).join("")}</tbody>
       </table>
     </div>`,
    `<button type="button" data-produto-voltar>Voltar</button><button class="danger" type="button" data-produto-confirmar>Confirmar e salvar (${itens.length})</button>`,
    "wide-modal"
  );
  ligarRevisaoProdutos();
}

function blocoIaProdutoHtml() {
  return `<section class="produto-ia" aria-labelledby="produto-ia-titulo">
    <div>
      <h3 id="produto-ia-titulo">Cadastrar via Foto (IA)</h3>
      <p>Envie a foto de uma fatura ou pedido. A IA lê os itens e monta uma tabela para você revisar antes de salvar.</p>
    </div>
    <div class="produto-ia-acoes">
      <label class="produto-arquivo">
        <span>Escolher foto</span>
        <span class="produto-arquivo-nome" data-produto-fatura-nome>Nenhuma foto selecionada</span>
        <input type="file" accept="image/*" data-produto-fatura />
      </label>
      <button class="danger" type="button" data-produto-ler disabled>Ler com IA</button>
    </div>
  </section>
  <div class="produto-separador"><span>ou preencha manualmente</span></div>`;
}

function formularioProdutoHtml(produto) {
  const previa = produto.imageUrl
    ? `<img data-produto-preview src="${escaparHtmlProduto(produto.imageUrl)}" alt="Foto atual do produto" />`
    : `<img data-produto-preview alt="" hidden />`;

  return `<form class="produto-form" data-produto-form>
    <label class="produto-dropzone${produto.imageUrl ? " tem-foto" : ""}" data-produto-dropzone>
      <input type="file" accept="image/*" data-produto-imagem aria-label="Foto do produto" />
      <span class="produto-dropzone-vazio">Adicionar foto<small>Clique ou arraste a imagem</small></span>
      ${previa}
    </label>
    <div class="produto-campos">
      <label class="field">
        <span>Nome do Produto</span>
        <input name="nome" required value="${escaparHtmlProduto(produto.name)}" placeholder="Ex: Filtro de Óleo Fram PH5949" />
      </label>
      <div class="produto-campos-linha">
        <label class="field">
          <span>Código / SKU (opcional)</span>
          <input name="codigo" value="${escaparHtmlProduto(produto.code)}" placeholder="Ex: PH5949 ou código do fabricante" />
        </label>
        <label class="field">
          <span>Estoque</span>
          <input name="estoque" type="number" min="0" step="1" inputmode="numeric" value="${Number(produto.stockQty) || 0}" />
        </label>
        <label class="field">
          <span>Estoque mínimo</span>
          <input name="minimo" type="number" min="0" step="1" inputmode="numeric" value="${Number(produto.minQty) || 0}" placeholder="0" />
        </label>
      </div>
      <div class="produto-campos-linha produto-campos-linha--tres">
        <label class="field">
          <span>Custo (R$)</span>
          <input name="custo" inputmode="decimal" value="${valorEditavelProduto(produto.cost)}" placeholder="0,00" />
        </label>
        <label class="field">
          <span>Margem (%)</span>
          <input name="margem" inputmode="decimal" value="${margemDeCustoVenda(produto.cost, produto.price)}" placeholder="Ex: 40" />
        </label>
        <label class="field">
          <span>Venda (R$)</span>
          <input name="venda" inputmode="decimal" value="${valorEditavelProduto(produto.price)}" placeholder="0,00" />
        </label>
      </div>
    </div>
    <div class="produto-form-acoes">
      <button class="danger" type="submit">Salvar produto</button>
    </div>
  </form>`;
}

function produtoResumoHtml(produto) {
  const miniatura = produto.imageUrl
    ? `<img class="produto-miniatura" src="${escaparHtmlProduto(produto.imageUrl)}" alt="" loading="lazy" />`
    : `<span class="produto-miniatura produto-miniatura--vazia" aria-hidden="true"></span>`;

  return `<div class="module-item" data-search="${escaparHtmlProduto(`${produto.code || ""} ${produto.name || ""}`.toLowerCase())}">${miniatura}<div><strong>${escaparHtmlProduto(produto.code)} · ${escaparHtmlProduto(produto.name)}</strong><span>Estoque ${produto.stockQty}${Number(produto.minQty || 0) > 0 ? ` · Mín ${produto.minQty}` : ""} ${escaparHtmlProduto(produto.unit)} · Venda ${money(produto.price)}</span></div><div class="module-actions-inline"><button data-action="edit-product" data-id="${produto.id}" type="button">Abrir</button><button class="danger" data-action="delete-product" data-id="${produto.id || produto.code}" type="button">Excluir</button></div></div>`;
}

function linhaRevisaoHtml(item, indice) {
  const miniatura = item.arquivo
    ? `<img class="produto-miniatura" src="${URL.createObjectURL(item.arquivo)}" alt="" />`
    : `<span class="produto-miniatura produto-miniatura--vazia" aria-hidden="true"></span>`;
  const alerta = codigoJaCadastrado(item.codigo, "")
    ? `<small class="produto-alerta">Código já cadastrado: o produto existente será atualizado.</small>`
    : "";
  const busca = item.buscaFoto
    ? `<small class="produto-busca">Buscar foto: ${escaparHtmlProduto(item.buscaFoto)}</small>`
    : "";
  const numero = indice + 1;

  return `<tr>
    <td>
      <label class="produto-foto-linha">
        ${miniatura}
        <span>${item.arquivo ? "Trocar" : "Adicionar"}</span>
        <input type="file" accept="image/*" data-revisao-foto="${indice}" aria-label="Foto do produto ${numero}" />
      </label>
      ${busca}
    </td>
    <td class="produto-coluna-nome"><input title="${escaparHtmlProduto(item.nome)}" aria-label="Nome do produto ${numero}" data-revisao-campo="nome" data-indice="${indice}" value="${escaparHtmlProduto(item.nome)}" /></td>
    <td><input aria-label="Código do produto ${numero}" data-revisao-campo="codigo" data-indice="${indice}" value="${escaparHtmlProduto(item.codigo)}" />${alerta}</td>
    <td><input type="number" min="0" step="1" aria-label="Quantidade do produto ${numero}" data-revisao-campo="quantidade" data-indice="${indice}" value="${escaparHtmlProduto(item.quantidade)}" /></td>
    <td class="produto-coluna-numero"><input inputmode="decimal" aria-label="Custo do produto ${numero}" data-revisao-campo="custo" data-indice="${indice}" value="${escaparHtmlProduto(item.custo)}" /></td>
    <td class="produto-coluna-numero"><input inputmode="decimal" aria-label="Margem do produto ${numero}" data-revisao-campo="margem" data-indice="${indice}" value="${escaparHtmlProduto(item.margem)}" /></td>
    <td class="produto-coluna-numero"><input inputmode="decimal" aria-label="Venda do produto ${numero}" data-revisao-campo="venda" data-indice="${indice}" value="${escaparHtmlProduto(item.venda)}" /></td>
  </tr>`;
}

function ligarCadastroProduto() {
  const corpo = document.getElementById("modal-body");
  corpo.querySelector("[data-produto-fatura]")?.addEventListener("change", atualizarArquivoFatura);
  corpo.querySelector("[data-produto-ler]")?.addEventListener("click", (evento) => lerFaturaComIa(evento.currentTarget));
  corpo.querySelector("[data-produto-imagem]")?.addEventListener("change", (evento) => mostrarFotoManual(evento.target));
  corpo.querySelector("[data-produto-form]")?.addEventListener("submit", salvarFormularioManual);
  ligarCalculoMargemFormulario(corpo.querySelector("[data-produto-form]"));
  ligarSoltarFoto(corpo.querySelector("[data-produto-dropzone]"));
}

function ligarRevisaoProdutos() {
  const corpo = document.getElementById("modal-body");
  corpo.querySelectorAll("[data-revisao-campo]").forEach((campo) => {
    campo.addEventListener("input", () => {
      const indice = Number(campo.dataset.indice);
      const chave = campo.dataset.revisaoCampo;
      cadastroProduto.revisao[indice][chave] = campo.value;
      if (chave === "nome") campo.title = campo.value;
      Object.entries(precoCalculado(cadastroProduto.revisao[indice], chave) ?? {}).forEach(([chaveCalculada, valor]) => {
        atualizarCampoRevisao(indice, chaveCalculada, valor);
      });
    });
  });
  corpo.querySelector("[data-margem-aplicar]").addEventListener("click", aplicarMargemATodos);
  corpo.querySelectorAll("[data-revisao-foto]").forEach((entrada) => {
    entrada.addEventListener("change", () => {
      cadastroProduto.revisao[Number(entrada.dataset.revisaoFoto)].arquivo = entrada.files[0] || null;
      renderRevisaoProdutos();
    });
  });

  const acoes = document.getElementById("modal-actions");
  acoes.querySelector("[data-produto-voltar]").addEventListener("click", () => {
    cadastroProduto.revisao = null;
    renderCadastroProduto();
  });
  const confirmar = acoes.querySelector("[data-produto-confirmar]");
  confirmar.addEventListener("click", () => salvarRevisaoProdutos(confirmar));
}

function ligarSoltarFoto(zona) {
  if (!zona) return;
  zona.addEventListener("dragover", (evento) => evento.preventDefault());
  zona.addEventListener("drop", (evento) => {
    evento.preventDefault();
    const arquivo = evento.dataTransfer.files[0];
    if (!arquivo?.type.startsWith("image/")) return;
    const entrada = zona.querySelector("input[type=file]");
    entrada.files = evento.dataTransfer.files;
    entrada.dispatchEvent(new Event("change"));
  });
}

function atualizarArquivoFatura(evento) {
  const arquivo = evento.target.files[0];
  document.querySelector("[data-produto-fatura-nome]").textContent = arquivo ? arquivo.name : "Nenhuma foto selecionada";
  document.querySelector("[data-produto-ler]").disabled = !arquivo;
}

function mostrarFotoManual(entrada) {
  const arquivo = entrada.files[0] || null;
  cadastroProduto.arquivoManual = arquivo;
  const zona = entrada.closest("[data-produto-dropzone]");
  const previa = zona.querySelector("[data-produto-preview]");
  previa.src = arquivo ? URL.createObjectURL(arquivo) : "";
  previa.hidden = !arquivo;
  zona.classList.toggle("tem-foto", Boolean(arquivo));
}

async function lerFaturaComIa(botao) {
  const arquivo = document.querySelector("[data-produto-fatura]")?.files[0];
  if (!arquivo) return;
  if (!window.BOAMEC_BACKEND?.enabled) {
    toast("A leitura por IA precisa do login conectado ao Supabase.");
    return;
  }

  botao.disabled = true;
  botao.textContent = "Lendo foto...";
  try {
    const canvas = await imagemComFundoBranco(arquivo, 1600);
    const resposta = await fetch("/api/produtos/ler-documento", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${await tokenSessaoProduto()}`,
      },
      body: JSON.stringify({ imagem: canvas.toDataURL("image/jpeg", 0.85) }),
    });
    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) throw new Error(dados.error || "Não foi possível ler a foto.");
    if (!dados.itens?.length) throw new Error("Nenhum produto encontrado. Tente uma foto mais nítida.");

    cadastroProduto.revisao = dados.itens.map(itemRevisaoDaIa);
    renderRevisaoProdutos();
  } catch (erro) {
    toast(erro.message || "Falha ao ler a foto.");
    botao.disabled = false;
    botao.textContent = "Ler com IA";
  }
}

async function tokenSessaoProduto() {
  const { data, error } = await window.BOAMEC_BACKEND.client.auth.getSession();
  if (error || !data.session) throw new Error("Sessão expirada. Entre novamente.");
  return data.session.access_token;
}

function itemRevisaoDaIa(item) {
  const custo = valorEditavelProduto(item.custo ?? "");
  const venda = valorEditavelProduto(item.venda_sugerida ?? "");
  return {
    nome: item.nome || "",
    codigo: item.codigo || "",
    quantidade: Number(item.quantidade) || 0,
    custo,
    margem: margemDeCustoVenda(custo, venda),
    venda,
    buscaFoto: item.busca_foto || "",
    arquivo: null,
    imagemUrl: "",
  };
}

function salvarFormularioManual(evento) {
  evento.preventDefault();
  const formulario = evento.currentTarget;
  const dados = Object.fromEntries(new FormData(formulario));
  if (!String(dados.nome ?? "").trim()) {
    toast("Informe o nome do produto.");
    return;
  }

  const existente = state.products.find((p) => p.id === cadastroProduto.editandoId);
  salvarProdutosCadastro(
    [{
      id: existente?.id || "",
      nome: dados.nome,
      codigo: dados.codigo,
      quantidade: dados.estoque,
      minimo: dados.minimo,
      custo: dados.custo,
      venda: dados.venda,
      arquivo: cadastroProduto.arquivoManual,
      imagemUrl: existente?.imageUrl || "",
    }],
    formulario.querySelector("[type=submit]")
  );
}

function salvarRevisaoProdutos(botao) {
  const itens = cadastroProduto.revisao;
  if (itens.some((item) => !String(item.nome ?? "").trim())) {
    toast("Preencha o nome de todos os produtos.");
    return;
  }
  salvarProdutosCadastro(itens, botao);
}

async function salvarProdutosCadastro(itens, botao) {
  if (cadastroProduto.salvando) return;
  cadastroProduto.salvando = true;
  definirBotaoOcupado(botao, true);

  try {
    // M27: codigos duplicados no lote somam as quantidades em vez de
    // perder linhas (o ultimo item com o mesmo codigo sobrescrevia os
    // anteriores no merge). Itens sem codigo nao se agregam.
    const agregados = [];
    const porCodigo = new Map();
    for (const item of itens) {
      const codigo = String(item.codigo ?? "").trim();
      if (!codigo) { agregados.push(item); continue; }
      const chave = codigo.toLowerCase();
      const existente = porCodigo.get(chave);
      if (existente) existente.quantidade = Number(existente.quantidade || 0) + Number(item.quantidade || 0);
      else { const copia = { ...item, codigo }; porCodigo.set(chave, copia); agregados.push(copia); }
    }
    const produtos = [];
    for (const item of agregados) {
      let codigo = String(item.codigo ?? "").trim();
      const porId = item.id ? state.products.find((p) => p.id === item.id) : null;
      const anterior = porId || state.products.find((p) => (item.id && p.id === item.id) || (codigo && p.code === codigo));
      // M27: trocar o codigo para um codigo de outro produto nao pode
      // sobrescreve-lo — mantem o codigo atual do produto e avisa, antes
      // do sync (o upsert por codigo no servidor faria o mesmo estrago).
      if (porId && codigo && porId.code !== codigo && state.products.some((p) => p.id !== item.id && p.code === codigo)) {
        const dono = state.products.find((p) => p.code === codigo && p.id !== item.id);
        toast(`Codigo ${codigo} ja pertence a ${dono?.name || "outro produto"}; o codigo de ${porId.name} nao foi alterado.`);
        codigo = porId.code;
      }
      const imagemUrl = item.arquivo ? await enviarFotoProduto(item.arquivo) : item.imagemUrl || anterior?.imageUrl || "";
      produtos.push(linhaProdutoParaSalvar({ ...item, codigo }, imagemUrl));
    }

    const salvos = window.BOAMEC_BACKEND?.enabled
      ? await window.BOAMEC_BACKEND.syncSaveProducts(produtos)
      : produtos.map((p, indice) => ({ ...p, id: p.id || `p${Date.now()}${indice}` }));

    salvos.forEach(mesclarProdutoNoEstado);
    saveState();
    cadastroProduto.revisao = null;
    openProductsModule();
    toast(salvos.length === 1 ? "Produto salvo" : `${salvos.length} produtos salvos`);
  } catch (erro) {
    console.error("[BOAMEC] Erro ao salvar produtos:", erro);
    toast(erro.message || "Não foi possível salvar os produtos.");
    definirBotaoOcupado(botao, false);
  } finally {
    cadastroProduto.salvando = false;
  }
}

function linhaProdutoParaSalvar(item, imagemUrl) {
  return {
    id: item.id || "",
    code: String(item.codigo ?? "").trim() || gerarCodigoProduto(),
    name: String(item.nome).trim(),
    description: "",
    stockQty: Math.trunc(valorMonetarioProduto(item.quantidade)),
    minQty: Math.max(0, Math.trunc(valorMonetarioProduto(item.minimo ?? item.minQty ?? 0))),
    cost: valorMonetarioProduto(item.custo),
    price: valorMonetarioProduto(item.venda),
    unit: "UN",
    status: "ativo",
    imageUrl: imagemUrl || "",
  };
}

async function enviarFotoProduto(arquivo) {
  const canvas = await imagemComFundoBranco(arquivo, 900);
  if (!window.BOAMEC_BACKEND?.enabled) return canvas.toDataURL("image/jpeg", 0.85);

  const blob = await new Promise((resolve, reject) =>
    canvas.toBlob(
      (resultado) => (resultado ? resolve(resultado) : reject(new Error("Não foi possível preparar a foto."))),
      "image/jpeg",
      0.9
    )
  );
  return window.BOAMEC_BACKEND.uploadProductImage(blob);
}

async function imagemComFundoBranco(arquivo, ladoMaximo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const imagem = new Image();
    imagem.src = url;
    await imagem.decode();

    const escala = Math.min(1, ladoMaximo / Math.max(imagem.naturalWidth, imagem.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(imagem.naturalWidth * escala);
    canvas.height = Math.round(imagem.naturalHeight * escala);

    const contexto = canvas.getContext("2d");
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// M27: o merge prioriza o id; trocar o codigo de um produto nao pode
// sobrescrever outro produto que ja usa aquele codigo — nesse caso o
// codigo antigo e mantido e o usuario e avisado. Ao mesclar por codigo,
// o id do registro existente e preservado quando o novo nao tem id.
function mesclarProdutoNoEstado(produto) {
  if (produto.id) {
    const porId = state.products.findIndex((p) => p.id === produto.id);
    if (porId >= 0) {
      const conflito = state.products.findIndex((p, i) => i !== porId && p.code === produto.code);
      if (conflito >= 0) {
        toast(`Codigo ${produto.code} ja pertence a outro produto; o codigo nao foi alterado.`);
        produto = { ...produto, code: state.products[porId].code };
      }
      state.products[porId] = produto;
      return;
    }
  }
  if (produto.code) {
    const porCodigo = state.products.findIndex((p) => p.code === produto.code);
    if (porCodigo >= 0) {
      if (!produto.id) produto = { ...produto, id: state.products[porCodigo].id };
      state.products[porCodigo] = produto;
      return;
    }
  }
  state.products.push(produto);
}

function codigoJaCadastrado(codigo, idIgnorado) {
  const alvo = String(codigo ?? "").trim();
  return Boolean(alvo) && state.products.some((p) => p.code === alvo && p.id !== idIgnorado);
}

function definirBotaoOcupado(botao, ocupado) {
  if (!botao) return;
  botao.disabled = ocupado;
  if (ocupado) {
    botao.dataset.textoOriginal = botao.textContent;
    botao.textContent = "Salvando...";
  } else {
    botao.textContent = botao.dataset.textoOriginal || botao.textContent;
  }
}

function gerarCodigoProduto() {
  const sufixo = Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, "0");
  return `SKU-${Date.now().toString(36).toUpperCase()}${sufixo}`;
}

function valorMonetarioProduto(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto) return 0;
  const normalizado = texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto;
  const numero = Number(normalizado);
  return Number.isFinite(numero) && numero > 0 ? Math.round(numero * 100) / 100 : 0;
}

function valorEditavelProduto(valor) {
  if (valor === "" || valor === null || valor === undefined) return "";
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero.toFixed(2).replace(".", ",") : String(valor);
}

function numeroDecimalProduto(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto) return Number.NaN;
  const normalizado = texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto;
  return Number(normalizado);
}

function margemDeCustoVenda(custo, venda) {
  const custoNumero = numeroDecimalProduto(custo);
  const vendaNumero = numeroDecimalProduto(venda);
  if (!(custoNumero > 0) || !Number.isFinite(vendaNumero)) return "";
  return valorEditavelProduto(((vendaNumero - custoNumero) / custoNumero) * 100);
}

function vendaDeCustoMargem(custo, margem) {
  const custoNumero = numeroDecimalProduto(custo);
  const margemNumero = numeroDecimalProduto(margem);
  if (!(custoNumero > 0) || !Number.isFinite(margemNumero)) return null;
  return valorEditavelProduto(custoNumero * (1 + margemNumero / 100));
}

// Venda = Custo * (1 + Margem / 100). Editar Custo ou Margem recalcula a Venda; editar a Venda recalcula a Margem.
function precoCalculado(precos, origem) {
  if (!["custo", "margem", "venda"].includes(origem)) return null;
  if (origem === "venda") {
    const margem = margemDeCustoVenda(precos.custo, precos.venda);
    return margem === "" ? null : { margem };
  }
  const venda = vendaDeCustoMargem(precos.custo, precos.margem);
  return venda === null ? null : { venda };
}

function ligarCalculoMargemFormulario(formulario) {
  if (!formulario) return;
  const campos = {
    custo: formulario.querySelector("[name=custo]"),
    margem: formulario.querySelector("[name=margem]"),
    venda: formulario.querySelector("[name=venda]"),
  };
  Object.entries(campos).forEach(([origem, campo]) => {
    campo.addEventListener("input", () => {
      const precos = { custo: campos.custo.value, margem: campos.margem.value, venda: campos.venda.value };
      Object.entries(precoCalculado(precos, origem) ?? {}).forEach(([chave, valor]) => {
        campos[chave].value = valor;
      });
    });
  });
}

function atualizarCampoRevisao(indice, chave, valor) {
  cadastroProduto.revisao[indice][chave] = valor;
  const campo = document.querySelector(`[data-revisao-campo="${chave}"][data-indice="${indice}"]`);
  if (campo) campo.value = valor;
}

function aplicarMargemATodos() {
  const campoLote = document.querySelector("[data-margem-lote]");
  const margemNumero = numeroDecimalProduto(campoLote.value);
  if (!Number.isFinite(margemNumero)) {
    toast("Informe uma margem válida.");
    return;
  }
  const margem = valorEditavelProduto(margemNumero);
  campoLote.value = margem;
  cadastroProduto.revisao.forEach((item, indice) => {
    atualizarCampoRevisao(indice, "margem", margem);
    const venda = vendaDeCustoMargem(item.custo, margem);
    if (venda !== null) atualizarCampoRevisao(indice, "venda", venda);
  });
}

function escaparHtmlProduto(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[caractere]);
}

/* Pedidos de compra: itens avulsos (escolhidos a mao) ou gerados a partir
   do estoque baixo/zerado. Receber um pedido da entrada no estoque com
   uma movimentacao rastreavel por item (motivo "Pedido PC-0001").
   Sem cadastro de fornecedores: o fornecedor e um campo de texto livre
   no pedido. */
let poDraftItems = [], poPendingProduct = null, poRemoteLastLoad = 0;
function purchaseOrderTotal(items){return (items||[]).reduce((s,x)=>s+Number(x.quantity||0)*Number(x.unitCost||0),0)}
function openPurchaseOrdersModule(){
  const list=(state.purchaseOrders||[]);
  showModal("Módulo","Pedidos de compra",
   `<div class="inventory-strip produto-kpi">
      <article><span>Abertos</span><strong>${list.filter(p=>p.status==="aberto").length}</strong></article>
      <article><span>Recebidos</span><strong>${list.filter(p=>p.status==="recebido").length}</strong></article>
      <article><span>Em aberto (R$)</span><strong>${money(list.filter(p=>p.status==="aberto").reduce((s,p)=>s+purchaseOrderTotal(p.items),0))}</strong></article>
    </div>
    <div class="module-list">${list.length?list.map(purchaseOrderRowHtml).join(""):'<div class="empty-state">Nenhum pedido de compra ainda. Crie um pedido avulso ou gere um a partir do estoque baixo.</div>'}</div>`,
   `<button class="danger" data-action="new-purchase-order" type="button">Novo pedido</button><button data-action="generate-low-stock-order" type="button">Pedido do estoque baixo</button>`,"wide-modal");
  carregarPedidosRemoto();
}
function purchaseOrderRowHtml(p){
  const statusLabel=p.status==="recebido"?"Recebido":p.status==="cancelado"?"Cancelado":"Aberto";
  return `<div class="module-item"><div><strong>${escaparHtmlProduto(p.code||"Pedido")} · ${escaparHtmlProduto(p.supplier||"Sem fornecedor")}</strong><span>${p.createdAt?fmtDate(p.createdAt):""} · ${(p.items||[]).length} itens · ${money(purchaseOrderTotal(p.items))} · ${statusLabel}</span></div><div class="module-actions-inline"><button data-action="open-purchase-order" data-id="${p.id}" type="button">Abrir</button>${p.status==="aberto"?`<button data-action="receive-purchase-order" data-id="${p.id}" type="button">Receber</button><button data-action="cancel-purchase-order" data-id="${p.id}" type="button">Cancelar</button>`:""}</div></div>`;
}
function openPurchaseOrderForm(prefill){
  poDraftItems=(prefill?.items||[]).map(x=>({...x}));
  poPendingProduct=null;
  showModal("Compras","Novo pedido de compra",
   `<label class="field"><span>Fornecedor</span><input id="po-supplier" placeholder="Ex: Distribuidora de peças" /></label>
    <label class="field"><span>Observações (opcional)</span><input id="po-notes" placeholder="Ex: Entrega em até 5 dias" /></label>
    <h3 class="produto-secao">Adicionar item</h3>
    <div class="os-sheet-suggest">
      <div class="form-grid">
        <label class="field"><span>Produto (busque por código ou nome)</span><input id="po-item-name" placeholder="Ex: Óleo 5W30" autocomplete="off" /></label>
        <label class="field"><span>Qtd.</span><input id="po-item-qty" type="number" min="1" step="1" value="1" /></label>
        <label class="field"><span>Custo unit. (R$)</span><input id="po-item-cost" type="number" min="0" step="0.01" placeholder="0,00" /></label>
      </div>
      <div class="os-sheet-suggest-list" id="po-item-suggestions"></div>
    </div>
    <button class="danger" data-action="po-insert-item" type="button">Inserir item</button>
    <h3 class="produto-secao">Itens do pedido</h3>
    <div class="module-list" id="po-items-list"></div>
    <div class="os-sheet-totals"><span>Total do pedido</span><strong id="po-total">R$ 0,00</strong></div>`,
   `<button data-action="close-modal" type="button">Cancelar</button><button class="danger" data-action="save-purchase-order" type="button">Salvar pedido</button>`,"wide-modal");
  renderPoItems();
}
function renderPoItems(){
  const list=$("po-items-list");if(!list)return;
  list.innerHTML=poDraftItems.length?poDraftItems.map((x,i)=>`<div class="os-sheet-row os-sheet-done"><span>${escaparHtmlProduto(x.productName)}${x.productCode?` · ${escaparHtmlProduto(x.productCode)}`:""}</span><span>${Number(x.quantity||0)} x ${money(Number(x.unitCost||0))}</span><strong>${money(Number(x.quantity||0)*Number(x.unitCost||0))}</strong><button data-action="po-remove-item" data-index="${i}" type="button">Remover</button></div>`).join(""):'<div class="empty-state">Nenhum item inserido ainda.</div>';
  const t=$("po-total");if(t)t.textContent=money(purchaseOrderTotal(poDraftItems));
}
function renderPoProductSuggestions(){
  const list=$("po-item-suggestions");if(!list)return;
  const q=norm($("po-item-name")?.value||"");
  const matches=state.products.filter(p=>!q||norm(p.name).includes(q)||(p.code&&norm(p.code).includes(q))).slice(0,8);
  list.innerHTML=matches.map(p=>`<button type="button" data-action="po-pick-product" data-product="${p.id}"><strong>${p.code?escaparHtmlProduto(p.code)+" · ":""}${escaparHtmlProduto(p.name)}</strong><span>${money(p.cost||0)} · Estoque ${Number(p.stockQty||0)}</span></button>`).join("");
  list.classList.toggle("show",matches.length>0);
}
function insertPoItem(){
  const nameEl=$("po-item-name"),qtyEl=$("po-item-qty"),costEl=$("po-item-cost");
  if(!nameEl||!qtyEl||!costEl)return;
  const name=nameEl.value.trim();
  if(!name){toast("Informe o produto");nameEl.focus();return}
  const qty=Math.trunc(Number(qtyEl.value||""));
  if(!(qty>0)){toast("Informe uma quantidade maior que zero");qtyEl.focus();return}
  const prod=poPendingProduct||state.products.find(p=>norm(p.name)===norm(name)||(p.code&&norm(p.code)===norm(name)));
  const rawCost=(costEl.value||"").trim();
  let cost=rawCost===""?NaN:Number(rawCost.replace(",","."));
  if(prod&&!Number.isFinite(cost))cost=Number(prod.cost||0);
  if(!Number.isFinite(cost)||cost<0){toast("Informe um custo unitário válido");costEl.focus();return}
  poDraftItems.push({productId:prod?.id||"",productCode:prod?.code||"",productName:prod?.name||name,quantity:qty,unitCost:cost});
  poPendingProduct=null;nameEl.value="";qtyEl.value="1";costEl.value="";
  renderPoItems();nameEl.focus();
}
async function savePurchaseOrder(){
  if(!poDraftItems.length){toast("Adicione ao menos um item ao pedido");return}
  const supplier=$("po-supplier")?.value.trim()||"";
  const notes=$("po-notes")?.value.trim()||"";
  state.purchaseOrderSeq=Number(state.purchaseOrderSeq||0)+1;
  const po={id:`pc${Date.now()}`,dbId:"",code:"PC-"+String(state.purchaseOrderSeq).padStart(4,"0"),supplier,status:"aberto",notes,createdAt:new Date().toISOString(),receivedAt:null,items:poDraftItems.map(x=>({...x}))};
  state.purchaseOrders=[po,...(state.purchaseOrders||[])].slice(0,100);
  saveState();
  let synced=false;
  if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.syncSavePurchaseOrder==="function"){
    try{const saved=await window.BOAMEC_BACKEND.syncSavePurchaseOrder(po);if(saved&&saved.id){po.dbId=saved.id;saveState();synced=true}}catch(err){console.error("[BOAMEC] Erro ao sincronizar pedido de compra:",err)}
  }
  closeModal();
  openPurchaseOrdersModule();
  toast(synced?`Pedido ${po.code} criado`:`Pedido ${po.code} criado apenas neste aparelho: não foi possível sincronizar.`);
}
function generateLowStockPurchaseOrder(){
  const baixos=state.products.filter(p=>(p.status||"ativo")==="ativo"&&estoqueBaixo(p));
  if(!baixos.length){toast("Nenhum produto em estoque baixo.");return}
  openPurchaseOrderForm({items:baixos.map(p=>({productId:p.id,productCode:p.code||"",productName:p.name,quantity:Math.max(1,minEstoque(p)*2-Number(p.stockQty||0)),unitCost:Number(p.cost||0)}))});
  toast(`${baixos.length} itens em estoque baixo adicionados ao pedido. Confira as quantidades antes de salvar.`);
}
function openPurchaseOrderDetail(id){
  const p=(state.purchaseOrders||[]).find(x=>String(x.id)===String(id)||String(x.dbId)===String(id));
  if(!p)return;
  const statusLabel=p.status==="recebido"?"Recebido":p.status==="cancelado"?"Cancelado":"Aberto";
  showModal("Compras",`Pedido ${p.code||""}`,
   `<div class="detail-row"><span>Fornecedor</span><strong>${escaparHtmlProduto(p.supplier||"Sem fornecedor")}</strong></div>
    <div class="detail-row"><span>Criado em</span><strong>${p.createdAt?fmtDate(p.createdAt):""}</strong></div>
    <div class="detail-row"><span>Situação</span><strong>${statusLabel}</strong></div>
    ${p.receivedAt?`<div class="detail-row"><span>Recebido em</span><strong>${fmtDate(p.receivedAt)}</strong></div>`:""}
    ${p.notes?`<div class="detail-row"><span>Observações</span><strong>${escaparHtmlProduto(p.notes)}</strong></div>`:""}
    <h3 class="produto-secao">Itens</h3>
    <div class="module-list">${(p.items||[]).map(x=>`<div class="os-sheet-row os-sheet-done"><span>${escaparHtmlProduto(x.productName)}${x.productCode?` · ${escaparHtmlProduto(x.productCode)}`:""}</span><span>${Number(x.quantity||0)} x ${money(Number(x.unitCost||0))}</span><strong>${money(Number(x.quantity||0)*Number(x.unitCost||0))}</strong></div>`).join("")}</div>
    <div class="os-sheet-totals"><span>Total do pedido</span><strong>${money(purchaseOrderTotal(p.items))}</strong></div>`,
   p.status==="aberto"?`<button data-action="close-modal" type="button">Fechar</button><button data-action="cancel-purchase-order" data-id="${p.id}" type="button">Cancelar pedido</button><button class="danger" data-action="receive-purchase-order" data-id="${p.id}" type="button">Receber pedido</button>`:`<button data-action="close-modal" type="button">Fechar</button>`,"wide-modal");
}
async function receivePurchaseOrder(id){
  const p=(state.purchaseOrders||[]).find(x=>String(x.id)===String(id)||String(x.dbId)===String(id));
  if(!p||p.status!=="aberto")return;
  let entradas=0;
  (p.items||[]).forEach(x=>{
    const prod=state.products.find(pr=>String(pr.id)===String(x.productId)||(x.productCode&&pr.code===x.productCode));
    if(!prod)return;
    const novo=Number(prod.stockQty||0)+Number(x.quantity||0);
    prod.stockQty=novo;entradas++;
    state.stockMovements=[{id:`m${Date.now()}${entradas}`,dbId:"",productId:prod.id,productCode:prod.code||"",productName:prod.name,type:"entrada",quantity:Number(x.quantity||0),stockAfter:novo,reason:`Pedido ${p.code||""}`,createdAt:new Date().toISOString()},...(state.stockMovements||[])].slice(0,200);
  });
  p.status="recebido";p.receivedAt=new Date().toISOString();
  saveState();
  if(window.BOAMEC_BACKEND?.enabled){
    try{if(typeof window.BOAMEC_BACKEND.syncSaveProducts==="function")await window.BOAMEC_BACKEND.syncSaveProducts(state.products)}catch(err){console.error("[BOAMEC] Estoque do pedido nao sincronizado:",err)}
    try{if(typeof window.BOAMEC_BACKEND.syncSavePurchaseOrder==="function"){const saved=await window.BOAMEC_BACKEND.syncSavePurchaseOrder(p);if(saved&&saved.id){p.dbId=saved.id;saveState()}}}catch(err){console.error("[BOAMEC] Pedido recebido nao sincronizado:",err)}
  }
  closeModal();openPurchaseOrdersModule();
  toast(`Pedido ${p.code||""} recebido: ${entradas} itens entraram no estoque.`);
}
async function cancelPurchaseOrder(id){
  const p=(state.purchaseOrders||[]).find(x=>String(x.id)===String(id)||String(x.dbId)===String(id));
  if(!p||p.status!=="aberto")return;
  p.status="cancelado";saveState();
  if(window.BOAMEC_BACKEND?.enabled&&typeof window.BOAMEC_BACKEND.syncSavePurchaseOrder==="function"){
    try{await window.BOAMEC_BACKEND.syncSavePurchaseOrder(p)}catch(err){console.error("[BOAMEC] Cancelamento do pedido nao sincronizado:",err)}
  }
  closeModal();openPurchaseOrdersModule();toast(`Pedido ${p.code||""} cancelado.`);
}
// Carrega pedidos do Supabase e mescla com os locais (dedupe por id do
// servidor), como os balancos. So recarrega 1x a cada 60 s e so redesenha
// a lista se o formulario de pedido nao estiver aberto.
async function carregarPedidosRemoto(){
  const backend=window.BOAMEC_BACKEND;
  if(!backend?.enabled)return;
  if(Date.now()-poRemoteLastLoad<60000)return;
  poRemoteLastLoad=Date.now();
  try{
    const rows=typeof backend.syncListPurchaseOrders==="function"?await backend.syncListPurchaseOrders(20):[];
    let mudou=false;
    (rows||[]).forEach(row=>{
      if((state.purchaseOrders||[]).some(p=>p.dbId===row.id||p.id===row.id))return;
      state.purchaseOrders=[{id:row.id,dbId:row.id,code:row.codigo||"",supplier:row.fornecedor||"",status:row.status||"aberto",notes:row.observacoes||"",createdAt:row.created_at,receivedAt:row.recebido_em||null,items:(row.pedido_compra_itens||[]).map(it=>({productId:it.produto_id||"",productCode:it.produto_codigo||"",productName:it.produto_nome||"",quantity:Number(it.quantidade||0),unitCost:Number(it.custo_unitario||0)}))},...(state.purchaseOrders||[])];
      mudou=true;
    });
    if(!mudou)return;
    state.purchaseOrders=(state.purchaseOrders||[]).sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))).slice(0,100);
    saveState();
    if(!document.getElementById("po-items-list")&&document.getElementById("modal")?.classList.contains("show"))openPurchaseOrdersModule();
  }catch(err){console.error("[BOAMEC] Falha ao carregar pedidos de compra:",err)}
}
