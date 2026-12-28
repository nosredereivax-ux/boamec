import {
  PLAN_DETAILS,
  callSupabaseRpc,
  isMissingReferralMigration,
  moneyEquals,
  serviceHeaders,
} from "../_indicacao.js";

function response(res, status = 200, payload = { received: true }) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8").end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    res.setHeader("Allow", "GET, POST");
    return response(res, 405, { error: "Método não permitido." });
  }

  const mpToken = process.env.MP_ACCESS_TOKEN;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!mpToken || !supabaseUrl || !serviceKey) {
    return response(res, 500, { error: "Configuração de webhook indisponível." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const query = req.query || {};
  const eventType = query.type || query.topic || body?.type || body?.topic || body?.action?.split(".")[0];
  const paymentId = query["data.id"] || query.id || body?.data?.id || body?.id;
  if (eventType && eventType !== "payment") return response(res);
  if (!paymentId) return response(res);

  try {
    const paymentResponse = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(paymentId))}`, {
      headers: { Authorization: `Bearer ${mpToken}` },
    });
    if (!paymentResponse.ok) return response(res, 502, { error: "Não foi possível confirmar o pagamento." });
    const payment = await paymentResponse.json();
    const paymentIdStr = String(paymentId);
    const [empresaId, plano, intencaoId] = String(payment.external_reference || "").split("|");

    const headers = serviceHeaders(serviceKey, {
      "Content-Type": "application/json",
      Prefer: "return=representation",
    });

    async function supabaseWrite(url, method, payload) {
      let writeResponse = await fetch(url, { method, headers, body: JSON.stringify(payload) });
      if (!writeResponse.ok && writeResponse.status === 400) {
        const errText = await writeResponse.clone().text().catch(() => "");
        if (errText.includes("gateway_payment_id")) {
          const { gateway_payment_id, ...fallback } = payload;
          writeResponse = await fetch(url, { method, headers, body: JSON.stringify(fallback) });
        }
      }
      return writeResponse;
    }

    // Estorno total ou chargeback: devolve credito proprio usado neste
    // pagamento e cancela a parte nao usada do credito gerado para quem
    // indicou o amigo. Se a assinatura atual e deste pagamento, ela e
    // cancelada. Estorno parcial nao entra aqui porque o Mercado Pago
    // mantem o pagamento como aprovado.
    if (["refunded", "charged_back"].includes(payment.status)) {
      if (empresaId && PLAN_DETAILS[plano]) {
        const cancelled = await callSupabaseRpc(
          supabaseUrl,
          serviceKey,
          "cancelar_pagamento_indicacao",
          {
            p_pagamento_id: paymentIdStr,
            p_motivo: payment.status === "charged_back" ? "chargeback" : "estorno",
          }
        );
        if (!cancelled.ok && !isMissingReferralMigration(cancelled)) {
          console.error("Erro ao cancelar indicacao do pagamento estornado:", cancelled.status, cancelled.text);
          return response(res, 502, { error: "Não foi possível processar o estorno da indicação." });
        }

        const subscriptionUrl = new URL(`${supabaseUrl}/rest/v1/assinaturas`);
        subscriptionUrl.searchParams.set("empresa_id", `eq.${empresaId}`);
        subscriptionUrl.searchParams.set("gateway_payment_id", `eq.${paymentIdStr}`);
        const subscriptionResponse = await supabaseWrite(subscriptionUrl, "PATCH", {
          status: "cancelado",
        });
        if (!subscriptionResponse.ok) {
          console.warn("Nao foi possivel cancelar a assinatura do pagamento estornado:", subscriptionResponse.status);
        }
      }
      return response(res);
    }

    if (payment.status !== "approved") return response(res);

    if (!empresaId || !PLAN_DETAILS[plano]) {
      return response(res, 400, { error: "Referência de pagamento inválida." });
    }
    if (payment.currency_id !== "BRL") {
      return response(res, 400, { error: "Moeda do pagamento inválida." });
    }

    const paidAmount = Number(payment.transaction_amount);
    const approvedAt = payment.date_approved ? new Date(payment.date_approved) : new Date();
    const dataInicio = Number.isNaN(approvedAt.getTime()) ? new Date() : approvedAt;
    const dataFim = new Date(dataInicio.getTime() + PLAN_DETAILS[plano].days * 24 * 60 * 60 * 1000);

    if (intencaoId) {
      const intentionResult = await callSupabaseRpc(
        supabaseUrl,
        serviceKey,
        "obter_intencao_checkout_indicacao",
        { p_intencao_id: intencaoId }
      );
      if (!intentionResult.ok || !intentionResult.data) {
        console.error("Erro ao ler intencao de checkout:", intentionResult.status, intentionResult.text);
        return response(res, 502, { error: "Não foi possível validar o valor calculado do pagamento." });
      }

      const intention = intentionResult.data;
      if (
        intention.empresa_id !== empresaId ||
        intention.plano !== plano ||
        !moneyEquals(paidAmount, intention.valor_final)
      ) {
        return response(res, 400, { error: "Valor do pagamento diferente do valor calculado no servidor." });
      }

      const confirmed = await callSupabaseRpc(
        supabaseUrl,
        serviceKey,
        "confirmar_pagamento_indicacao",
        {
          p_intencao_id: intencaoId,
          p_pagamento_id: paymentIdStr,
          p_valor_pago: paidAmount,
          p_pago_em: dataInicio.toISOString(),
        }
      );
      if (!confirmed.ok) {
        console.error("Erro ao confirmar pagamento com indicacao:", confirmed.status, confirmed.text);
        return response(res, 502, { error: "Não foi possível confirmar o desconto e o crédito da indicação." });
      }
    } else {
      const isFullPrice = moneyEquals(paidAmount, PLAN_DETAILS[plano].unit_price);
      const isFriendPrice = plano === "anual" && moneyEquals(paidAmount, 627.30);
      if (!isFullPrice && !isFriendPrice) {
        return response(res, 400, { error: "Valor do pagamento inválido." });
      }

      if (plano === "anual") {
        const legacy = await callSupabaseRpc(
          supabaseUrl,
          serviceKey,
          "registrar_pagamento_indicacao_legado",
          {
            p_empresa_id: empresaId,
            p_plano: plano,
            p_pagamento_id: paymentIdStr,
            p_valor_pago: paidAmount,
            p_pago_em: dataInicio.toISOString(),
          }
        );

        if (!legacy.ok) {
          if (isFriendPrice || !isMissingReferralMigration(legacy)) {
            console.error("Erro ao registrar pagamento anual legado:", legacy.status, legacy.text);
            return response(res, 502, { error: "Não foi possível validar a indicação deste pagamento." });
          }
          console.warn("Indique e Ganhe ainda nao aplicado no banco. Pagamento anual segue sem credito.");
        } else if (isFriendPrice && legacy.data?.motivo !== "credito_criado" && legacy.data?.motivo !== "ja_processada") {
          return response(res, 400, { error: "Desconto de indicação não autorizado para este pagamento." });
        }
      }
    }

    const existingUrl = new URL(`${supabaseUrl}/rest/v1/assinaturas`);
    existingUrl.searchParams.set("empresa_id", `eq.${empresaId}`);
    existingUrl.searchParams.set("select", "id,data_inicio,status,plano,gateway_payment_id");
    existingUrl.searchParams.set("order", "data_inicio.desc");
    let existingResponse = await fetch(existingUrl, {
      headers: serviceHeaders(serviceKey),
    });
    if (!existingResponse.ok) {
      existingUrl.searchParams.set("select", "id,data_inicio,status,plano");
      existingResponse = await fetch(existingUrl, {
        headers: serviceHeaders(serviceKey),
      });
    }
    if (!existingResponse.ok) return response(res, 502, { error: "Não foi possível verificar a assinatura atual." });
    const existingRows = await existingResponse.json();
    const alreadyApplied = (existingRows || []).some((row) =>
      String(row.gateway_payment_id || "") === paymentIdStr ||
      (row.status === "ativo" && row.plano === plano && Date.parse(row.data_inicio) === dataInicio.getTime())
    );
    if (alreadyApplied) return response(res);

    const payload = {
      status: "ativo",
      plano,
      valor: paidAmount,
      gateway: "mercadopago",
      data_inicio: dataInicio.toISOString(),
      data_fim: dataFim.toISOString(),
      gateway_payment_id: paymentIdStr,
    };

    const mostRecent = (existingRows || [])[0];
    if (!mostRecent) {
      const insertUrl = new URL(`${supabaseUrl}/rest/v1/assinaturas`);
      const insertResponse = await supabaseWrite(insertUrl, "POST", {
        empresa_id: empresaId,
        ...payload,
      });
      if (!insertResponse.ok) return response(res, 502, { error: "Não foi possível criar a assinatura." });
      const insertedRows = await insertResponse.json();
      if (!Array.isArray(insertedRows) || insertedRows.length === 0) {
        return response(res, 404, { error: "Nenhuma assinatura foi criada para a empresa." });
      }
      return response(res);
    }

    const updateUrl = new URL(`${supabaseUrl}/rest/v1/assinaturas`);
    updateUrl.searchParams.set("id", `eq.${mostRecent.id}`);
    const updateResponse = await supabaseWrite(updateUrl, "PATCH", payload);
    if (!updateResponse.ok) return response(res, 502, { error: "Não foi possível atualizar a assinatura." });
    const updatedRows = await updateResponse.json();
    if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
      return response(res, 404, { error: "Nenhuma assinatura foi encontrada para a empresa." });
    }
    return response(res);
  } catch (error) {
    console.error("Erro no webhook Mercado Pago:", error);
    return response(res, 500, { error: "Erro ao processar a notificação de pagamento." });
  }
}
