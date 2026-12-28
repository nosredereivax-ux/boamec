import { generateText, Output } from "ai";
import { z } from "zod";

// Leitura da foto da nota ou cupom das pecas usadas na OS.
// Mesmo provedor ja usado no cadastro de produtos (Vercel AI Gateway,
// modelo openai/gpt-4o-mini). A chave fica so no servidor: na Vercel o
// AI Gateway usa OIDC do proprio projeto ou a variavel AI_GATEWAY_API_KEY.
// Sem chave, responde 503 com aviso claro e a OS manual segue normal.
// A imagem nao e gravada em nenhum lugar.

const MODELO_LEITURA = process.env.BOAMEC_IA_MODELO?.trim() || "openai/gpt-4o-mini";
const LIMITE_IMAGEM_CARACTERES = 4_000_000;
const LIMITE_ITENS = 60;

const itensSchema = z.object({
  itens: z.array(
    z.object({
      nome: z.string(),
      codigo: z.string().nullable(),
      quantidade: z.number().nullable(),
      valor_unitario: z.number().nullable(),
      valor_total: z.number().nullable(),
      confianca: z.number().nullable(),
    })
  ),
});

const INSTRUCOES = `Você lê fotos de notas, cupons e faturas de peças automotivas brasileiras.
Extraia somente os itens de peças ou produtos que aparecem na imagem.
Ignore impostos, frete, desconto, total geral, dados da loja e do cliente.
- nome: nome da peça como escrito no documento.
- codigo: código ou referência do item, se existir; senão null.
- quantidade: quantidade do item, em número; null se não estiver visível.
- valor_unitario: preço de uma unidade em reais, em número; null se não estiver visível.
- valor_total: valor total da linha em reais, em número; null se não estiver visível.
- confianca: de 0 a 1, o quanto você confia na leitura deste item.
Nunca invente valores que não aparecem na imagem. Se a imagem não for uma nota de peças, devolva itens vazio.`;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").setHeader("Cache-Control", "no-store").end(JSON.stringify(payload));
}

function envValue(...names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

async function fetchTimeout(url, options = {}, ms = 45000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

// Validacao pura dos itens lidos, testavel sem rede.
export function validarItensLidos(itens) {
  const limpos = [];
  for (const item of Array.isArray(itens) ? itens.slice(0, LIMITE_ITENS) : []) {
    const nome = String(item?.nome || "").trim().replace(/\s+/g, " ").slice(0, 160);
    if (!nome) continue;
    let quantidade = Number(item?.quantidade);
    if (!Number.isFinite(quantidade) || quantidade <= 0) quantidade = 1;
    quantidade = Math.min(999, Math.round(quantidade * 100) / 100);
    let unitario = item?.valor_unitario==null?NaN:Number(item.valor_unitario);
    const total = item?.valor_total==null?NaN:Number(item.valor_total);
    if ((!Number.isFinite(unitario) || unitario < 0) && Number.isFinite(total) && total >= 0) {
      unitario = quantidade > 0 ? total / quantidade : total;
    }
    if (!Number.isFinite(unitario) || unitario < 0) unitario = 0;
    unitario = Math.round(unitario * 100) / 100;
    let confianca = item?.confianca==null?NaN:Number(item.confianca);
    if (!Number.isFinite(confianca)) confianca = null;
    else confianca = Math.min(1, Math.max(0, confianca));
    limpos.push({
      nome,
      codigo: String(item?.codigo || "").trim().slice(0, 60),
      quantidade,
      valorUnitario: unitario,
      valorTotal: Math.round(quantidade * unitario * 100) / 100,
      confianca,
    });
  }
  return limpos;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Método não permitido." });
  }
  const supabaseUrl = envValue("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL");
  const anonKey = envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY");
  const serviceKey = envValue("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return send(res, 503, { error: "Leitura pela foto ainda não liberada neste sistema. Lance as peças na mão." });
  }
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Entre no sistema para usar a leitura pela foto." });

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const imagem = body?.imagem;
  if (typeof imagem !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(imagem) || imagem.length > LIMITE_IMAGEM_CARACTERES) {
    return send(res, 400, { error: "Foto inválida ou grande demais. Tire outra foto da nota." });
  }

  try {
    const authResponse = await fetchTimeout(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    }, 15000);
    if (!authResponse.ok) return send(res, 401, { error: "Sua sessão expirou. Entre novamente." });
    const user = await authResponse.json().catch(() => ({}));

    const serviceHeaders = {
      apikey: serviceKey,
      ...(serviceKey.startsWith("sb_") ? {} : { Authorization: `Bearer ${serviceKey}` }),
    };
    const perfilResp = await fetchTimeout(
      `${supabaseUrl}/rest/v1/usuarios?id=eq.${encodeURIComponent(user.id)}&select=empresa_id,cargo,permissoes,status&limit=1`,
      { headers: serviceHeaders }, 15000
    );
    const perfis = perfilResp.ok ? await perfilResp.json().catch(() => []) : [];
    const perfil = Array.isArray(perfis) ? perfis[0] : null;
    if (!perfil?.empresa_id || perfil.status !== "ativo") {
      return send(res, 403, { error: "Seu usuário não tem acesso ativo a esta empresa." });
    }
    const permissoes = perfil.cargo === "Administrador" ? ["os"] : (Array.isArray(perfil.permissoes) ? perfil.permissoes : []);
    if (!permissoes.includes("os")) {
      return send(res, 403, { error: "Seu usuário não tem permissão para lançar OS." });
    }
    const assResp = await fetchTimeout(
      `${supabaseUrl}/rest/v1/assinaturas?empresa_id=eq.${encodeURIComponent(perfil.empresa_id)}&select=status,plano,data_fim&order=data_fim.desc&limit=5`,
      { headers: serviceHeaders }, 15000
    );
    const assinaturas = assResp.ok ? await assResp.json().catch(() => []) : [];
    const agora = Date.now();
    const ativa = (Array.isArray(assinaturas) ? assinaturas : []).some(
      (a) => ["ativo", "trial"].includes(a.status) && Date.parse(a.data_fim) >= agora
    );
    if (!ativa) return send(res, 403, { error: "Assinatura vencida. Renove para usar a leitura pela foto." });

    const { output } = await generateText({
      model: MODELO_LEITURA,
      output: Output.object({ schema: itensSchema }),
      abortSignal: AbortSignal.timeout(50000),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: INSTRUCOES },
            { type: "image", image: imagem },
          ],
        },
      ],
    });
    const itens = validarItensLidos(output?.itens);
    if (!itens.length) {
      return send(res, 422, { error: "Não consegui ler peças nessa foto. Aproxime a nota, capriche na luz e tente de novo, ou lance na mão." });
    }
    return send(res, 200, { itens });
  } catch (erro) {
    const msg = String(erro?.message || "");
    console.error("[BOAMEC] Erro ao ler nota de pecas:", msg.slice(0, 300));
    if (/api key|gateway|unauthorized|401|403|credit|billing/i.test(msg)) {
      return send(res, 503, { error: "Leitura pela foto ainda não liberada neste sistema. Lance as peças na mão." });
    }
    if (/abort|timeout/i.test(msg)) {
      return send(res, 504, { error: "A leitura demorou demais. Tente de novo ou lance na mão." });
    }
    return send(res, 502, { error: "Não foi possível ler a foto agora. Tente de novo ou lance na mão." });
  }
}
