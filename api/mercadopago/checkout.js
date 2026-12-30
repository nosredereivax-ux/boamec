import {
  PLAN_DETAILS,
  callSupabaseRpc,
  isMissingReferralMigration,
  serviceHeaders,
} from "../_indicacao.js";

const APP_URL = "https://boamec.boasolucoesdigitais.com.br";

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Método não permitido." });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const accessToken = process.env.MP_ACCESS_TOKEN?.trim();

  if (!supabaseUrl || !anonKey || !serviceKey || !accessToken) {
    return send(res, 500, { error: "Configuração de cobrança indisponível." });
  }

  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return send(res, 401, { error: "Autenticação necessária." });

  const { empresa_id: empresaId, plano } = req.body || {};
  if (typeof empresaId !== "string" || !empresaId || !PLAN_DETAILS[plano]) {
    return send(res, 400, { error: "Empresa ou plano inválido." });
  }

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    });
    if (!authResponse.ok) return send(res, 401, { error: "Sessão inválida ou expirada." });
    const user = await authResponse.json();

    const profileUrl = new URL(`${supabaseUrl}/rest/v1/usuarios`);
    profileUrl.searchParams.set("id", `eq.${user.id}`);
    profileUrl.searchParams.set("select", "empresa_id,email,cargo,status");
    const profileResponse = await fetch(profileUrl, {
      headers: serviceHeaders(serviceKey),
    });
    if (!profileResponse.ok) return send(res, 502, { error: "Não foi possível validar a empresa." });
    const profiles = await profileResponse.json();
    const profile = profiles[0];
    if (!profile || profile.empresa_id !== empresaId || profile.status !== "ativo") {
      return send(res, 403, { error: "Empresa não autorizada para esta sessão." });
    }

    const plan = PLAN_DETAILS[plano];
    let checkout = {
      intencao_id: null,
      valor_original: plan.unit_price,
      desconto_amigo: 0,
      desconto_credito: 0,
      valor_final: plan.unit_price,
      mp_init_point: null,
      expira_em: null,
    };

    // O desconto e calculado e reservado no banco. Nenhum valor vindo
    // da tela entra nesta conta. Se a migration do Indique e Ganhe
    // ainda nao rodou, o checkout continua no preco cheio, como antes.
    const prepared = await callSupabaseRpc(
      supabaseUrl,
      serviceKey,
      "preparar_checkout_indicacao",
      {
        p_empresa_id: empresaId,
        p_plano: plano,
        p_usuario_id: user.id,
      }
    );

    if (prepared.ok && prepared.data?.intencao_id) {
      checkout = { ...checkout, ...prepared.data };
      // Intencao nova calculada com tabela antiga no banco (migration de
      // precos ainda nao rodada): nao cobra o preco velho. Cancela a
      // reserva e segue no preco cheio atual. Intencao reutilizada com
      // link ja criado e honrada como checkout iniciado antes da troca.
      const stalePrice = !checkout.reutilizada &&
        Math.round(Number(checkout.valor_original) * 100) !== Math.round(plan.unit_price * 100);
      if (stalePrice) {
        console.warn("Tabela de precos do banco desatualizada. Checkout segue no preco atual sem desconto.");
        await callSupabaseRpc(supabaseUrl, serviceKey, "cancelar_checkout_indicacao", {
          p_intencao_id: checkout.intencao_id,
        }).catch(() => null);
        checkout = {
          intencao_id: null,
          valor_original: plan.unit_price,
          desconto_amigo: 0,
          desconto_credito: 0,
          valor_final: plan.unit_price,
          mp_init_point: null,
          expira_em: null,
        };
      }
      if (checkout.mp_init_point) {
        return send(res, 200, {
          init_point: checkout.mp_init_point,
          valor_original: Number(checkout.valor_original),
          desconto_amigo: Number(checkout.desconto_amigo || 0),
          desconto_credito: Number(checkout.desconto_credito || 0),
          valor_final: Number(checkout.valor_final),
        });
      }
    } else if (!isMissingReferralMigration(prepared)) {
      console.error("Erro ao preparar checkout com indicacao:", prepared.status, prepared.text);
      return send(res, 502, { error: "Não foi possível calcular o valor do plano agora. Tente novamente." });
    } else {
      console.warn("Indique e Ganhe ainda nao aplicado no banco. Checkout segue no preco cheio.");
    }

    const externalReference = checkout.intencao_id
      ? `${empresaId}|${plano}|${checkout.intencao_id}`
      : `${empresaId}|${plano}`;
    const expiresAt = checkout.expira_em
      ? new Date(checkout.expira_em)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

    const preference = {
      items: [
        {
          id: `boamec-${plano}`,
          title: plan.title,
          quantity: 1,
          currency_id: "BRL",
          unit_price: Number(checkout.valor_final),
        },
      ],
      external_reference: externalReference,
      back_urls: {
        success: `${APP_URL}/?pagamento=sucesso`,
        failure: `${APP_URL}/?pagamento=falha`,
        pending: `${APP_URL}/?pagamento=pendente`,
      },
      auto_return: "approved",
      notification_url: `${APP_URL}/api/mercadopago/webhook`,
      expires: true,
      expiration_date_to: expiresAt.toISOString(),
    };

    const mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(preference),
    });

    const result = await mpResponse.json().catch(() => ({}));

    if (!mpResponse.ok || !result.init_point) {
      if (checkout.intencao_id) {
        await callSupabaseRpc(supabaseUrl, serviceKey, "cancelar_checkout_indicacao", {
          p_intencao_id: checkout.intencao_id,
        }).catch(() => null);
      }
      if (!mpResponse.ok) {
        console.error("Erro Mercado Pago:", mpResponse.status, JSON.stringify(result));
        const detail = result?.message || result?.error || `HTTP ${mpResponse.status}`;
        return send(res, 502, {
          error: `O Mercado Pago não conseguiu iniciar o checkout (${detail}).`,
        });
      }
      return send(res, 502, { error: "O Mercado Pago não retornou o endereço de pagamento." });
    }

    if (checkout.intencao_id) {
      const registered = await callSupabaseRpc(
        supabaseUrl,
        serviceKey,
        "registrar_preferencia_checkout_indicacao",
        {
          p_intencao_id: checkout.intencao_id,
          p_mp_preference_id: result.id || null,
          p_mp_init_point: result.init_point,
        }
      );
      if (!registered.ok) {
        console.warn("Nao foi possivel registrar a preferencia do checkout:", registered.status, registered.text);
      }
    }

    return send(res, 200, {
      init_point: result.init_point,
      valor_original: Number(checkout.valor_original),
      desconto_amigo: Number(checkout.desconto_amigo || 0),
      desconto_credito: Number(checkout.desconto_credito || 0),
      valor_final: Number(checkout.valor_final),
    });
  } catch (err) {
    console.error("Erro interno checkout:", err);
    return send(res, 500, { error: "Não foi possível iniciar o pagamento." });
  }
}
