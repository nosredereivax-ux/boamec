export const PLAN_DETAILS = {
  mensal: { title: "BOAMEC - Plano Mensal", unit_price: 97, days: 30 },
  anual: { title: "BOAMEC - Plano Anual", unit_price: 697, days: 365 },
};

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
