import { generateText, Output } from "ai";
import { z } from "zod";

const MODELO_LEITURA = "openai/gpt-4o-mini";
const LIMITE_IMAGEM_CARACTERES = 6_000_000;

const itensLidosSchema = z.object({
  itens: z.array(
    z.object({
      nome: z.string(),
      codigo: z.string().nullable(),
      quantidade: z.number().nullable(),
      custo: z.number().nullable(),
      venda_sugerida: z.number().nullable(),
      busca_foto: z.string().nullable(),
    })
  ),
});

const INSTRUCOES_LEITURA = `Você lê fotos de faturas, notas e pedidos de compra brasileiros.
Extraia somente os produtos que aparecem na imagem.
- nome: nome do produto como escrito no documento.
- codigo: código, SKU ou referência do item, se existir; senão null.
- quantidade: quantidade comprada, em número; null se não estiver visível.
- custo: preço unitário pago (R$), em número; null se não estiver visível.
- venda_sugerida: null (não invente preço de venda).
- busca_foto: termo curto para procurar a foto do produto (marca, tipo e volume), ou null.
Nunca invente valores que não aparecem na imagem.`;

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Método não permitido." });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return send(res, 500, { error: "Configuração do Supabase indisponível." });
  }

  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Autenticação necessária." });

  const imagem = req.body?.imagem;
  if (
    typeof imagem !== "string" ||
    !imagem.startsWith("data:image/") ||
    imagem.length > LIMITE_IMAGEM_CARACTERES
  ) {
    return send(res, 400, { error: "Envie uma imagem válida (até 6 MB)." });
  }

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    });
    if (!authResponse.ok) return send(res, 401, { error: "Sessão inválida ou expirada." });

    const { output } = await generateText({
      model: MODELO_LEITURA,
      output: Output.object({ schema: itensLidosSchema }),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: INSTRUCOES_LEITURA },
            { type: "image", image: imagem },
          ],
        },
      ],
    });

    return send(res, 200, { itens: output.itens });
  } catch (erro) {
    console.error("[BOAMEC] Erro ao ler documento de produtos:", erro);
    return send(res, 502, { error: "Não foi possível ler a foto. Tente novamente." });
  }
}
