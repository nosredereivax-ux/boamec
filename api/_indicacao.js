export const PLAN_DETAILS = {
  mensal: { title: "BOAMEC - Plano Mensal", unit_price: 59.90, days: 30 },
  anual: { title: "BOAMEC - Plano Anual", unit_price: 478.80, days: 365 },
};

// Tabela anterior, aceita somente para honrar checkout ja iniciado
// antes da troca de precos. Nenhum checkout novo usa estes valores.
export const LEGACY_PLAN_PRICES = { mensal: 97, anual: 697 };
export const FRIEND_ANNUAL_PRICE = 430.92;
export const LEGACY_FRIEND_ANNUAL_PRICE = 627.30;

export function classifyPlanPayment(plano, amount) {
  const plan = PLAN_DETAILS[plano];
  if (!plan) return { accepted: false, legacy: false, friend: false };
  if (moneyEquals(amount, plan.unit_price)) {
    return { accepted: true, legacy: false, friend: false };
  }
  if (plano === "anual" && moneyEquals(amount, FRIEND_ANNUAL_PRICE)) {
    return { accepted: true, legacy: false, friend: true };
  }
  if (moneyEquals(amount, LEGACY_PLAN_PRICES[plano])) {
    return { accepted: true, legacy: true, friend: false };
  }
  if (plano === "anual" && moneyEquals(amount, LEGACY_FRIEND_ANNUAL_PRICE)) {
    return { accepted: true, legacy: true, friend: true };
  }
  return { accepted: false, legacy: false, friend: false };
}

export function serviceHeaders(serviceKey, extra = {}) {
  return {
    apikey: serviceKey,
    ...(serviceKey.startsWith("sb_") ? {} : { Authorization: `Bearer ${serviceKey}` }),
    ...extra,
  };
}

export async function callSupabaseRpc(supabaseUrl, serviceKey, functionName, payload) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: serviceHeaders(serviceKey, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload || {}),
  });
  const text = await response.text().catch(() => "");
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { ok: response.ok, status: response.status, data, text };
}

export function isMissingReferralMigration(result) {
  const text = String(result?.text || result?.data?.message || "").toLowerCase();
  return (
    result?.status === 404 ||
    text.includes("could not find the function") ||
    text.includes("function public.preparar_checkout_indicacao") ||
    text.includes("function public.obter_intencao_checkout_indicacao") ||
    text.includes("function public.confirmar_pagamento_indicacao") ||
    text.includes("function public.registrar_pagamento_indicacao_legado") ||
    text.includes("function public.cancelar_pagamento_indicacao") ||
    text.includes("schema cache")
  );
}

export function moneyEquals(left, right) {
  return Math.round(Number(left) * 100) === Math.round(Number(right) * 100);
}
