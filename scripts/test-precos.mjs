import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PLAN_DETAILS,
  FRIEND_ANNUAL_PRICE,
  classifyPlanPayment,
} from "../api/_indicacao.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
let passed = 0;
const check = (name, fn) => { fn(); passed += 1; console.log(`ok - ${name}`); };

check("tabela nova no servidor", () => {
  assert.equal(PLAN_DETAILS.mensal.unit_price, 59.90);
  assert.equal(PLAN_DETAILS.anual.unit_price, 478.80);
  assert.equal(FRIEND_ANNUAL_PRICE, 430.92);
  assert.equal(Math.round(478.80 * 0.9 * 100), 43092);
  assert.equal(Math.round(59.90 * 12 - 478.80), 240);
});

check("webhook aceita tabela nova", () => {
  assert.deepEqual(classifyPlanPayment("mensal", 59.90), { accepted: true, legacy: false, friend: false });
  assert.deepEqual(classifyPlanPayment("anual", 478.80), { accepted: true, legacy: false, friend: false });
  assert.deepEqual(classifyPlanPayment("anual", 430.92), { accepted: true, legacy: false, friend: true });
});

check("webhook honra checkout antigo", () => {
  assert.deepEqual(classifyPlanPayment("mensal", 97), { accepted: true, legacy: true, friend: false });
  assert.deepEqual(classifyPlanPayment("anual", 697), { accepted: true, legacy: true, friend: false });
  assert.deepEqual(classifyPlanPayment("anual", 627.30), { accepted: true, legacy: true, friend: true });
});

check("webhook recusa valor fora das tabelas", () => {
  assert.equal(classifyPlanPayment("mensal", 50).accepted, false);
  assert.equal(classifyPlanPayment("anual", 430.91).accepted, false);
  assert.equal(classifyPlanPayment("mensal", 430.92).accepted, false);
  assert.equal(classifyPlanPayment("trimestral", 59.90).accepted, false);
});

check("precos.js bate com o servidor", () => {
  const precos = read("precos.js");
  for (const value of ["59.90", "478.80", "39.90", "430.92", "47.88", "239.40", "trialDias: 30"]) {
    assert.ok(precos.includes(value), `precos.js sem ${value}`);
  }
});

check("pagina oficial e o Wix, sem landing /vendas", () => {
  const vercel = JSON.parse(read("vercel.json"));
  assert.ok(!vercel.rewrites.some((r) => r.source === "/vendas"));
  const redirect = vercel.redirects.find((r) => r.source === "/vendas");
  assert.equal(redirect.destination, "https://www.boasolucoesdigitais.com.br/boamec");
  for (const img of ["os-cliente-servicos", "os-pecas-total", "pdv-balcao", "produto-foto-ia"]) {
    assert.ok(read(`assets/divulgacao/${img}.svg`).includes("<svg"), `imagem ${img} ausente`);
  }
  const sw = read("sw.js");
  assert.ok(!sw.includes("vendas.html") && !sw.includes("vendas.css"));
});

check("planos e onboarding sem preco ou trial antigo", () => {
  const planos = read("planos.html");
  assert.ok(planos.includes("R$ 59") && planos.includes(",90 / mês"));
  assert.ok(planos.includes("R$ 478") && planos.includes(",80 / ano"));
  assert.ok(planos.includes("R$ 39,90/mês"));
  assert.ok(!planos.includes("697") && !planos.includes("R$ 97"));
  const index = read("index.html");
  assert.ok(index.includes("30 dias grátis, sem cartão de crédito"));
  assert.ok(!index.includes("7 dias grátis"));
  assert.ok(index.includes("precos.js"));
});

check("app e banner derivam do precos.js", () => {
  const app = read("app.js");
  assert.ok(app.includes("BOAMEC_PRECOS"));
  assert.ok(!app.includes("627.3") && !app.includes("348.5") && !app.includes("/697"));
  const prod = read("supabase-production.js");
  assert.ok(prod.includes("BOAMEC_PRECOS"));
  assert.ok(!prod.includes("627,30"));
  assert.ok(prod.includes('params.get("cadastro")'));
});

check("checkout nao cobra tabela velha do banco", () => {
  const checkout = read("api/mercadopago/checkout.js");
  assert.ok(checkout.includes("stalePrice"));
  assert.ok(checkout.includes("cancelar_checkout_indicacao"));
});

check("migration nova troca constantes e honra legado", () => {
  const migration = read("supabase/migrations/202612300014_precos_mensal_5990_anual_47880.sql");
  for (const text of ["478.80", "430.92", "47.88", "239.40", "59.90", "pg_get_functiondef"]) {
    assert.ok(migration.includes(text), `migration sem ${text}`);
  }
  assert.ok(migration.includes("p_valor_pago = 697.00"), "legado anual antigo");
  assert.ok(migration.includes("p_valor_pago = 627.30"), "legado amigo antigo");
  assert.ok(migration.includes("v_credito_amigo"), "credito historico preservado");
});

console.log(`\n${passed} testes de precos passaram.`);
