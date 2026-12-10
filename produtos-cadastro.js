/* Cadastro de produtos: lista, formulário manual e revisão de itens lidos por IA. */
const cadastroProduto = { editandoId: "", revisao: null, arquivoManual: null, salvando: false };

function openProductsModule() {
  showModal(
    "Módulo",
    "Produtos",
    `<label class="modal-search"><span data-icon="search"></span><input data-modal-search="products" placeholder="Buscar produto" /></label><div class="module-list">${state.products.map(produtoResumoHtml).join("")}</div>`,
    `<button class="danger" data-action="new-product" type="button">Novo produto</button>`
  );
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

  return `<div class="module-item" data-search="${escaparHtmlProduto(`${produto.code || ""} ${produto.name || ""}`.toLowerCase())}">${miniatura}<div><strong>${escaparHtmlProduto(produto.code)} · ${escaparHtmlProduto(produto.name)}</strong><span>Estoque ${produto.stockQty} ${escaparHtmlProduto(produto.unit)} · Venda ${money(produto.price)}</span></div><div class="module-actions-inline"><button data-action="edit-product" data-id="${produto.id}" type="button">Abrir</button><button class="danger" data-action="delete-product" data-id="${produto.id || produto.code}" type="button">Excluir</button></div></div>`;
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
