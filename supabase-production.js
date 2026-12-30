/**
 * BOAMEC — Supabase Production Backend
 *
 * Este arquivo é carregado DEPOIS de app.js e substitui as funções de auth
 * e persistência de dados quando o Supabase está configurado.
 */
(function () {
  "use strict";

  /* ─────────────────────────────────────────────
     0. Guarda de inicialização
  ───────────────────────────────────────────── */
  const cfg = window.BOAMEC_CONFIG || {};
  const hasSupabaseLib = Boolean(window.supabase && typeof window.supabase.createClient === "function");
  const enabled = Boolean(
    cfg.productionAuth && cfg.supabaseUrl && cfg.supabaseAnonKey && hasSupabaseLib
  );

  if (!enabled) {
    window.BOAMEC_BACKEND = { enabled: false };
    // C1: fail closed em producao — sem Supabase nao ha login local.
    // A mensagem aparece na tela de login; loginUser() em app.js tambem
    // recusa a tentativa. Em ambiente de desenvolvimento (BOAMEC_ENV
    // diferente de "production") o modo local continua disponivel.
    if (cfg.env === "production") {
      const errEl = document.getElementById("login-error");
      if (errEl) errEl.textContent = "Login indisponivel: autenticacao nao configurada neste ambiente. Contate o suporte.";
    }
    // M22: retorno OAuth com o backend desabilitado nao pode travar na
    // tela de "Verificando...": limpa os tokens da URL e explica.
    if (window.location.hash.includes("access_token=") || window.location.search.includes("code=")) {
      try { window.history.replaceState({}, document.title, window.location.pathname); } catch (_) {}
      const errEl = document.getElementById("login-error");
      if (errEl) errEl.textContent = "Não foi possível concluir o login com o Google: autenticação indisponível neste ambiente. Tente entrar com e-mail e senha.";
    }
    const form = document.getElementById("login-form");
    const toggle = document.getElementById("login-mode-toggle");
    toggle?.addEventListener("click", () => {
      const signup = form?.dataset.mode !== "signup";
      if (form) form.dataset.mode = signup ? "signup" : "login";
      document.getElementById("login-title").textContent = signup ? "Criar sua conta" : "Entrar no sistema";
      toggle.textContent = signup ? "Já tenho uma conta" : "Crie sua conta";
      document.getElementById("login-register-copy").textContent = signup ? "Já tem cadastro?" : "Novo por aqui?";
      document.getElementById("signup-company-field").hidden = !signup;
      document.getElementById("signup-name-field").hidden = !signup;
      document.getElementById("signup-company").required = signup;
      document.getElementById("signup-name").required = signup;
      document.getElementById("login-password").autocomplete = signup ? "new-password" : "current-password";
      document.querySelector("[data-action='login']").textContent = signup ? "Criar conta grátis" : "Entrar";
      document.getElementById("login-remember-field").hidden = signup;
      document.getElementById("login-google").hidden = signup;
      document.getElementById("login-security").hidden = signup;
      const forgotField = document.getElementById("login-forgot-field");
      if (forgotField) forgotField.hidden = signup;
      document.getElementById("login-error").textContent = "";
    });
    document.getElementById("login-forgot")?.addEventListener("click", () => {
      const errEl = document.getElementById("login-error");
      if (errEl) errEl.textContent = "Recuperação de senha indisponível neste ambiente. Contate o suporte.";
    });
    console.info("[BOAMEC] Modo local ativo (productionAuth desativado ou bibliotecas ausentes).");
    return;
  }

  /* ─────────────────────────────────────────────
     1. Cliente Supabase
  ───────────────────────────────────────────── */
  // M19: "Manter conectado" decide a persistencia. A preferencia fica em
  // localStorage ("boamec-remember-me"); com ela desligada o cliente e
  // criado com persistSession:false, entao a sessao vive so na memoria e
  // um refresh volta ao login. O cliente pode ser recriado no login
  // (quando o checkbox muda), junto com o listener de auth (secao 10).
  const REMEMBER_KEY = "boamec-remember-me";
  function readRememberPref() {
    try { return localStorage.getItem(REMEMBER_KEY) !== "0"; } catch (_) { return true; }
  }
  function buildSupabaseClient(persistSession) {
    return window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: {
        persistSession,
        autoRefreshToken: persistSession,
        detectSessionInUrl: true,
        flowType: "implicit",
      },
    });
  }
  function supabaseStorageKey() {
    try {
      const host = new URL(cfg.supabaseUrl).hostname.split(".")[0];
      return `sb-${host}-auth-token`;
    } catch (_) { return ""; }
  }
  let clientPersistsSession = readRememberPref();
  let client = buildSupabaseClient(clientPersistsSession);
  function setActiveClient(nextClient, persists) {
    client = nextClient;
    clientPersistsSession = persists;
    window.BOAMEC_BACKEND.client = nextClient;
    attachAuthListener(nextClient);
  }
  // M19: garante que o cliente ativo respeita o checkbox atual antes de
  // autenticar; sem isso, um login com "Manter conectado" desmarcado
  // persistiria a sessao no cliente criado com persistSession:true.
  function ensureClientMatchesRemember(remember) {
    if (remember === clientPersistsSession) return;
    if (!remember) {
      // Remove qualquer sessao persistida por um login anterior.
      try { const key = supabaseStorageKey(); if (key) localStorage.removeItem(key); } catch (_) {}
    }
    setActiveClient(buildSupabaseClient(remember), remember);
  }

  /* ─────────────────────────────────────────────
     2. Mapeamento de cargos → permissões padrão
  ───────────────────────────────────────────── */
  const ALL_PERMISSIONS = [
    "inicio", "agenda", "os", "clientes", "financeiro", "mecanicos",
    "produtos", "relatorios", "configuracoes", "usuarios"
  ];
  const ROLE_PERMISSIONS = {
    Administrador: [...ALL_PERMISSIONS],
    Gerente:       ["inicio", "agenda", "os", "clientes", "financeiro", "mecanicos", "produtos", "relatorios"],
    Mecanico:      ["inicio", "agenda", "os", "clientes"],
    Financeiro:    ["inicio", "financeiro", "relatorios"],
    Atendente:     ["inicio", "agenda", "os", "clientes"],
  };
  const authLinkParams = (() => {
    try {
      const hash = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
      const search = new URLSearchParams(String(window.location.search || ""));
      return {
        type: hash.get("type") || search.get("type") || "",
        error: hash.get("error") || search.get("error") || "",
        errorCode: hash.get("error_code") || search.get("error_code") || "",
      };
    } catch (_) {
      return { type: "", error: "", errorCode: "" };
    }
  })();
  const authLinkType = authLinkParams.type;
  const authLinkError = authLinkParams.error || authLinkParams.errorCode;
  // Recuperacao de senha: a sessao temporaria do link nao pode abrir o
  // sistema antes da troca da senha, nem ser barrada pela assinatura
  // vencida. A marca em sessionStorage mantem a tela de nova senha se
  // a pessoa recarregar a pagina depois que o token sai da URL.
  const PASSWORD_RECOVERY_KEY = "boamec-password-recovery-pending";
  const PASSWORD_RECOVERY_REDIRECT = "https://boamec.boasolucoesdigitais.com.br/";
  let passwordRecoveryPending = authLinkType === "recovery";
  try {
    if (passwordRecoveryPending) sessionStorage.setItem(PASSWORD_RECOVERY_KEY, "1");
    else if (sessionStorage.getItem(PASSWORD_RECOVERY_KEY) === "1") passwordRecoveryPending = true;
  } catch (_) {}
  function setPasswordRecoveryPending(value) {
    passwordRecoveryPending = Boolean(value);
    if (window.BOAMEC_BACKEND) {
      window.BOAMEC_BACKEND.passwordRecoveryPending = passwordRecoveryPending;
      if (passwordRecoveryPending) window.BOAMEC_BACKEND.pendingPasswordSetup = true;
    }
    try {
      if (passwordRecoveryPending) sessionStorage.setItem(PASSWORD_RECOVERY_KEY, "1");
      else sessionStorage.removeItem(PASSWORD_RECOVERY_KEY);
    } catch (_) {}
  }

  function normalizePermissions(profile) {
    if (profile?.cargo === "Administrador") return [...ALL_PERMISSIONS];
    const stored = Array.isArray(profile?.permissoes)
      ? profile.permissoes.filter((permission) => ALL_PERMISSIONS.includes(permission))
      : [];
    if (stored.length) return [...new Set(stored)];
    return [...(ROLE_PERMISSIONS[profile?.cargo] || ROLE_PERMISSIONS.Atendente)];
  }

  function mapUserProfile(profile) {
    return {
      id: profile.id,
      name: profile.nome || "Usuário",
      role: profile.cargo || "Atendente",
      email: profile.email || "",
      permissions: normalizePermissions(profile),
      status: profile.status || "ativo",
      invitePending: Boolean(profile.convite_pendente),
      inviteSentAt: profile.convite_enviado_em || "",
      inviteAcceptedAt: profile.convite_aceito_em || "",
      lastLoginAt: profile.ultimo_login || "",
    };
  }

  function canManageUsers(profile) {
    return profile?.status === "ativo" && normalizePermissions(profile).includes("usuarios");
  }


  /* Indique e Ganhe: captura o codigo do link, guarda durante cadastro
     e confirmacao de e-mail, e vincula somente depois que a empresa
     nova existe. Se a migration ainda nao rodou, as chamadas falham em
     silencio e o codigo fica guardado para tentar no proximo acesso. */
  const REFERRAL_CODE_KEY = "boamec-referral-code";
  const REFERRAL_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{5,19}$/;
  const REFERRAL_HANDLED_KEY = "boamec-referral-handled";

  function normalizeReferralCode(value) {
    const code = String(value || "").trim().toUpperCase();
    return REFERRAL_CODE_PATTERN.test(code) ? code : "";
  }

  function readStoredReferralCode() {
    try {
      const stored = JSON.parse(localStorage.getItem(REFERRAL_CODE_KEY) || "null");
      const code = normalizeReferralCode(stored?.code);
      const capturedAt = Date.parse(stored?.capturedAt || "");
      if (!code || !Number.isFinite(capturedAt) || Date.now() - capturedAt > 90 * 86400000) {
        localStorage.removeItem(REFERRAL_CODE_KEY);
        return "";
      }
      return code;
    } catch (_) {
      return "";
    }
  }

  function storeReferralCode(code) {
    const normalized = normalizeReferralCode(code);
    if (!normalized) return "";
    try {
      localStorage.setItem(REFERRAL_CODE_KEY, JSON.stringify({
        code: normalized,
        capturedAt: new Date().toISOString(),
      }));
    } catch (_) {}
    return normalized;
  }

  function clearStoredReferralCode() {
    try { localStorage.removeItem(REFERRAL_CODE_KEY); } catch (_) {}
  }

  function captureReferralCode() {
    // Landing de vendas: /?cadastro=1 abre direto o criar conta.
    try {
      const params = new URLSearchParams(window.location.search);
      const formCadastro = document.getElementById("login-form");
      if (params.get("cadastro") && formCadastro && formCadastro.dataset.mode !== "signup") {
        setSignupMode(true);
      }
    } catch (_) {}
    let codeFromUrl = "";
    try {
      codeFromUrl = normalizeReferralCode(
        new URLSearchParams(window.location.search).get("ref")
      );
    } catch (_) {}

    const code = codeFromUrl ? storeReferralCode(codeFromUrl) : readStoredReferralCode();
    if (!code) return "";

    const form = document.getElementById("login-form");
    if (codeFromUrl && form && form.dataset.mode !== "signup") {
      setSignupMode(true);
    }

    let banner = document.getElementById("referral-signup-banner");
    if (!banner && form) {
      banner = document.createElement("aside");
      banner.id = "referral-signup-banner";
      banner.className = "referral-signup-banner";
      const submit = form.querySelector("[data-action='login']");
      form.insertBefore(banner, submit || null);
    }
    if (banner) {
      const amigoAnual = Number(window.BOAMEC_PRECOS?.amigoAnual || 430.92)
        .toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      banner.textContent = `Você foi indicado para o BOAMEC. Ao criar sua conta, você ganha 10% de desconto na primeira compra do plano anual, pagando ${amigoAnual}.`;
    }

    if (codeFromUrl) registerReferralClick(codeFromUrl);
    return code;
  }

  async function registerReferralClick(code) {
    const normalized = normalizeReferralCode(code);
    if (!normalized) return false;
    const guardKey = `boamec-referral-click-${normalized}`;
    try {
      if (sessionStorage.getItem(guardKey)) return true;
    } catch (_) {}

    try {
      const { error } = await client.rpc("registrar_clique_indicacao", {
        p_codigo: normalized,
        p_agente: navigator.userAgent || "",
      });
      if (error) return false;
      try { sessionStorage.setItem(guardKey, "1"); } catch (_) {}
      return true;
    } catch (_) {
      return false;
    }
  }

  async function linkReferralIfNeeded(profile) {
    if (!profile || profile.cargo !== "Administrador" || profile.status !== "ativo") {
      return null;
    }
    const code = readStoredReferralCode()
      || normalizeReferralCode(window.BOAMEC_BACKEND.user?.user_metadata?.referral_code);
    if (!code) return null;
    const handledKey = `${profile.empresa_id}:${code}`;
    try {
      if (localStorage.getItem(REFERRAL_HANDLED_KEY) === handledKey) return null;
    } catch (_) {}

    try {
      const { data, error } = await client.rpc("vincular_indicacao_empresa", {
        p_codigo: code,
      });
      if (error) {
        console.warn("[BOAMEC] Indique e Ganhe ainda nao disponivel para vincular:", error.message);
        return null;
      }
      const definitive = [
        "vinculada", "ja_vinculada", "empresa_ja_indicada", "codigo_invalido",
        "autoindicacao", "empresa_ja_cliente", "mesmo_documento", "mesmo_email",
      ];
      if (data?.ok || definitive.includes(data?.motivo)) {
        clearStoredReferralCode();
        try { localStorage.setItem(REFERRAL_HANDLED_KEY, handledKey); } catch (_) {}
      }
      return data;
    } catch (error) {
      console.warn("[BOAMEC] Nao foi possivel vincular a indicacao agora:", error);
      return null;
    }
  }

  async function getReferralDashboard() {
    const { data, error } = await client.rpc("obter_painel_indicacao");
    if (error) throw error;
    return data;
  }

  /* ─────────────────────────────────────────────
     3. Estado interno do backend
  ───────────────────────────────────────────── */
  window.BOAMEC_BACKEND = {
    enabled: true,
    client,
    user: null,
    profile: null,
    company: null,
    subscription: null,

    // Auth público
    loginWithEmailPassword,
    requestPasswordReset,
    completePasswordRecovery,
    loginWithGoogle: signInWithGoogle,
    registerAccount,
    logoutUser: signOut,
    loadSession,
    registerCompany,
    getReferralDashboard,
    showOnboarding,
    isSubscriptionValid,

    // Sync de Dados (Fase 2)
    loadAllData,
    syncSaveClient,
    syncSaveMechanic,
    syncSaveProducts,
    syncSaveFinanceMovement,
    syncSaveCashClosing,
    syncListCashClosings,
    syncSaveStockMovement,
    syncListStockMovements,
    syncSaveStockCount,
    syncListStockCounts,
    syncSavePurchaseOrder,
    syncListPurchaseOrders,
    syncSavePayable,
    uploadProductImage,
    syncSaveAppointment,
    syncDeleteAppointment,
    syncSaveOrder,
    syncSavePdvSale,
    syncReceiveOrder,
    syncPayPayable,
    syncPayCommissions,
    syncSaveCompany,
    syncSaveUser,
    listUsers,
    manageUser,
    completeInvite,
    pendingPasswordSetup: authLinkType === "invite" || passwordRecoveryPending,
    passwordRecoveryPending,
    syncSaveBrand,
    syncDeleteClient,
    syncDeleteVehicle,
    syncDeleteMechanic,
    syncDeleteProduct,
    syncCancelOrder
  };

  /* ─────────────────────────────────────────────
     4. Helpers de UI
  ───────────────────────────────────────────── */
  function setLoginMessage(msg) {
    const el = document.getElementById("login-error");
    if (el) el.textContent = msg || "";
  }

  function setLoginFeedback(msg) {
    const el = document.getElementById("login-feedback");
    if (!el) return;
    el.textContent = msg || "";
    el.hidden = !msg;
  }

  // Modos da tela de entrada: login, signup (criar conta), recovery
  // (pedir o link por e-mail) e reset (criar a nova senha ao voltar
  // pelo link). Um unico formulario, campos mostrados conforme o modo.
  function setLoginMode(mode) {
    const form = document.getElementById("login-form");
    const signup = mode === "signup";
    const recovery = mode === "recovery";
    const reset = mode === "reset";
    const show = (id, visible) => {
      const el = document.getElementById(id);
      if (el) el.hidden = !visible;
    };
    if (form) form.dataset.mode = mode;
    const title = document.getElementById("login-title");
    if (title) {
      title.textContent = signup
        ? "Criar sua conta"
        : recovery
          ? "Recuperar sua senha"
          : reset
            ? "Criar nova senha"
            : "Entrar no sistema";
    }
    const help = document.getElementById("login-recovery-help");
    if (help) {
      help.hidden = !(recovery || reset);
      help.textContent = recovery
        ? "Digite o e-mail que você usa para entrar. Vamos enviar um link para esse e-mail. Abra o link e crie uma senha nova."
        : reset
          ? "Escolha uma senha nova com pelo menos 6 caracteres. Depois toque em Salvar nova senha."
          : "";
    }
    show("signup-company-field", signup);
    show("signup-name-field", signup);
    const companyInput = document.getElementById("signup-company");
    const nameInput = document.getElementById("signup-name");
    if (companyInput) companyInput.required = signup;
    if (nameInput) nameInput.required = signup;
    const emailInput = document.getElementById("login-email");
    if (emailInput) {
      emailInput.required = true;
      emailInput.readOnly = reset;
    }
    show("login-password-field", !recovery);
    const passwordInput = document.getElementById("login-password");
    if (passwordInput) {
      passwordInput.required = !recovery;
      passwordInput.autocomplete = signup || reset ? "new-password" : "current-password";
      passwordInput.placeholder = reset ? "Crie uma nova senha" : "Digite sua senha";
      if (recovery || reset) passwordInput.value = "";
    }
    const passwordLabel = document.getElementById("login-password-label");
    if (passwordLabel) passwordLabel.textContent = reset ? "Nova senha" : "Senha";
    show("login-password-confirm-field", reset);
    const confirmInput = document.getElementById("login-password-confirm");
    if (confirmInput) {
      confirmInput.required = reset;
      if (!reset) confirmInput.value = "";
    }
    show("login-forgot-field", mode === "login");
    show("login-remember-field", mode === "login");
    show("login-back", recovery);
    show("login-google", mode === "login");
    show("login-security", mode === "login");
    show("login-register-hint", mode === "login" || signup);
    const toggle = document.getElementById("login-mode-toggle");
    if (toggle) toggle.textContent = signup ? "Já tenho uma conta" : "Crie sua conta";
    const toggleCopy = document.getElementById("login-register-copy");
    if (toggleCopy) toggleCopy.textContent = signup ? "Já tem cadastro?" : "Novo por aqui?";
    const submit = document.querySelector("[data-action='login']");
    if (submit) {
      submit.disabled = false;
      submit.textContent = signup
        ? "Criar conta grátis"
        : recovery
          ? "Enviar link para meu e-mail"
          : reset
            ? "Salvar nova senha"
            : "Entrar";
    }
    const referralBanner = document.getElementById("referral-signup-banner");
    if (referralBanner) referralBanner.hidden = !signup;
    setLoginMessage("");
    setLoginFeedback("");
  }

  function setSignupMode(enabled) {
    setLoginMode(enabled ? "signup" : "login");
  }

  document.getElementById("login-mode-toggle")?.addEventListener("click", () => {
    const form = document.getElementById("login-form");
    setSignupMode(form?.dataset.mode !== "signup");
  });

  document.getElementById("login-forgot")?.addEventListener("click", () => {
    // Reaproveita o e-mail ja digitado: a pessoa so confere e envia.
    setLoginMode("recovery");
    const emailInput = document.getElementById("login-email");
    if (emailInput && !emailInput.value.trim()) emailInput.focus();
    else document.querySelector("[data-action='login']")?.focus();
  });

  document.getElementById("login-back")?.addEventListener("click", () => {
    setLoginMode("login");
    document.getElementById("login-password")?.focus();
  });

  // O submit do formulario e tratado primeiro em app.js (login/cadastro).
  // Nos modos recovery e reset, intercepta na captura para nao tentar
  // entrar com senha vazia nem criar conta.
  document.getElementById("login-form")?.addEventListener("submit", (event) => {
    const mode = event.currentTarget?.dataset.mode;
    if (mode !== "recovery" && mode !== "reset") return;
    event.preventDefault();
    event.stopPropagation();
    if (mode === "recovery") requestPasswordReset();
    else completePasswordRecovery();
  }, true);

  function setLoginLoading(loading) {
    const btn = document.querySelector("[data-action='login']");
    if (!btn) return;
    const mode = document.getElementById("login-form")?.dataset.mode;
    btn.disabled = loading;
    btn.textContent = loading
      ? mode === "signup"
        ? "Criando conta..."
        : mode === "recovery"
          ? "Enviando..."
          : mode === "reset"
            ? "Salvando..."
            : "Entrando..."
      : mode === "signup"
        ? "Criar conta grátis"
        : mode === "recovery"
          ? "Enviar link para meu e-mail"
          : mode === "reset"
            ? "Salvar nova senha"
            : "Entrar";
  }

  function callShowLogin(msg) {
    if (typeof showLogin === "function") showLogin(msg || "");
  }

  function callShowApp() {
    if (typeof showApp === "function") showApp();
  }

  function callSetScreen(screen) {
    if (typeof setScreen === "function") setScreen(screen);
  }

  function callToast(msg) {
    if (typeof toast === "function") toast(msg);
  }

  function callRenderAll() {
    if (typeof renderAll === "function") renderAll();
  }

  /* ─────────────────────────────────────────────
     5. Verificação de assinatura
  ───────────────────────────────────────────── */
  function isSubscriptionValid(subscription) {
    if (!subscription || !["ativo", "trial"].includes(subscription.status) || !subscription.data_fim) return false;
    return new Date(subscription.data_fim) > new Date();
  }

  function trialDaysLeft(subscription) {
    if (!subscription?.data_fim) return 0;
    return Math.max(0, Math.ceil((new Date(subscription.data_fim) - Date.now()) / 86400000));
  }

  /* ─────────────────────────────────────────────
     6. OAuth & Sessions
  ───────────────────────────────────────────── */
  function cleanAuthUrl() {
    const hasTokenInHash = window.location.hash.includes("access_token=");
    const hasCodeInSearch = window.location.search.includes("code=");
    if (hasTokenInHash || hasCodeInSearch) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  // A3: isOAuthCallback() removido junto com storeUrlSession — seu unico
  // chamador era storeUrlSession. O retorno OAuth e detectado por
  // init() e processOAuthCallback().

  // A3: readOAuthTokensFromUrl/storeUrlSession removidos — nao tinham
  // chamadores. O Supabase processa o #access_token da URL sozinho e
  // dispara onAuthStateChange (SIGNED_IN); processOAuthCallback() e o
  // unico caminho manual restante.

  /* ─────────────────────────────────────────────
     7. Perfil e Empresa
  ───────────────────────────────────────────── */
  // M9: erros de empresa/assinatura sao verificados e propagados com
  // mensagem especifica, em vez de seguir com company/subscription null
  // em silencio (antes, uma falha de rede no fetch da empresa virava um
  // login "ok" sem empresa). Perfil ausente (PGRST116) continua sendo
  // "sem perfil" -> onboarding; qualquer outro erro vem em `error` e o
  // chamador mostra a mensagem em vez de prosseguir.
  async function fetchProfileAndCompany(userId) {
    const { data: profile, error: profileError } = await client
      .from("usuarios")
      .select("*")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      if (profileError && profileError.code !== "PGRST116") {
        console.error("[BOAMEC] Erro ao carregar perfil:", profileError);
        return { profile: null, company: null, subscription: null, error: "Não foi possível carregar seu perfil. Verifique a conexão e tente novamente." };
      }
      console.warn("[BOAMEC] Perfil não encontrado para uid:", userId, profileError);
      return { profile: null, company: null, subscription: null };
    }

    if (profile.status !== "ativo") {
      return {
        profile,
        company: null,
        subscription: null,
        error: "Seu acesso foi desativado. Procure o administrador da empresa.",
      };
    }

    const [{ data: company, error: companyError }, { data: subscriptions, error: subsError }] = await Promise.all([
      client.from("empresas").select("*").eq("id", profile.empresa_id).single(),
      client.from("assinaturas").select("*").eq("empresa_id", profile.empresa_id).order("data_fim", { ascending: false }).limit(1),
    ]);

    if (companyError || !company) {
      console.error("[BOAMEC] Erro ao carregar empresa:", companyError);
      return { profile, company: null, subscription: null, error: "Não foi possível carregar os dados da empresa. Verifique a conexão e tente novamente." };
    }

    if (subsError) {
      console.error("[BOAMEC] Erro ao carregar assinatura:", subsError);
      return { profile, company, subscription: null, error: "Não foi possível verificar a assinatura da empresa. Verifique a conexão e tente novamente." };
    }

    const subscription = subscriptions?.[0] || null;

    return { profile, company, subscription };
  }

  async function applyProfileToAppState(profile, company, subscription) {
    if (!profile) return;

    const permissions = normalizePermissions(profile);

    window.BOAMEC_BACKEND.profile = profile;
    window.BOAMEC_BACKEND.company = company;
    window.BOAMEC_BACKEND.subscription = subscription;

    const _referralPromise = linkReferralIfNeeded(profile).catch(()=>{});

    // C9: troca de conta nao pode vazar dados. Zera todas as listas antes de
    // carregar os dados da nova empresa: loadAllData so substituia listas
    // com dados, e uma empresa vazia herdava os dados da conta anterior.
    state.clients = [];
    state.mechanics = [];
    state.products = [];
    state.appointments = [];
    state.orders = [];
    state.payables = [];
    state.commissions = [];

    state.currentUserId = profile.id;
    state.users = [mapUserProfile(profile)];

    // Quem pode gerenciar usuarios ve a lista real da empresa. Os
    // demais perfis recebem somente o proprio registro, como a RLS
    // tambem determina no banco.
    // Lista de usuarios, registro de acesso e indicacao em paralelo,
    // sem bloquear a abertura um atras do outro.
    const _extras = [];
    if (canManageUsers(profile)) {
      _extras.push(listUsers().then(companyUsers=>{ if (companyUsers.length) state.users = companyUsers; }).catch(error=>{ console.warn("[BOAMEC] Não foi possível carregar a lista de usuários:", error); }));
    }
    if (!window.BOAMEC_BACKEND.pendingPasswordSetup) {
      _extras.push(Promise.resolve(registerUserAccess(profile)).catch(()=>{}));
    }
    _extras.push(_referralPromise);
    await Promise.all(_extras);

    if (company) {
      state.brand.name = company.nome_fantasia || "BOAMEC";
      state.brand.primary = company.cor_primaria || "#5368e8";
      state.brand.logo = company.logo_url || state.brand.logo || "";
      state.company.legalName = company.razao_social || "";
      state.company.tradeName = company.nome_fantasia || "BOAMEC";
      // Config da empresa: tipo PJ/PF (derivado do CPF quando nao gravado),
      // documentos, endereco estruturado, contato, logo e PIX.
      state.company.personType = company.tipo_pessoa || (company.cpf ? "PF" : "PJ");
      state.company.cnpj = company.cnpj || "";
      state.company.cpf = company.cpf || "";
      state.company.stateRegistration = company.inscricao_estadual || "";
      state.company.phone = company.telefone || "";
      state.company.whatsapp = company.whatsapp || "";
      state.company.email = company.email || "";
      state.company.address = company.endereco || "";
      state.company.street = company.logradouro || "";
      state.company.number = company.numero || "";
      state.company.complement = company.complemento || "";
      state.company.district = company.bairro || "";
      state.company.city = company.cidade || "";
      state.company.state = company.estado || "";
      state.company.zip = company.cep || "";
      state.company.logo = company.logo_url || "";
      state.company.pixKey = company.chave_pix || "";
      state.company.pixKeyType = company.tipo_chave_pix || "";
      state.company.paymentMethods = Array.isArray(company.formas_pagamento) && company.formas_pagamento.length
        ? company.formas_pagamento
        : ["Pix", "Dinheiro", "Cartao de debito", "Cartao de credito"];
    }

    if (subscription) {
      state.security.trialStartedAt = subscription.data_inicio || new Date().toISOString();
      state.security.trialDays = Math.max(1, trialDaysLeft(subscription));
    }

    if (typeof saveState === "function") saveState();

    // Mantém o login após atualizar a página: grava a mesma chave de sessão
    // que app.js lê em init()/readSession() ("oficina-premium-session").
    // Antes, só o login local gravava essa chave; o login via Supabase não
    // gravava, então todo refresh caía na tela de login mesmo com
    // "Manter conectado" marcado. O logout já remove essa chave em signOut().
    // M19: com "Manter conectado" desmarcado, a chave vai para o
    // sessionStorage (morre ao fechar a aba) em vez do localStorage —
    // antes, este trecho gravava sempre no localStorage e anulava o
    // checkbox. Sem preferencia registrada (ex.: OAuth), vale a
    // preferencia salva; o padrao e manter conectado.
    const remember = window.BOAMEC_BACKEND.rememberMe ?? readRememberPref();
    window.BOAMEC_BACKEND.rememberMe = remember;
    try {
      const store = remember ? localStorage : sessionStorage;
      store.setItem(
        "oficina-premium-session",
        JSON.stringify({ userId: profile.id, loggedAt: new Date().toISOString() })
      );
      (remember ? sessionStorage : localStorage).removeItem("oficina-premium-session");
    } catch (_) {}

    // Carrega dados da empresa do Supabase. A3: aguardado pelo chamador
    // antes de mostrar o app — antes a Home abria vazia e os dados
    // chegavam depois.
    await loadAllData();
  }

  // M20: bloqueio padrao nos tres caminhos de login — mensagem na tela de
  // login + signOut, sem redirecionamento silencioso para /planos (que
  // deixava o usuario em loop). Distingue "sem assinatura" de "expirada".
  // A mensagem e guardada em _pendingLoginMessage para o SIGNED_OUT nao
  // apaga-la ao limpar a tela (ver secao 10).
  let _pendingLoginMessage = "";
  function subscriptionExpiryLabel(subscription) {
    if (!subscription?.data_fim) return "";
    try {
      return new Date(subscription.data_fim).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
    } catch (_) { return ""; }
  }
  async function checkSubscriptionBlock(subscription) {
    if (isSubscriptionValid(subscription)) return true;
    const expiry = subscriptionExpiryLabel(subscription);
    const msg = !subscription
      ? "Sua empresa ainda nao possui uma assinatura ativa. Escolha um plano para continuar usando o sistema."
      : `Sua assinatura expirou${expiry ? ` em ${expiry}` : ""}. Renove para continuar usando o sistema.`;
    _pendingLoginMessage = msg;
    try { await client.auth.signOut(); } catch (_) {}
    callShowLogin(msg);
    return false;
  }

  /* ─────────────────────────────────────────────
     8. Auth Handlers
  ───────────────────────────────────────────── */
  async function loginWithEmailPassword(email, password) {
    // M19: le "Manter conectado" antes de autenticar e ajusta o cliente
    // (persistSession) e a preferencia salva de acordo com ele.
    const remember = document.getElementById("login-remember")?.checked !== false;
    window.BOAMEC_BACKEND.rememberMe = remember;
    try { localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0"); } catch (_) {}
    ensureClientMatchesRemember(remember);
    setLoginLoading(true);
    setLoginMessage("");

    try {
      const { data: authData, error: authError } = await client.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (authError || !authData?.user) {
        console.error("[BOAMEC] Detalhes do erro de login do Supabase:", authError);
        setLoginLoading(false);
        const msg = authError?.message || "Erro desconhecido";
        if (msg.toLowerCase().includes("invalid") || msg.toLowerCase().includes("credentials")) {
          setLoginMessage(`E-mail ou senha incorretos. Verifique seus dados. (${msg})`);
        } else {
          setLoginMessage(`Erro ao entrar: ${msg}`);
        }
        return false;
      }

      window.BOAMEC_BACKEND.user = authData.user;

      const { profile, company, subscription, error } = await fetchProfileAndCompany(authData.user.id);

      // M9: erro de empresa/assinatura e mostrado, nao ignorado.
      if (error) {
        setLoginLoading(false);
        setLoginMessage(error);
        return false;
      }

      if (!profile) {
        setLoginLoading(false);
        showOnboarding();
        return false;
      }

      if (!(await checkSubscriptionBlock(subscription))) {
        setLoginLoading(false);
        return false;
      }

      await applyProfileToAppState(profile, company, subscription);
      setLoginLoading(false);

      callShowApp();
      callSetScreen("home");
      callToast(`Bem-vindo, ${profile.nome}!`);
      return true;

    } catch (err) {
      console.error("[BOAMEC] Erro inesperado no login:", err);
      setLoginLoading(false);
      setLoginMessage("Erro inesperado. Tente novamente.");
      return false;
    }
  }

  async function registerAccount() {
    const submit = document.querySelector("[data-action='login']");
    const email = document.getElementById("login-email")?.value.trim().toLowerCase() || "";
    const password = document.getElementById("login-password")?.value || "";
    const nome_fantasia = document.getElementById("signup-company")?.value.trim() || "";
    const nome = document.getElementById("signup-name")?.value.trim() || "";

    setLoginMessage("");
    if (submit) {
      submit.disabled = true;
      submit.textContent = "Criando conta...";
    }

    try {
      const referralCode = readStoredReferralCode();
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: referralCode
            ? `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`
            : window.location.origin,
          data: { nome_fantasia, nome, referral_code: referralCode || null },
        },
      });

      if (error) {
        const detail = (error.message || "").toLowerCase();
        if (detail.includes("already registered") || detail.includes("already been registered")) {
          setLoginMessage("Não foi possível criar a conta com esses dados. Verifique o e-mail ou tente entrar.");
        } else if (detail.includes("password") || detail.includes("weak")) {
          setLoginMessage("A senha não atende aos requisitos. Escolha uma senha mais forte e tente novamente.");
        } else if (error.status === 429) {
          setLoginMessage("Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.");
        } else {
          console.error("[BOAMEC] Falha inesperada no cadastro:", error);
          setLoginMessage("Não foi possível concluir o cadastro agora. Tente novamente mais tarde.");
        }
        return false;
      }

      if (data.session && data.user) {
        await loadSession();
      } else {
        setLoginMessage("Cadastro iniciado. Verifique seu e-mail e confirme o endereço para acessar o painel.");
      }
      return true;
    } catch (error) {
      console.error("[BOAMEC] Erro inesperado no cadastro:", error);
      setLoginMessage("Ocorreu um erro inesperado ao criar sua conta. Tente novamente.");
      return false;
    } finally {
      if (submit) {
        submit.disabled = false;
        submit.textContent = document.getElementById("login-form")?.dataset.mode === "signup" ? "Criar conta grátis" : "Entrar";
      }
    }
  }

  // Pedido do link de recuperacao. A resposta e neutra de proposito:
  // nao revela se o e-mail tem conta ou nao. So o limite de envio e a
  // falta de conexao sao avisados, porque a pessoa precisa saber que
  // o pedido nao saiu.
  let _resetCooldownTimer = null;
  async function requestPasswordReset() {
    const emailInput = document.getElementById("login-email");
    const email = emailInput?.value.trim().toLowerCase() || "";
    setLoginMessage("");
    setLoginFeedback("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setLoginMessage("Digite seu e-mail completo, por exemplo voce@oficina.com.");
      emailInput?.focus();
      return false;
    }
    setLoginLoading(true);
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: PASSWORD_RECOVERY_REDIRECT,
      });
      if (error) {
        const detail = String(error.message || "").toLowerCase();
        const code = String(error.code || "").toLowerCase();
        if (error.status === 429 || code.includes("rate") || detail.includes("rate limit") || detail.includes("too many")) {
          setLoginMessage("Muitos pedidos de recuperação em pouco tempo. Aguarde alguns minutos e tente de novo. Se continuar, fale com o suporte da BOAMEC.");
          setLoginLoading(false);
          return false;
        }
        if (/fetch|network|offline|failed to fetch/i.test(detail)) {
          setLoginMessage("Sem conexão com o servidor. Verifique sua internet e tente de novo.");
          setLoginLoading(false);
          return false;
        }
        // Qualquer outro erro recebe a mesma resposta neutra, para nao
        // revelar se o e-mail existe. O detalhe fica no console.
        console.warn("[BOAMEC] Pedido de recuperação retornou erro:", error);
      }
      setLoginFeedback("Se esse e-mail tiver uma conta no BOAMEC, enviamos um link para criar uma senha nova. Confira sua caixa de entrada e também o spam ou lixo eletrônico. O link vale por pouco tempo.");
      // Trava o botao por 60 segundos para evitar pedidos repetidos,
      // que esgotam o limite de e-mails do Supabase.
      const submit = document.querySelector("[data-action='login']");
      let seconds = 60;
      if (submit) {
        submit.disabled = true;
        submit.textContent = `Aguarde ${seconds} segundos para pedir outro link`;
      }
      if (_resetCooldownTimer) clearInterval(_resetCooldownTimer);
      _resetCooldownTimer = setInterval(() => {
        seconds -= 1;
        if (seconds <= 0) {
          clearInterval(_resetCooldownTimer);
          _resetCooldownTimer = null;
          setLoginLoading(false);
          return;
        }
        if (submit) submit.textContent = `Aguarde ${seconds} segundos para pedir outro link`;
      }, 1000);
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro inesperado no pedido de recuperação:", err);
      setLoginLoading(false);
      setLoginMessage("Não foi possível pedir a recuperação agora. Verifique sua internet e tente de novo.");
      return false;
    }
  }

  function passwordUpdateErrorMessage(error) {
    const detail = String(error?.message || "").toLowerCase();
    const code = String(error?.code || "").toLowerCase();
    if (code.includes("same_password") || detail.includes("different from the old") || detail.includes("should be different")) {
      return "A nova senha precisa ser diferente da senha atual. Escolha outra senha.";
    }
    if (detail.includes("password") || detail.includes("weak")) {
      return "A senha não atende aos requisitos. Escolha uma senha mais forte, com pelo menos 6 caracteres.";
    }
    if (/fetch|network|offline|failed to fetch/i.test(detail)) {
      return "Sem conexão com o servidor. Verifique sua internet e tente de novo.";
    }
    return "Não foi possível salvar a nova senha agora. Tente de novo. Se o link tiver vencido, volte e peça um link novo em Esqueceu a senha.";
  }

  // Volta pelo link do e-mail: mostra a tela de nova senha na propria
  // tela de entrada, antes de abrir o sistema ou conferir assinatura.
  function showResetPasswordForm(email) {
    setPasswordRecoveryPending(true);
    if (typeof showLogin === "function") showLogin("");
    setLoginMode("reset");
    const emailInput = document.getElementById("login-email");
    if (emailInput && email) emailInput.value = email;
    cleanAuthUrl();
    document.getElementById("login-password")?.focus();
  }

  async function completePasswordRecovery() {
    const password = document.getElementById("login-password")?.value || "";
    const confirmation = document.getElementById("login-password-confirm")?.value || "";
    setLoginMessage("");
    setLoginFeedback("");
    if (password.length < 6) {
      setLoginMessage("A nova senha precisa ter pelo menos 6 caracteres.");
      document.getElementById("login-password")?.focus();
      return false;
    }
    if (password !== confirmation) {
      setLoginMessage("As senhas não conferem. Digite a mesma senha nos dois campos.");
      document.getElementById("login-password-confirm")?.focus();
      return false;
    }
    setLoginLoading(true);
    try {
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData?.session?.user) {
        setPasswordRecoveryPending(false);
        setLoginMode("recovery");
        setLoginMessage("Este link de recuperação venceu ou já foi usado. Peça um link novo aqui.");
        return false;
      }
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        setLoginLoading(false);
        setLoginMessage(passwordUpdateErrorMessage(error));
        return false;
      }
      setPasswordRecoveryPending(false);
      window.BOAMEC_BACKEND.pendingPasswordSetup = false;
      cleanAuthUrl();
      setLoginMode("login");
      setLoginFeedback("Senha alterada com sucesso. Entrando no sistema...");
      // Agora sim segue o caminho normal: perfil, empresa e assinatura.
      _sessionInitialized = false;
      const entered = await loadSession();
      if (entered) callToast("Senha alterada com sucesso.");
      return entered;
    } catch (err) {
      console.error("[BOAMEC] Erro inesperado ao salvar nova senha:", err);
      setLoginLoading(false);
      setLoginMessage("Não foi possível salvar a nova senha agora. Verifique sua internet e tente de novo.");
      return false;
    }
  }

  async function signInWithGoogle() {
    // M19: o OAuth tambem respeita "Manter conectado" — o cliente
    // precisa ser recriado antes do redirect, senao a sessao de retorno
    // seria persistida mesmo com o checkbox desmarcado.
    const remember = document.getElementById("login-remember")?.checked !== false;
    window.BOAMEC_BACKEND.rememberMe = remember;
    try { localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0"); } catch (_) {}
    ensureClientMatchesRemember(remember);
    const referralCode = readStoredReferralCode();
    callShowLogin("Abrindo login com Google...");

    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: referralCode
            ? `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`
            : window.location.origin,
          queryParams: { prompt: "select_account" },
        },
      });

      if (error) {
        console.error("[BOAMEC] Falha no login com Google:", error);
        callShowLogin(`Não foi possível autenticar com o Google: ${error.message}`);
      }
    } catch (error) {
      console.error("[BOAMEC] Erro inesperado no login com Google:", error);
      callShowLogin(`Não foi possível autenticar com o Google: ${error?.message || "erro inesperado"}`);
    }
  }

  // C9: ao sair, apaga todo o estado local da empresa anterior para a
  // proxima conta nao herdar clientes, OS, agenda e financeiro.
  function clearLocalAppState() {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem("oficina-premium-session");
      // STORE_KEY de app.js ("boamec-production-state-v3").
      localStorage.removeItem("boamec-production-state-v3");
    }
    // M19: a chave tambem pode estar no sessionStorage ("Manter
    // conectado" desmarcado).
    try { sessionStorage.removeItem("oficina-premium-session"); } catch (_) {}
    if (typeof state !== "undefined" && state) {
      state.clients = [];
      state.mechanics = [];
      state.products = [];
      state.appointments = [];
      state.orders = [];
      state.payables = [];
      state.commissions = [];
      state.currentUserId = "";
      state.users = [];
    }
  }

  async function signOut() {
    try {
      await client.auth.signOut();
    } catch (err) {
      console.warn("[BOAMEC] Erro no signOut:", err);
    }

    window.BOAMEC_BACKEND.user = null;
    window.BOAMEC_BACKEND.profile = null;
    window.BOAMEC_BACKEND.company = null;
    window.BOAMEC_BACKEND.subscription = null;

    clearLocalAppState();

    callShowLogin("Sessão encerrada com segurança.");
  }

  async function loadSession() {
    // 1. Permite que o cliente Supabase leia a sessão da URL (#access_token=...) e do localStorage
    let sessionData, sessionError;
    try {
      ({ data: sessionData, error: sessionError } = await client.auth.getSession());
    } catch (err) {
      sessionError = err;
    }

    if (sessionError) {
      console.error("[BOAMEC] Erro ao obter sessão Supabase:", sessionError);
      cleanAuthUrl();
      // A2: falha de rede nao e "sem sessao" — distingue o erro em vez de
      // expulsar para o login como se nao houvesse sessao.
      const msg = String(sessionError.message || "");
      if (/fetch|network|ERR_|offline|Failed to fetch/i.test(msg)) {
        callShowLogin("Sem conexão com o servidor. Verifique sua internet e recarregue a página.");
        return false;
      }
      callShowLogin(`Erro no Supabase: ${sessionError.message || "Chave anon inválida"}.`);
      return false;
    }

    const user = sessionData?.session?.user;

    if (!user) {
      cleanAuthUrl();
      if (authLinkError || passwordRecoveryPending) {
        setPasswordRecoveryPending(false);
        callShowLogin("");
        setLoginMode("recovery");
        setLoginMessage("Este link de recuperação venceu ou já foi usado. Peça um link novo aqui.");
      } else {
        callShowLogin();
      }
      return false;
    }

    // Link de recuperacao: troca a senha antes de perfil e assinatura.
    if (passwordRecoveryPending) {
      window.BOAMEC_BACKEND.user = user;
      showResetPasswordForm(user.email || "");
      return false;
    }

    // Limpa os tokens da URL (#access_token=...) somente após a sessão ser validada
    cleanAuthUrl();

    window.BOAMEC_BACKEND.user = user;

    // 2. Busca perfil do usuário no banco de dados
    const { profile, company, subscription, error } = await fetchProfileAndCompany(user.id);

    // M9: erro de empresa/assinatura e mostrado, nao ignorado.
    if (error) {
      cleanAuthUrl();
      callShowLogin(error);
      return false;
    }

    if (!profile) {
      // Usuário autenticado pelo Google, mas sem oficina cadastrada -> Exibe Onboarding!
      showOnboarding();
      return false;
    }

    if (!(await checkSubscriptionBlock(subscription))) return false;

    await applyProfileToAppState(profile, company, subscription);

    callShowApp();
    callSetScreen("home");
    return true;
  }

  async function registerCompany({ nomFantasia, razaoSocial, telefone, cnpj, nomeUsuario }) {
    const btn = document.getElementById("onboarding-submit");
    if (btn) { btn.disabled = true; btn.textContent = "Criando sua conta..."; }

    const errEl = document.getElementById("onboarding-error");
    if (errEl) errEl.textContent = "";

    const user = window.BOAMEC_BACKEND.user;
    if (!user) {
      if (errEl) errEl.textContent = "Sessão não encontrada. Tente entrar novamente.";
      if (btn) { btn.disabled = false; btn.textContent = "Criar minha oficina"; }
      return false;
    }

    try {
      // M7: idempotencia — se o usuario ja tem empresa (ex.: retry apos
      // a RPC ter criado a empresa, ou segundo clique), nao cria outra:
      // carrega o perfil existente e entra direto no app.
      const existing = await fetchProfileAndCompany(user.id);
      if (existing.error) throw new Error(existing.error);
      if (existing.profile) {
        await applyProfileToAppState(existing.profile, existing.company, existing.subscription);
        hideOnboarding();
        callShowApp();
        callSetScreen("home");
        return true;
      }

      let companyId = null;

      // 1. Tenta via RPC primeiro
      try {
        const { data, error } = await client.rpc("criar_empresa_trial", {
          p_nome_fantasia: nomFantasia,
          p_razao_social: razaoSocial || null,
          p_cnpj: cnpj || null,
          p_telefone: telefone || null,
          p_usuario_nome: nomeUsuario || null,
        });
        if (!error && data) companyId = data;
        else if (error) {
          // M7: a RPC recusa usuario ja vinculado — nao e falha para
          // cair no fallback (que duplicaria a empresa): busca o perfil
          // criado pela tentativa anterior e segue com ele.
          if (/vinculado/i.test(error.message || "")) {
            const again = await fetchProfileAndCompany(user.id);
            if (again.profile?.empresa_id) companyId = again.profile.empresa_id;
            else console.warn("[BOAMEC] RPC recusou usuario ja vinculado, mas nenhum perfil foi encontrado:", error.message);
          } else console.warn("[BOAMEC] RPC criar_empresa_trial indisponível, usando fallback direto:", error.message);
        }
      } catch (rpcErr) {
        console.warn("[BOAMEC] Erro na RPC, aplicando fallback:", rpcErr);
      }

      // 2. Fallback direto se a RPC não retornou ID
      if (!companyId) {
        const { data: newComp, error: compErr } = await client
          .from("empresas")
          .insert({
            nome_fantasia: nomFantasia,
            razao_social: razaoSocial || null,
            cnpj: cnpj || null,
            telefone: telefone || null,
            email: user.email || null,
            plano: "trial",
            status: "trial",
            data_vencimento: new Date(Date.now() + 30 * 86400000).toISOString(),
            criado_por: user.id
          })
          .select("id")
          .single();

        if (compErr || !newComp) {
          throw new Error(compErr?.message || "Não foi possível cadastrar a empresa no banco.");
        }
        companyId = newComp.id;

        const userName = nomeUsuario || user.user_metadata?.full_name || user.user_metadata?.name || (user.email ? user.email.split("@")[0] : "Administrador");

        const { error: userErr } = await client
          .from("usuarios")
          .insert({
            id: user.id,
            empresa_id: companyId,
            nome: userName,
            email: user.email || "",
            cargo: "Administrador",
            permissoes: [...ALL_PERMISSIONS],
            status: "ativo",
            criado_por: user.id
          });

        if (userErr && !userErr.message.includes("duplicate")) {
          throw new Error(userErr.message || "Erro ao criar perfil de usuário.");
        }

        // M7: o erro do insert da assinatura passa a ser verificado —
        // antes era ignorado e a empresa nascia sem trial valido.
        const { error: assErr } = await client
          .from("assinaturas")
          .insert({
            empresa_id: companyId,
            plano: "trial",
            status: "trial",
            data_inicio: new Date().toISOString(),
            data_fim: new Date(Date.now() + 30 * 86400000).toISOString()
          });
        if (assErr) throw new Error(assErr.message || "Não foi possível criar a assinatura trial.");
      }

      const { profile, company, subscription } = await fetchProfileAndCompany(user.id);

      if (!profile) {
        if (errEl) errEl.textContent = "Empresa registrada, recarregue a página para acessar o painel.";
        if (btn) { btn.disabled = false; btn.textContent = "Criar minha oficina"; }
        return false;
      }

      await applyProfileToAppState(profile, company, subscription);
      hideOnboarding();
      callShowApp();
      callSetScreen("home");
      callToast(`Bem-vindo à BOAMEC, ${profile.nome}! Sua oficina foi criada com sucesso.`);
      return true;

    } catch (err) {
      console.error("[BOAMEC] Erro inesperado ao registrar empresa:", err);
      if (errEl) errEl.textContent = `Erro: ${err.message || "Tente novamente."}`;
      if (btn) { btn.disabled = false; btn.textContent = "Criar minha oficina"; }
      return false;
    }
  }

  function showOnboarding() {
    document.body.classList.remove("login-active");
    document.body.classList.add("onboarding-active");

    const screen = document.getElementById("onboarding-screen");
    if (screen) screen.style.display = "flex";

    // Preenche nome do usuário vindo do Google OAuth (metadata)
    const user = window.BOAMEC_BACKEND.user;
    if (user) {
      const googleName = user.user_metadata?.full_name || user.user_metadata?.name || "";
      const userInput = document.getElementById("onboarding-user-name");
      if (userInput && googleName && !userInput.value) {
        userInput.value = googleName;
      }
    }
  }

  function hideOnboarding() {
    document.body.classList.remove("onboarding-active");
    const screen = document.getElementById("onboarding-screen");
    if (screen) screen.style.display = "none";
  }

  function bindOnboardingEvents() {
    const form = document.getElementById("onboarding-form");
    if (!form) return;

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nomFantasia = document.getElementById("onboarding-name")?.value?.trim();
      const razaoSocial = document.getElementById("onboarding-legal-name")?.value?.trim();
      const telefone = document.getElementById("onboarding-phone")?.value?.trim();
      const cnpj = document.getElementById("onboarding-cnpj")?.value?.trim();
      const nomeUsuario = document.getElementById("onboarding-user-name")?.value?.trim();

      if (!nomFantasia) {
        const errEl = document.getElementById("onboarding-error");
        if (errEl) errEl.textContent = "Informe o nome da oficina para continuar.";
        return;
      }

      await registerCompany({ nomFantasia, razaoSocial, telefone, cnpj, nomeUsuario });
    });
  }

  /* ─────────────────────────────────────────────
     9. SINCRONIZAÇÃO DE DADOS (Fase 2)
  ───────────────────────────────────────────── */

  function getEmpresaId() {
    return window.BOAMEC_BACKEND.company?.id || window.BOAMEC_BACKEND.profile?.empresa_id;
  }

  // B11: a chave de status canonica vive em app.js (statusKeyFromStatus);
  // o fallback local abaixo e identico e so vale se app.js nao a expos.
  // Lista de situacoes do AutoGest (migration 202612100008).
  function statusKeyOf(status) {
    if (typeof window.statusKeyFromStatus === "function") return window.statusKeyFromStatus(status);
    const s = String(status || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (s.includes("cancel")) return "cancelled";
    if (s.includes("pag")) return "paid";
    if (s.includes("concl") || s.includes("finaliz") || s.includes("pront") || s.includes("entregue")) return "done";
    if (s.includes("andamento") || s.includes("diagnost") || s.includes("execucao") || s.includes("agendado") || s.includes("check") || s.includes("pausad")) return "progress";
    if (s.includes("pendente") || s.includes("orcamento")) return "pending";
    return "open";
  }

  // B17: construcao da linha de ordens_servico compartilhada entre
  // syncSaveOrder (OS do wizard) e syncSavePdvSale (venda de balcao) —
  // antes cada um montava o insert/upsert com as mesmas colunas. As
  // datas so vao quando informadas: no upsert da OS do wizard elas nao
  // existem e nao podem zerar a finalizacao/pagamento ja registrados.
  function buildOrdemServicoRow(empresaId, f) {
    const row = {
      empresa_id: empresaId,
      numero: f.numero,
      cliente_nome: f.cliente_nome,
      telefone: f.telefone || "",
      veiculo: f.veiculo || "",
      placa: f.placa || "",
      cor: f.cor || "",
      km: f.km != null && f.km !== "" ? Number(f.km) || null : null,
      relato_cliente: f.relato_cliente || "",
      status: f.status || "Aberta",
      valor_mao_obra: Number(f.valor_mao_obra || 0),
      valor_pecas: Number(f.valor_pecas || 0),
      valor_desconto: Number(f.valor_desconto || 0),
      valor_total: Number(f.valor_total || 0),
      pago: Boolean(f.pago),
      forma_pagamento: f.forma_pagamento || null
    };
    // Diagnostico so vai na linha quando preenchido — antes da migration
    // 0009 a coluna nao existe e o upsert falharia.
    if (f.diagnostico) row.diagnostico = f.diagnostico;
    if (f.data_finalizacao) row.data_finalizacao = f.data_finalizacao;
    if (f.data_pagamento) row.data_pagamento = f.data_pagamento;
    return row;
  }

  // A3: single-flight — chamadas simultaneas (loadSession +
  // onAuthStateChange + processOAuthCallback) compartilham a mesma carga
  // em vez de disparar 3 cargas concorrentes sobre o mesmo estado.
  let _loadAllDataPromise = null;
  function loadAllData() {
    if (_loadAllDataPromise) return _loadAllDataPromise;
    _loadAllDataPromise = loadAllDataInternal().finally(() => { _loadAllDataPromise = null; });
    return _loadAllDataPromise;
  }

  async function loadAllDataInternal() {
    const empresaId = getEmpresaId();
    if (!empresaId) return;

    try {
      // Consultas em paralelo: antes eram 7 idas sequenciais ao servidor
      // e a tela so abria depois da ultima. Agora vale o tempo da mais lenta.
      const [
        { data: clientsData }, { data: mecsData }, { data: prodsData },
        { data: apptsData }, { data: osData }, { data: finData }, { data: comsData },
      ] = await Promise.all([
        client.from("clientes").select("*, veiculos(*)").eq("empresa_id", empresaId).limit(1000),
        client.from("mecanicos").select("*").eq("empresa_id", empresaId).limit(1000),
        client.from("produtos").select("*").eq("empresa_id", empresaId).limit(1000),
        client.from("agenda").select("*").eq("empresa_id", empresaId).limit(1000),
        client.from("ordens_servico").select("*, os_itens(*)").eq("empresa_id", empresaId).order("numero", { ascending: false }).limit(1000),
        client.from("financeiro_movimentacoes").select("*").eq("empresa_id", empresaId).eq("tipo", "pagar").limit(1000),
        client.from("comissoes").select("*, ordens_servico(numero)").eq("empresa_id", empresaId).limit(1000),
      ]);
      // 1. Clientes & Veículos
      if (clientsData && clientsData.length > 0) {
        state.clients = clientsData.map(c => ({
          id: c.id,
          name: c.nome,
          phones: c.telefones || [],
          address: c.endereco || "",
          vehicles: (c.veiculos || []).map(v => ({
            id: v.id,
            name: v.modelo,
            plate: v.placa,
            color: v.cor || ""
          }))
        }));
      } else { state.clients = []; }

      // 2. Mecânicos
      if (mecsData && mecsData.length > 0) {
        state.mechanics = mecsData.map(m => ({
          id: m.id,
          name: m.nome,
          phone: m.telefone || "",
          commissionPercent: Number(m.percentual_comissao || 0)
        }));
      } else { state.mechanics = []; }

      // 3. Produtos
      if (prodsData && prodsData.length > 0) {
        state.products = prodsData.map(mapearProdutoDoBanco);
      } else { state.products = []; }

      // 4. Agenda
      if (apptsData && apptsData.length > 0) {
        state.appointments = apptsData.map(a => ({
          id: a.id,
          client: a.cliente_nome,
          phone: a.telefone || "",
          vehicle: a.veiculo || "",
          plate: a.placa || "",
          color: a.cor || "",
          date: a.data_agendada,
          time: a.hora_agendada ? String(a.hora_agendada).slice(0, 5) : "08:00",
          mechanic: a.mecanico_nome || "",
          service: a.servico_previsto || ""
        }));
      } else { state.appointments = []; }

      // 5. Ordens de Serviço & Itens
      if (osData && osData.length > 0) {
        let maxSeq = 0;
        state.orders = osData.map(o => {
          const num = Number(o.numero);
          if (num > maxSeq) maxSeq = num;
          const osIdStr = String(num).padStart(4, "0");

          // M2: quantidade e valor unitario passam a ser carregados —
          // antes o load ignorava a quantidade e o save gravava 1.
          // `value` e o total da linha (quantidade * valor_unitario).
          // B7: o item carregado mantem o mesmo esquema do item salvo
          // (productId/productCode unicos) — antes o load descartava o
          // produto e a peca recarregada perdia o vinculo com o cadastro
          // (a baixa de estoque de M16 so valia no save). Nao ha campos
          // legados id+partId / code+partCode no codigo para remover; o
          // produto e UUID do Supabase, nao numerico.
          const mapItem = i => {
            const qty = Number(i.quantidade || 1);
            const unit = Number(i.valor_unitario || 0);
            const lineTotal = Number(i.valor_total);
            const productId = i.produto_id || null;
            const productCode = productId
              ? (state.products.find(p => String(p.id) === String(productId))?.code || "")
              : "";
            return { name: i.descricao, quantity: qty, unitValue: unit, value: Number.isFinite(lineTotal) ? lineTotal : qty * unit, productId, productCode };
          };
          const services = (o.os_itens || [])
            .filter(i => i.tipo === "servico")
            .map(mapItem);
          const parts = (o.os_itens || [])
            .filter(i => i.tipo === "peca")
            .map(mapItem);

          const sit = o.status;
          // B11: chave derivada pela funcao canonica (app.js), nao mais
          // pelo mapeamento inline — "Finalizada"/"Cancelada" caiam em
          // "open" aqui.
          const key = statusKeyOf(sit);
          // B10: reconcilia os campos do banco (numero, valor_mao_obra,
          // valor_pecas, valor_desconto, valor_total) com os campos
          // canonicos do app (id/numero, subtotal, discount, value).
          // subtotal = mao de obra + pecas; value cai para
          // subtotal - desconto quando valor_total nao foi mantido.
          const subtotal = Number(o.valor_mao_obra || 0) + Number(o.valor_pecas || 0);
          const discount = Number(o.valor_desconto || 0);
          const totalValue = Number(o.valor_total || 0);
          const value = totalValue || Math.max(0, subtotal - discount);

          return {
            dbId: o.id,
            id: osIdStr,
            numero: num,
            client: o.cliente_nome,
            phone: o.telefone || "",
            plate: o.placa || "",
            vehicle: o.veiculo || "",
            color: o.cor || "",
            mechanic: o.mecanico_nome || "A definir",
            status: sit,
            statusKey: key,
            subtotal,
            value,
            // C7: desconto registrado no recebimento ou no salvamento da OS.
            discount,
            openedAt: o.data_abertura,
            km: o.km ? String(o.km) : "",
            complaint: o.relato_cliente || "",
            diagnosis: o.diagnostico || "",
            paid: Boolean(o.pago),
            paymentMethod: o.forma_pagamento || "Pix",
            paidAt: o.data_pagamento || null,
            services,
            parts
          };
        });
        if (maxSeq > state.sequence) state.sequence = maxSeq;
      } else { state.orders = []; }

      // 6. Contas a Pagar
      if (finData && finData.length > 0) {
        state.payables = finData.map(p => ({
          id: p.id,
          description: p.descricao,
          category: p.categoria || "Geral",
          dueDate: p.vencimento || "",
          value: Number(p.valor || 0),
          paid: p.status === "pago",
          paymentMethod: p.forma_pagamento || "",
          paidAt: p.data_pagamento || null
        }));
      } else { state.payables = []; }

      // 7. Comissões
      if (comsData && comsData.length > 0) {
        state.commissions = comsData.map(c => ({
          id: c.id,
          mechanic: c.mecanico_nome,
          // B6: percentual canonico (percent) junto de mechanic/value —
          // antes o percentual se perdia no load e so existia no banco.
          percent: Number(c.percentual || 0),
          orderId: c.ordens_servico?.numero ? String(c.ordens_servico.numero).padStart(4, "0") : String(c.os_id),
          osDbId: c.os_id,
          value: Number(c.valor || 0),
          paid: Boolean(c.pago),
          paymentMethod: c.forma_pagamento || "",
          paidAt: c.data_pagamento || null
        }));
      } else { state.commissions = []; }

      callRenderAll();
      console.info("[BOAMEC] Dados sincronizados com Supabase com sucesso.");
    } catch (err) {
      console.error("[BOAMEC] Erro ao carregar dados do Supabase:", err);
    }
  }

  // Sync escritas

  // A13: devolve true/false em vez de engolir o erro — o chamador avisa
  // quando o cliente ficou so neste aparelho.
  // M11: placa normalizada (maiuscula, sem espacos) e verificada antes do
  // upsert — antes, o upsert por (empresa_id, placa) movia o veiculo para
  // outro cliente em silencio quando a placa ja existia.
  const normPlateDb = p => String(p || "").trim().toUpperCase();
  async function syncSaveClient(clientObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;

    try {
      const { data: existing, error: findErr } = await client
        .from("clientes")
        .select("id")
        .eq("empresa_id", empresaId)
        .eq("nome", clientObj.name)
        .maybeSingle();
      if (findErr) throw findErr;

      let clientId = existing?.id;

      if (clientId) {
        const { error: updErr } = await client
          .from("clientes")
          .update({
            telefones: clientObj.phones || [],
            endereco: clientObj.address || ""
          })
          .eq("empresa_id", empresaId)
          .eq("id", clientId);
        if (updErr) throw updErr;
      } else {
        const { data: inserted, error: insErr } = await client
          .from("clientes")
          .insert({
            empresa_id: empresaId,
            nome: clientObj.name,
            telefones: clientObj.phones || [],
            endereco: clientObj.address || ""
          })
          .select("id")
          .single();
        if (insErr) throw insErr;
        clientId = inserted?.id;
      }

      // Salva veículos do cliente
      if (clientId && clientObj.vehicles?.length) {
        for (const v of clientObj.vehicles) {
          const plate = normPlateDb(v.plate);
          if (!plate || plate === "SEM PLACA") continue;
          // M11: recusa mover veiculo de outro cliente.
          const { data: owner, error: ownerErr } = await client
            .from("veiculos")
            .select("cliente_id")
            .eq("empresa_id", empresaId)
            .ilike("placa", plate)
            .maybeSingle();
          if (ownerErr) throw ownerErr;
          if (owner && owner.cliente_id !== clientId) {
            console.error("[BOAMEC] Placa ja cadastrada para outro cliente:", plate);
            return false;
          }
          const { error: vehErr } = await client
            .from("veiculos")
            .upsert({
              empresa_id: empresaId,
              cliente_id: clientId,
              placa: plate,
              modelo: v.name,
              cor: v.color || ""
            }, { onConflict: "empresa_id,placa" });
          if (vehErr) throw vehErr;
        }
      }
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao salvar cliente no Supabase:", err);
      return false;
    }
  }

  // A13: devolve true/false em vez de engolir o erro.
  async function syncSaveMechanic(mechanicObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;

    try {
      // Edicao (id do banco) atualiza a mesma linha pelo id, para a
      // renomeacao nao duplicar; novo mecanico usa (empresa_id, nome),
      // que exige a constraint da migration 0010.
      const isDbId = /^[0-9a-f-]{36}$/i.test(String(mechanicObj.id || ""));
      const row = {
        empresa_id: empresaId,
        nome: mechanicObj.name,
        telefone: mechanicObj.phone || "",
        percentual_comissao: mechanicObj.commissionPercent || 20
      };
      const { data, error } = await client.from("mecanicos")
        .upsert(isDbId ? { ...row, id: mechanicObj.id } : row, { onConflict: isDbId ? "id" : "empresa_id,nome" })
        .select("id").single();
      if (error) throw error;
      return data?.id || true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao salvar mecânico no Supabase:", err);
      return false;
    }
  }

  function mapearProdutoDoBanco(p) {
    return {
      id: p.id,
      code: p.codigo,
      name: p.nome,
      description: p.descricao || "",
      stockQty: Number(p.estoque_atual || 0),
      minQty: Number(p.estoque_minimo || 0),
      unit: p.unidade || "UN",
      cost: Number(p.preco_custo || 0),
      price: Number(p.preco_venda || 0),
      status: p.status || "ativo",
      imageUrl: p.imagem_url || ""
    };
  }

  async function uploadProductImage(blob) {
    const empresaId = getEmpresaId();
    if (!empresaId) throw new Error("Empresa não identificada para enviar a foto.");

    const caminho = `${empresaId}/${crypto.randomUUID()}.jpg`;
    const { error } = await client.storage.from("produtos").upload(caminho, blob, {
      contentType: "image/jpeg",
      cacheControl: "31536000"
    });
    if (error) throw error;
    return client.storage.from("produtos").getPublicUrl(caminho).data.publicUrl;
  }

  async function syncSaveProducts(produtos) {
    const empresaId = getEmpresaId();
    const userId = window.BOAMEC_BACKEND.user?.id;
    if (!empresaId || !userId) throw new Error("Sessão expirada. Entre novamente para salvar produtos.");

    const linhas = produtos.map(p => ({
      empresa_id: empresaId,
      criado_por: userId,
      codigo: p.code,
      nome: p.name,
      unidade: "UN",
      estoque_atual: p.stockQty,
      estoque_minimo: Number(p.minQty || 0),
      preco_custo: p.cost,
      preco_venda: p.price,
      status: "ativo",
      imagem_url: p.imageUrl || null
    }));

    const { data, error } = await client
      .from("produtos")
      .upsert(linhas, { onConflict: "empresa_id,codigo" })
      .select("*");
    if (error) throw error;
    return data.map(mapearProdutoDoBanco);
  }

  // C2: registra suprimento/sangria do caixa no financeiro. Suprimento e
  // entrada (tipo "receber"), sangria e saida (tipo "pagar").
  async function syncSaveFinanceMovement(mov) {
    const empresaId = getEmpresaId();
    if (!empresaId) throw new Error("Empresa não identificada para registrar a movimentação.");
    const valor = Math.max(0, Number(mov?.valor || 0));
    if (!valor) throw new Error("Valor da movimentação inválido.");
    const isSupply = mov?.subtipo === "suprimento" || mov?.tipo === "entrada";
    // M17: troco e saida de caixa com descricao propria (nao "sangria").
    const isChange = mov?.subtipo === "troco";
    const label = isSupply ? "Suprimento" : isChange ? "Troco" : "Sangria";
    const { data, error } = await client
      .from("financeiro_movimentacoes")
      .insert({
        empresa_id: empresaId,
        tipo: isSupply ? "receber" : "pagar",
        descricao: `${label} — caixa ${mov?.caixa_codigo || ""}${mov?.observacao ? ` — ${mov.observacao}` : ""}`,
        categoria: "Caixa PDV",
        valor,
        desconto: 0,
        valor_pago: valor,
        forma_pagamento: "Dinheiro",
        status: "pago",
        data_pagamento: new Date().toISOString()
      })
      .select("id")
      .single();
    if (error) throw error;
    return data;
  }

  // A12 (auditoria 2026-12-09): persiste o fechamento de caixa do PDV
  // na tabela caixa_fechamentos (migration 202612090004). Devolve a linha
  // criada ou false em caso de falha (padrao A13) — o chamador mantem o
  // fechamento local e avisa, nunca desfaz o fechamento. Sem unique em
  // (empresa_id, caixa_codigo): o codigo CX e sequencial por aparelho e
  // pode repetir entre aparelhos; a deduplicacao na leitura e por id ou
  // por (caixa_codigo + data_fechamento).
  async function syncSaveCashClosing(closing) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      const { data, error } = await client
        .from("caixa_fechamentos")
        .insert({
          empresa_id: empresaId,
          caixa_codigo: closing?.caixa_codigo || null,
          data_fechamento: closing?.data_fechamento || new Date().toISOString(),
          operador: closing?.operador || "",
          valor_inicial: Number(closing?.valor_inicial || 0),
          valor_final: Number(closing?.valor_final || 0),
          diferenca: Number(closing?.diferenca || 0),
          total_vendas: Number(closing?.total_vendas || 0),
          total_dinheiro: Number(closing?.total_dinheiro || 0),
          total_cartao: Number(closing?.total_cartao || 0),
          total_pix: Number(closing?.total_pix || 0),
          total_sangrias: Number(closing?.total_sangrias || 0),
          total_suprimentos: Number(closing?.total_suprimentos || 0),
          total_troco: Number(closing?.total_troco || 0),
          movimentos: closing?.movimentos || []
        })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    } catch (err) {
      console.error("Falha ao sincronizar fechamento de caixa:", err);
      return false;
    }
  }

  // A12: ultimos fechamentos da empresa para a lista de reimpressao do
  // PDV (inclui fechamentos feitos em outros aparelhos). Devolve [] em
  // caso de falha — o chamador segue com o historico local.
  async function syncListCashClosings(limit = 20) {
    const empresaId = getEmpresaId();
    if (!empresaId) return [];
    try {
      const { data, error } = await client
        .from("caixa_fechamentos")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("data_fechamento", { ascending: false })
        .limit(Math.max(1, Number(limit) || 20));
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (err) {
      console.error("Falha ao listar fechamentos de caixa:", err);
      return [];
    }
  }

  // Produtos (estoque): grava uma movimentacao de estoque na tabela
  // estoque_movimentacoes (migration 202612090005; a tabela ja existia
  // na base, a migration so adiciona produto_codigo/estoque_apos/motivo).
  // Devolve a linha criada ou false (padrao A13) — o chamador mantem a
  // movimentacao local e avisa. Produto so local (id "p...") nao tem
  // linha em produtos, entao o FK produto_id impediria o insert: nesse
  // caso devolve false e a movimentacao fica so local ate o produto ser
  // sincronizado. Nunca lanca excecao.
  async function syncSaveStockMovement(mov) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    const produtoId = String(mov?.produto_id || "");
    if (!UUID_PATTERN.test(produtoId)) return false;
    try {
      const { data, error } = await client
        .from("estoque_movimentacoes")
        .insert({
          empresa_id: empresaId,
          produto_id: produtoId,
          produto_codigo: mov?.produto_codigo || null,
          tipo: mov?.tipo,
          quantidade: Number(mov?.quantidade || 0),
          valor_unitario: Number(mov?.valor_unitario || 0),
          estoque_apos: mov?.estoque_apos == null ? null : Number(mov.estoque_apos),
          motivo: mov?.motivo || null,
          origem: "Produtos",
          observacao: mov?.motivo || null,
          data_movimento: mov?.created_at || new Date().toISOString(),
          criado_por: window.BOAMEC_BACKEND.user?.id || null
        })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    } catch (err) {
      console.error("Falha ao sincronizar movimentacao de estoque:", err);
      return false;
    }
  }

  // Produtos (estoque): ultimas movimentacoes da empresa. Devolve [] em
  // caso de falha — o chamador segue com o historico local.
  async function syncListStockMovements(limit = 50) {
    const empresaId = getEmpresaId();
    if (!empresaId) return [];
    try {
      const { data, error } = await client
        .from("estoque_movimentacoes")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("data_movimento", { ascending: false })
        .limit(Math.max(1, Number(limit) || 50));
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (err) {
      console.error("Falha ao listar movimentacoes de estoque:", err);
      return [];
    }
  }

  // Produtos (estoque): grava um balanco de estoque com seus itens
  // (migration 202612090006). Na primeira vez insere e devolve a linha
  // com o id do servidor (o chamador guarda em count.dbId); depois
  // atualiza o cabecalho e recria os itens. Devolve a linha ou false.
  // Nunca lanca excecao.
  async function syncSaveStockCount(count) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    const itens = (count?.items || []).map((it) => ({
      produto_id: UUID_PATTERN.test(String(it.productId || "")) ? it.productId : null,
      produto_codigo: it.productCode || null,
      produto_nome: it.productName || "",
      estoque_sistema: Number(it.systemQty || 0),
      quantidade_contada: it.countedQty == null ? null : Number(it.countedQty),
      divergencia: Number(it.divergence || 0)
    }));
    try {
      let balancoId = count?.dbId || null;
      if (!balancoId) {
        const { data, error } = await client
          .from("estoque_balancos")
          .insert({
            empresa_id: empresaId,
            titulo: count?.title || "Contagem",
            status: count?.status || "aberta",
            ajustes_aplicados: Boolean(count?.ajustesAplicados),
            criado_por: count?.createdBy || "",
            created_at: count?.createdAt || new Date().toISOString(),
            finalizado_em: count?.finalizedAt || null
          })
          .select("*")
          .single();
        if (error) throw error;
        balancoId = data.id;
      } else {
        const { error } = await client
          .from("estoque_balancos")
          .update({
            titulo: count?.title || "Contagem",
            status: count?.status || "aberta",
            ajustes_aplicados: Boolean(count?.ajustesAplicados),
            finalizado_em: count?.finalizedAt || null
          })
          .eq("id", balancoId)
          .eq("empresa_id", empresaId);
        if (error) throw error;
        const { error: erroApagar } = await client
          .from("estoque_balanco_itens")
          .delete()
          .eq("balanco_id", balancoId);
        if (erroApagar) throw erroApagar;
      }
      if (itens.length) {
        const { error } = await client
          .from("estoque_balanco_itens")
          .insert(itens.map((it) => ({ ...it, balanco_id: balancoId })));
        if (error) throw error;
      }
      const { data, error } = await client
        .from("estoque_balancos")
        .select("*, estoque_balanco_itens(*)")
        .eq("id", balancoId)
        .single();
      if (error) throw error;
      return data;
    } catch (err) {
      console.error("Falha ao sincronizar balanco de estoque:", err);
      return false;
    }
  }

  // Produtos (estoque): ultimos balancos da empresa, com os itens.
  // Devolve [] em caso de falha — o chamador segue com a lista local.
  async function syncListStockCounts(limit = 20) {
    const empresaId = getEmpresaId();
    if (!empresaId) return [];
    try {
      const { data, error } = await client
        .from("estoque_balancos")
        .select("*, estoque_balanco_itens(*)")
        .eq("empresa_id", empresaId)
        .order("created_at", { ascending: false })
        .limit(Math.max(1, Number(limit) || 20));
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (err) {
      console.error("Falha ao listar balancos de estoque:", err);
      return [];
    }
  }

  // Compras: salva (cria ou atualiza) um pedido de compra com os itens.
  // Ids locais (pc...) nao existem no banco: insere e devolve a linha
  // para o chamador adotar o id real. Devolve false em caso de falha.
  async function syncSavePurchaseOrder(po) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    const itens = (po?.items || []).map((it) => ({
      produto_id: UUID_PATTERN.test(String(it.productId || "")) ? it.productId : null,
      produto_codigo: it.productCode || null,
      produto_nome: it.productName || "",
      quantidade: Number(it.quantity || 0),
      custo_unitario: Number(it.unitCost || 0)
    }));
    try {
      let pedidoId = po?.dbId || null;
      if (!pedidoId) {
        const { data, error } = await client
          .from("pedidos_compra")
          .insert({
            empresa_id: empresaId,
            codigo: po?.code || "PC",
            fornecedor: po?.supplier || "",
            status: po?.status || "aberto",
            observacoes: po?.notes || "",
            created_at: po?.createdAt || new Date().toISOString(),
            recebido_em: po?.receivedAt || null
          })
          .select("*")
          .single();
        if (error) throw error;
        pedidoId = data.id;
      } else {
        const { error } = await client
          .from("pedidos_compra")
          .update({
            fornecedor: po?.supplier || "",
            status: po?.status || "aberto",
            observacoes: po?.notes || "",
            recebido_em: po?.receivedAt || null
          })
          .eq("id", pedidoId)
          .eq("empresa_id", empresaId);
        if (error) throw error;
        const { error: erroApagar } = await client
          .from("pedido_compra_itens")
          .delete()
          .eq("pedido_id", pedidoId);
        if (erroApagar) throw erroApagar;
      }
      if (itens.length) {
        const { error } = await client
          .from("pedido_compra_itens")
          .insert(itens.map((it) => ({ ...it, pedido_id: pedidoId })));
        if (error) throw error;
      }
      const { data, error } = await client
        .from("pedidos_compra")
        .select("*, pedido_compra_itens(*)")
        .eq("id", pedidoId)
        .single();
      if (error) throw error;
      return data;
    } catch (err) {
      console.error("Falha ao sincronizar pedido de compra:", err);
      return false;
    }
  }

  // Compras: ultimos pedidos da empresa, com os itens.
  // Devolve [] em caso de falha — o chamador segue com a lista local.
  async function syncListPurchaseOrders(limit = 20) {
    const empresaId = getEmpresaId();
    if (!empresaId) return [];
    try {
      const { data, error } = await client
        .from("pedidos_compra")
        .select("*, pedido_compra_itens(*)")
        .eq("empresa_id", empresaId)
        .order("created_at", { ascending: false })
        .limit(Math.max(1, Number(limit) || 20));
      if (error) throw error;
      return Array.isArray(data) ? data : [];
    } catch (err) {
      console.error("Falha ao listar pedidos de compra:", err);
      return [];
    }
  }

  // A8: upsert em vez de insert sempre — editar um agendamento duplicava
  // a linha no Supabase. Ids locais (a...) nao existem no banco: insere e
  // devolve a linha para o chamador adotar o id real. Devolve false em
  // caso de falha (A13).
  async function syncSaveAppointment(apptObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;

    try {
      const row = {
        empresa_id: empresaId,
        cliente_nome: apptObj.client,
        telefone: apptObj.phone || "",
        veiculo: apptObj.vehicle || "",
        placa: apptObj.plate || "",
        cor: apptObj.color || "",
        data_agendada: apptObj.date,
        hora_agendada: apptObj.time,
        mecanico_nome: apptObj.mechanic || "",
        servico_previsto: apptObj.service || "",
        status: "agendado"
      };
      const isDbId = UUID_PATTERN.test(String(apptObj.id || ""));
      const { data, error } = await client
        .from("agenda")
        .upsert(isDbId ? { ...row, id: apptObj.id } : row, { onConflict: "id" })
        .select("id")
        .single();
      if (error) throw error;
      if (data?.id) apptObj.id = data.id;
      return data || true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao salvar agendamento no Supabase:", err);
      return false;
    }
  }

  // A9: remove o agendamento do Supabase quando ele vira OS (a conversao
  // apaga local e remoto; antes, so apagava local e o agendamento voltava
  // no proximo loadAllData). Devolve true/false.
  async function syncDeleteAppointment(apptId) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    // Id local (a...) nunca chegou ao banco — nada a apagar remotamente.
    if (!UUID_PATTERN.test(String(apptId || ""))) return true;
    try {
      const { error } = await client
        .from("agenda")
        .delete()
        .eq("empresa_id", empresaId)
        .eq("id", apptId);
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao excluir agendamento no Supabase:", err);
      return false;
    }
  }

  async function syncSaveOrder(orderObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;

    try {
      // B10: aceita as duas convencoes de nomes do app — id/numero,
      // value/total e discount/desconto — e grava as colunas canonicas.
      const num = Number(orderObj.id ?? orderObj.numero);
      const discount = Number(orderObj.discount ?? orderObj.desconto ?? 0);
      // M2: total da linha = quantidade * valor unitario (antes somava
      // so o valor unitario e gravava quantidade 1).
      const lineTotal = x => Number(x.quantity || 1) * Number(x.unitValue ?? x.value ?? 0);
      const laborValue = (orderObj.services || []).reduce((s, x) => s + lineTotal(x), 0);
      const partsValue = (orderObj.parts || []).reduce((s, x) => s + lineTotal(x), 0);
      const totalValue = Number(orderObj.value || orderObj.total || (laborValue + partsValue));

      // Upsert na tabela ordens_servico (linha montada pelo construtor
      // compartilhado com syncSavePdvSale — B17).
      const osRow = buildOrdemServicoRow(empresaId, {
          numero: num,
          cliente_nome: orderObj.client,
          telefone: orderObj.phone || "",
          veiculo: orderObj.vehicle || "",
          placa: orderObj.plate || "",
          cor: orderObj.color || "",
          km: orderObj.km,
          relato_cliente: orderObj.complaint || "",
          diagnostico: orderObj.diagnosis || "",
          status: orderObj.status || "Aberta",
          valor_mao_obra: laborValue,
          valor_pecas: partsValue,
          // C7: desconto registrado na OS (a coluna existe no banco).
          valor_desconto: discount,
          valor_total: totalValue,
          pago: Boolean(orderObj.paid),
          forma_pagamento: orderObj.paymentMethod || null
        });
      let osRes = await client.from("ordens_servico").upsert(osRow, { onConflict: "empresa_id,numero" }).select("id").single();
      // A coluna diagnostico so existe depois da migration 0009: se o
      // banco ainda nao tem a coluna, regrava sem ela e o diagnostico
      // fica so neste aparelho ate a migration ser aplicada.
      if (osRes.error && /diagnostico/i.test(String(osRes.error.message || ""))) { delete osRow.diagnostico; osRes = await client.from("ordens_servico").upsert(osRow, { onConflict: "empresa_id,numero" }).select("id").single(); }
      const { data: osData, error: osErr } = osRes;

      if (osErr || !osData?.id) {
        console.error("[BOAMEC] Erro ao gravar OS principal:", osErr);
        return false;
      }

      const osDbId = osData.id;
      orderObj.dbId = osDbId;

      // A14: apaga e reinsere itens de OS verificando cada erro — antes,
      // um delete ou insert falho era ignorado e a OS era confirmada
      // incompleta (ou com itens antigos duplicados).
      const { error: delErr } = await client.from("os_itens").delete().eq("empresa_id", empresaId).eq("os_id", osDbId);
      if (delErr) {
        console.error("[BOAMEC] Erro ao apagar itens antigos da OS:", delErr);
        return false;
      }

      const itemsToInsert = [
        ...(orderObj.services || []).map(s => ({
          empresa_id: empresaId,
          os_id: osDbId,
          tipo: "servico",
          descricao: s.name,
          quantidade: Number(s.quantity || 1),
          valor_unitario: Number(s.unitValue ?? s.value ?? 0)
        })),
        ...(orderObj.parts || []).map(p => ({
          empresa_id: empresaId,
          os_id: osDbId,
          // M16: peca do cadastro grava o produto (sincroniza o estoque
          // na baixa feita em saveCurrentOrder, em app.js).
          produto_id: UUID_PATTERN.test(String(p.productId || "")) ? p.productId : null,
          tipo: "peca",
          descricao: p.name,
          quantidade: Number(p.quantity || 1),
          valor_unitario: Number(p.unitValue ?? p.value ?? 0)
        }))
      ];

      if (itemsToInsert.length > 0) {
        const { error: itemsErr } = await client.from("os_itens").insert(itemsToInsert);
        if (itemsErr) {
          console.error("[BOAMEC] Erro ao gravar itens da OS:", itemsErr);
          return false;
        }
      }

      // A7: percentual de comissao do mecanico (orderObj.commissionPercent),
      // nao mais 20% fixo. Sem RPC de transacao no banco, o delete+insert
      // de itens acima e verificado erro a erro (A14) — a comissao continua
      // sendo um passo separado e nao-fatal: uma falha nela nao desfaz a
      // OS ja salva, apenas e registrada no console.
      const commPctRaw = Number(orderObj.commissionPercent);
      const commPct = Number.isFinite(commPctRaw) ? Math.min(100, Math.max(0, commPctRaw)) : 20;
      // C5: upsert com onConflict (empresa_id, os_id) — sem isso, cada
      // salvamento/edição da OS inseria uma nova linha de comissão. Exige
      // a unique criada na migration 202612090001 (supabase/migrations).
      if (orderObj.mechanic && orderObj.mechanic !== "A definir" && laborValue > 0) {
        const commValue = laborValue * commPct / 100;
        const { error: commErr } = await client.from("comissoes").upsert({
          empresa_id: empresaId,
          os_id: osDbId,
          mecanico_nome: orderObj.mechanic,
          percentual: commPct,
          valor_base: laborValue,
          valor: commValue,
          pago: Boolean(orderObj.paid)
        }, { onConflict: "empresa_id,os_id" });
        if (commErr) console.error("[BOAMEC] Erro ao gravar comissão:", commErr);
      } else {
        // Sem mão de obra ou sem mecânico não há comissão: remove a linha
        // antiga (ex.: mão de obra zerada ou mecânico trocado na edição).
        const { error: commDelErr } = await client.from("comissoes")
          .delete()
          .eq("empresa_id", empresaId)
          .eq("os_id", osDbId);
        if (commDelErr) console.error("[BOAMEC] Erro ao remover comissão:", commDelErr);
      }

      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao salvar OS no Supabase:", err);
      return false;
    }
  }

  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  async function syncSavePdvSale(venda) {
    const empresaId = getEmpresaId();
    if (!empresaId) throw new Error("Empresa não identificada para registrar a venda.");

    const itens = venda.items || [];
    // C3: aceita o contrato novo (numero, clientName, discount) e o legado
    // (code "PDV-0001", customer, discountValue). Numero invalido aborta
    // antes de qualquer insert — antes, Number(undefined) virava NaN.
    const numeroDireto = Number(venda.numero);
    const numero = Number.isFinite(numeroDireto) && numeroDireto > 0
      ? numeroDireto
      : Number(String(venda.code || "").split("-").pop());
    if (!Number.isFinite(numero) || numero <= 0) {
      throw new Error("Número da venda inválido para registrar no Supabase.");
    }
    const numeroFormatado = String(numero).padStart(4, "0");
    const agora = new Date().toISOString();
    const cliente = venda.clientName || venda.customer || "Venda Balcão / Consumidor Final";
    const formaPagamento = venda.paymentMethod || "Pix";
    const subtotal = Number(venda.subtotal || 0);
    const desconto = Number(venda.discount ?? venda.discountValue ?? 0);
    const total = Number(venda.total ?? Math.max(0, subtotal - desconto));
    const valorPecas = itens.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);

    // B17: a OS da venda usa o mesmo construtor de linha de
    // syncSaveOrder — antes o insert repetia as colunas aqui.
    const { data: osCriada, error: osErr } = await client
      .from("ordens_servico")
      .insert(buildOrdemServicoRow(empresaId, {
        numero,
        cliente_nome: cliente,
        veiculo: "Venda avulsa (PDV)",
        relato_cliente: `Venda PDV (${formaPagamento})`,
        status: "Paga",
        valor_mao_obra: 0,
        valor_pecas: valorPecas,
        valor_desconto: desconto,
        valor_total: total,
        pago: true,
        forma_pagamento: formaPagamento,
        data_finalizacao: agora,
        data_pagamento: agora
      }))
      .select("id")
      .single();
    if (osErr) throw osErr;
    const osId = osCriada.id;

    if (itens.length) {
      const { error: itensErr } = await client.from("os_itens").insert(
        itens.map((item) => ({
          empresa_id: empresaId,
          os_id: osId,
          produto_id: UUID_PATTERN.test(String(item.id)) ? item.id : null,
          tipo: "peca",
          descricao: item.name,
          quantidade: Number(item.qty),
          valor_unitario: Number(item.price || 0),
        }))
      );
      if (itensErr) throw itensErr;
    }

    const { error: finErr } = await client.from("financeiro_movimentacoes").insert({
      empresa_id: empresaId,
      os_id: osId,
      tipo: "receber",
      descricao: `Venda PDV #${numeroFormatado} - ${cliente}`,
      categoria: "Venda PDV",
      valor: subtotal,
      desconto,
      valor_pago: total,
      forma_pagamento: formaPagamento,
      status: "pago",
      data_pagamento: agora,
    });
    if (finErr) throw finErr;

    for (const item of itens) {
      if (!UUID_PATTERN.test(String(item.id))) continue;
      const quantidade = Number(item.qty);

      // M8: baixa atomica via RPC baixar_estoque_produto (migration
      // 202612090003). Se a RPC ainda nao foi aplicada no banco, usa o
      // update guardado: so escreve se o estoque atual ainda cobre a
      // quantidade e nunca deixa o estoque negativo.
      const { error: rpcErr } = await client.rpc("baixar_estoque_produto", {
        p_empresa_id: empresaId,
        p_produto_id: item.id,
        p_quantidade: quantidade
      });
      if (rpcErr) {
        const rpcMissing = /could not find|42883|PGRST202/i.test(`${rpcErr.code || ""} ${rpcErr.message || ""}`);
        if (!rpcMissing) throw rpcErr;
        const { data: produto, error: produtoErr } = await client
          .from("produtos")
          .select("estoque_atual")
          .eq("empresa_id", empresaId)
          .eq("id", item.id)
          .single();
        if (produtoErr) throw produtoErr;
        const { data: updated, error: estoqueErr } = await client
          .from("produtos")
          .update({ estoque_atual: Math.max(0, Number(produto.estoque_atual || 0) - quantidade) })
          .eq("empresa_id", empresaId)
          .eq("id", item.id)
          .gte("estoque_atual", quantidade)
          .select("id");
        if (estoqueErr) throw estoqueErr;
        if (!updated?.length) throw new Error(`Estoque insuficiente para ${item.name || item.id}.`);
      }

      const { error: movErr } = await client.from("estoque_movimentacoes").insert({
        empresa_id: empresaId,
        produto_id: item.id,
        tipo: "saida",
        quantidade,
        valor_unitario: Number(item.price || 0),
        origem: "PDV",
        observacao: `Venda PDV #${numeroFormatado}`,
        data_movimento: agora,
      });
      if (movErr) throw movErr;
    }

    return { osId, numero };
  }

  async function syncReceiveOrder(orderObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;

    try {
      const num = Number(orderObj.id);

      // C6: recebimento idempotente. Busca a OS para obter o id real e
      // verifica se ja existe um recebimento pago para ela: se existir,
      // nao insere outro movimento financeiro.
      const { data: osRow, error: osFetchErr } = await client
        .from("ordens_servico")
        .select("id, pago")
        .eq("empresa_id", empresaId)
        .eq("numero", num)
        .maybeSingle();
      if (osFetchErr) throw osFetchErr;
      if (!osRow) {
        console.error("[BOAMEC] OS não encontrada para recebimento:", orderObj.id);
        return false;
      }

      const { data: existing } = await client
        .from("financeiro_movimentacoes")
        .select("id")
        .eq("empresa_id", empresaId)
        .eq("os_id", osRow.id)
        .eq("tipo", "receber")
        .eq("status", "pago")
        .limit(1);
      if (existing && existing.length > 0) {
        console.info("[BOAMEC] Recebimento já registrado para a OS, ignorando duplicata:", orderObj.id);
        return true;
      }

      // C7: valor final = total bruto - desconto. O desconto vai para a
      // coluna valor_desconto da OS e do movimento; valor_pago e o final.
      const gross = Number(orderObj.value || 0);
      const discount = Math.min(gross, Math.max(0, Number(orderObj.discount || 0)));
      const finalValue = Math.max(0, gross - discount);

      // Atualiza OS para Paga (só se ainda não estiver paga)
      const { error: osErr } = await client
        .from("ordens_servico")
        .update({
          pago: true,
          status: "Paga",
          valor_desconto: discount,
          forma_pagamento: orderObj.paymentMethod || "Pix",
          data_pagamento: new Date().toISOString()
        })
        .eq("empresa_id", empresaId)
        .eq("numero", num)
        .eq("pago", false);
      if (osErr) throw osErr;

      // Registra movimentação financeira de recebimento (com os_id)
      const { error: finErr } = await client.from("financeiro_movimentacoes").insert({
        empresa_id: empresaId,
        os_id: osRow.id,
        tipo: "receber",
        descricao: `Recebimento OS #${orderObj.id} - ${orderObj.client}`,
        categoria: "Ordem de Serviço",
        valor: gross,
        desconto: discount,
        valor_pago: finalValue,
        forma_pagamento: orderObj.paymentMethod || "Pix",
        status: "pago",
        data_pagamento: new Date().toISOString()
      });
      if (finErr) throw finErr;

      // M28: a comissao da OS passa a "paga" junto com o recebimento —
      // antes ela continuava pendente no banco mesmo com a OS paga.
      // Nao-fatal: uma falha aqui nao desfaz o recebimento.
      try {
        const { error: commErr } = await client
          .from("comissoes")
          .update({ pago: true, data_pagamento: new Date().toISOString(), forma_pagamento: orderObj.paymentMethod || "Pix" })
          .eq("empresa_id", empresaId)
          .eq("os_id", osRow.id)
          .eq("pago", false);
        if (commErr) console.error("[BOAMEC] Erro ao marcar comissao como paga:", commErr);
      } catch (commErr) {
        console.error("[BOAMEC] Erro ao marcar comissao como paga:", commErr);
      }
      return true;

    } catch (err) {
      console.error("[BOAMEC] Erro ao registrar recebimento no Supabase:", err);
      return false;
    }
  }

  // A13: devolve true/false em vez de engolir o erro.
  // M3: persiste forma_pagamento e data_pagamento (antes so status e
  // data_pagamento, sem a forma); M5: filtro por empresa e guarda
  // anti-duplicata (so paga conta ainda pendente).
  async function syncPayPayable(payableId, formaPagamento) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      const { data, error } = await client
        .from("financeiro_movimentacoes")
        .update({
          status: "pago",
          forma_pagamento: formaPagamento || "Pix",
          data_pagamento: new Date().toISOString()
        })
        .eq("empresa_id", empresaId)
        .eq("id", payableId)
        .eq("status", "pendente")
        .select("id");
      if (error) throw error;
      if (!data?.length) {
        console.warn("[BOAMEC] Conta ja paga ou nao encontrada para pagamento:", payableId);
        return false;
      }
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao pagar conta no Supabase:", err);
      return false;
    }
  }

  // C11: cria uma conta a pagar no financeiro e devolve a linha criada
  // (o id do banco substitui o id local temporario).
  async function syncSavePayable(payableObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) throw new Error("Empresa não identificada para criar a conta.");
    const { data, error } = await client
      .from("financeiro_movimentacoes")
      .insert({
        empresa_id: empresaId,
        tipo: "pagar",
        descricao: payableObj.description,
        categoria: payableObj.category || "Geral",
        valor: Number(payableObj.value || 0),
        desconto: 0,
        valor_pago: 0,
        vencimento: payableObj.dueDate || null,
        status: "pendente"
      })
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  // A13: devolve true/false em vez de engolir o erro.
  // M3: persiste forma_pagamento e data_pagamento (antes so pago e
  // data_pagamento); M5: filtro por empresa e so paga comissao ainda
  // pendente (uma ja paga nao e reescrita).
  async function syncPayCommissions(ids, formaPagamento) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      for (const commId of ids) {
        const { data, error } = await client
          .from("comissoes")
          .update({
            pago: true,
            forma_pagamento: formaPagamento || "Pix",
            data_pagamento: new Date().toISOString()
          })
          .eq("empresa_id", empresaId)
          .eq("id", commId)
          .eq("pago", false)
          .select("id");
        if (error) throw error;
        if (!data?.length) console.info("[BOAMEC] Comissao ja paga ou nao encontrada, ignorada:", commId);
      }
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao pagar comissões no Supabase:", err);
      return false;
    }
  }

  // M6: envia todos os campos da empresa (antes so 4) e devolve
  // true/false para o chamador avisar quando ficar so local.
  async function syncSaveCompany(companyObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;

    try {
      const { error } = await client
        .from("empresas")
        .update({
          razao_social: companyObj.legalName || "",
          nome_fantasia: companyObj.tradeName || "",
          tipo_pessoa: companyObj.personType || "PJ",
          cnpj: companyObj.cnpj || "",
          cpf: companyObj.cpf || "",
          inscricao_estadual: companyObj.stateRegistration || "",
          telefone: companyObj.phone || "",
          whatsapp: companyObj.whatsapp || "",
          email: companyObj.email || "",
          endereco: companyObj.address || "",
          logradouro: companyObj.street || "",
          numero: companyObj.number || "",
          complemento: companyObj.complement || "",
          bairro: companyObj.district || "",
          cidade: companyObj.city || "",
          estado: companyObj.state || "",
          cep: companyObj.zip || "",
          logo_url: companyObj.logo || "",
          chave_pix: companyObj.pixKey || "",
          tipo_chave_pix: companyObj.pixKeyType || "",
          formas_pagamento: Array.isArray(companyObj.paymentMethods) ? companyObj.paymentMethods : []
        })
        .eq("id", empresaId);
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao atualizar empresa no Supabase:", err);
      return false;
    }
  }

  async function registerUserAccess(profile) {
    try {
      const { error } = await client.rpc("registrar_acesso_usuario");
      if (error) {
        // Antes da migration 202612170012 a RPC ainda nao existe. O
        // login continua funcionando e o aceite passa a ser registrado
        // assim que a migration for aplicada.
        console.warn("[BOAMEC] Não foi possível registrar o acesso do usuário:", error.message || error);
        return false;
      }
      if (profile) {
        profile.convite_pendente = false;
        profile.ultimo_login = new Date().toISOString();
        const current = state.users.find((user) => user.id === profile.id);
        if (current) {
          current.invitePending = false;
          current.lastLoginAt = profile.ultimo_login;
        }
      }
      return true;
    } catch (error) {
      console.warn("[BOAMEC] Não foi possível registrar o acesso do usuário:", error);
      return false;
    }
  }

  async function listUsers() {
    const profile = window.BOAMEC_BACKEND.profile;
    const empresaId = getEmpresaId();
    if (!profile || !empresaId) return [];
    if (!canManageUsers(profile)) return [mapUserProfile(profile)];

    const columns = "id,empresa_id,nome,email,cargo,permissoes,status,convite_pendente,convite_enviado_em,convite_aceito_em,ultimo_login";
    let { data, error } = await client
      .from("usuarios")
      .select(columns)
      .eq("empresa_id", empresaId)
      .order("nome", { ascending: true });

    if (error && /convite_pendente|convite_enviado_em|convite_aceito_em/i.test(error.message || "")) {
      const fallback = await client
        .from("usuarios")
        .select("id,empresa_id,nome,email,cargo,permissoes,status,ultimo_login")
        .eq("empresa_id", empresaId)
        .order("nome", { ascending: true });
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      throw new Error("Não foi possível carregar os usuários da empresa. Verifique a conexão e tente novamente.");
    }

    const users = (data || []).map(mapUserProfile);
    if (!users.some((user) => user.id === profile.id)) users.unshift(mapUserProfile(profile));
    return users;
  }

  async function manageUser(action, payload = {}) {
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (sessionError || !accessToken) {
      throw new Error("Sua sessão expirou. Entre novamente e tente outra vez.");
    }

    let response;
    try {
      response = await fetch("/api/usuarios/gerenciar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ acao: action, ...payload }),
      });
    } catch (_) {
      throw new Error("Não foi possível falar com o servidor. Verifique a conexão e tente novamente.");
    }

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        result.error ||
          "O convite de usuários ainda não foi ativado no servidor. Confira a migration e as variáveis da Vercel."
      );
    }

    const profile = window.BOAMEC_BACKEND.profile;
    if (profile && result.user?.id === profile.id) {
      profile.nome = result.user.nome;
      profile.cargo = result.user.cargo;
      profile.permissoes = result.user.permissoes;
      profile.status = result.user.status;
      profile.convite_pendente = result.user.convite_pendente;
    }

    try {
      const users = await listUsers();
      if (users.length) state.users = users;
    } catch (_) {
      if (result.user) {
        const mapped = mapUserProfile(result.user);
        state.users = state.users.filter((user) => user.id !== mapped.id);
        state.users.push(mapped);
        state.users.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      }
    }
    if (typeof saveState === "function") saveState();
    return result;
  }

  async function completeInvite(password) {
    const { error } = await client.auth.updateUser({ password });
    if (error) {
      throw new Error(passwordUpdateErrorMessage(error));
    }
    window.BOAMEC_BACKEND.pendingPasswordSetup = false;
    await registerUserAccess(window.BOAMEC_BACKEND.profile);
    return true;
  }

  // Compatibilidade com chamadas antigas: atualizar usuario agora passa
  // pelo endpoint seguro. Nunca cria um usuario local sem conta real.
  async function syncSaveUser(userObj) {
    if (!UUID_PATTERN.test(String(userObj?.id || ""))) {
      throw new Error("Convide o usuário pelo e-mail para criar um acesso real ao sistema.");
    }
    const result = await manageUser("atualizar", {
      id: userObj.id,
      nome: userObj.name,
      cargo: userObj.role,
      permissoes: userObj.permissions,
      status: userObj.status || "ativo",
    });
    return result.user;
  }

  async function syncSaveBrand(brandObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      const patch = {
        nome_fantasia: brandObj.name || "BOAMEC",
        cor_primaria: brandObj.primary || "#5368e8"
      };
      if (brandObj.logo) patch.logo_url = brandObj.logo;
      const { error } = await client
        .from("empresas")
        .update(patch)
        .eq("id", empresaId);
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao salvar marca no Supabase:", err);
      return false;
    }
  }

  /* ─────────────────────────────────────────────
     9b. Exclusoes e cancelamentos (M12)
  ───────────────────────────────────────────── */
  // Ids locais (u..., m..., a..., codigos) nunca chegaram ao banco:
  // devolvem true (nada a apagar remotamente). Quando ha id UUID, o
  // delete e filtrado por empresa_id; quando nao ha, usa o identificador
  // natural (nome/codigo) dentro da empresa.
  async function syncDeleteClient(clientRef) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      let q = client.from("clientes").delete().eq("empresa_id", empresaId);
      q = UUID_PATTERN.test(String(clientRef || "")) ? q.eq("id", clientRef) : q.eq("nome", clientRef);
      const { error } = await q;
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao excluir cliente no Supabase:", err);
      return false;
    }
  }

  async function syncDeleteVehicle(vehicleRef) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      let q = client.from("veiculos").delete().eq("empresa_id", empresaId);
      q = UUID_PATTERN.test(String(vehicleRef?.id || "")) ? q.eq("id", vehicleRef.id) : q.eq("placa", String(vehicleRef?.plate || "").trim().toUpperCase());
      const { error } = await q;
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao excluir veiculo no Supabase:", err);
      return false;
    }
  }

  async function syncDeleteMechanic(mechanicRef) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      let q = client.from("mecanicos").delete().eq("empresa_id", empresaId);
      q = UUID_PATTERN.test(String(mechanicRef || "")) ? q.eq("id", mechanicRef) : q.eq("nome", mechanicRef);
      const { error } = await q;
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao excluir mecanico no Supabase:", err);
      return false;
    }
  }

  async function syncDeleteProduct(productRef) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      let q = client.from("produtos").delete().eq("empresa_id", empresaId);
      q = UUID_PATTERN.test(String(productRef?.id || "")) ? q.eq("id", productRef.id) : q.eq("codigo", String(productRef?.code || ""));
      const { error } = await q;
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao excluir produto no Supabase:", err);
      return false;
    }
  }

  // Cancelar OS = status "Cancelada" (valor valido do enum os_status).
  // OS paga nao e cancelada (o chamador barra antes). Se a OS nunca foi
  // sincronizada, o update nao acha linha e nao ha nada a desfazer.
  async function syncCancelOrder(orderObj) {
    const empresaId = getEmpresaId();
    if (!empresaId) return false;
    try {
      const num = Number(orderObj.id);
      if (!Number.isFinite(num)) return true;
      const { error } = await client
        .from("ordens_servico")
        .update({ status: "Cancelada" })
        .eq("empresa_id", empresaId)
        .eq("numero", num)
        .eq("pago", false);
      if (error) throw error;
      return true;
    } catch (err) {
      console.error("[BOAMEC] Erro ao cancelar OS no Supabase:", err);
      return false;
    }
  }

  /* ─────────────────────────────────────────────
     10. Listener de mudança de estado de auth
  ───────────────────────────────────────────── */
  let _sessionInitialized = false;

  // M19: o listener vive numa funcao para poder ser religado quando o
  // cliente Supabase e recriado (mudanca de "Manter conectado").
  function attachAuthListener(authClient) {
  authClient.auth.onAuthStateChange(async (event, session) => {
    console.info("[BOAMEC] Auth state change:", event, session?.user?.email || "sem usuario");

    if (event === "SIGNED_OUT") {
      _sessionInitialized = false;
      window.BOAMEC_BACKEND.user = null;
      window.BOAMEC_BACKEND.profile = null;
      window.BOAMEC_BACKEND.company = null;
      window.BOAMEC_BACKEND.subscription = null;
      // C9: sessao encerrada em outra aba nao pode deixar os dados da
      // empresa visiveis: limpa o estado local e volta para o login.
      // M21: remove a sessao local (clearLocalAppState) e mostra o login.
      // M20: preserva uma mensagem de bloqueio pendente (ex.: assinatura
      // expirada) em vez de apaga-la com a tela de login vazia.
      const pendingMsg = _pendingLoginMessage;
      _pendingLoginMessage = "";
      setPasswordRecoveryPending(false);
      clearLocalAppState();
      callShowLogin(pendingMsg || "Sessão encerrada com segurança.");
      setLoginMode("login");
      if (pendingMsg) setLoginMessage(pendingMsg);
      return;
    }

    if (event === "PASSWORD_RECOVERY" && session?.user) {
      _sessionInitialized = true;
      window.BOAMEC_BACKEND.user = session.user;
      showResetPasswordForm(session.user.email || "");
      return;
    }

    // SIGNED_IN é disparado pelo Supabase quando o #access_token da URL é processado (OAuth)
    // ou quando uma sessão salva no localStorage é restaurada
    if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user) {
      if (_sessionInitialized) return; // Evita chamadas duplicadas
      _sessionInitialized = true;

      if (passwordRecoveryPending) {
        window.BOAMEC_BACKEND.user = session.user;
        showResetPasswordForm(session.user.email || "");
        return;
      }

      window.BOAMEC_BACKEND.user = session.user;

      const { profile, company, subscription, error } = await fetchProfileAndCompany(session.user.id);

      cleanAuthUrl();

      // M9: erro de empresa/assinatura e mostrado, nao ignorado.
      if (error) {
        callShowLogin(error);
        return;
      }

      if (!profile) {
        showOnboarding();
        return;
      }

      if (!(await checkSubscriptionBlock(subscription))) {
        return;
      }

      await applyProfileToAppState(profile, company, subscription);
      callShowApp();
      callSetScreen("home");
    }
  });
  }
  attachAuthListener(client);

  /* ─────────────────────────────────────────────
     11. Processamento de retorno OAuth
  ───────────────────────────────────────────── */
  async function processOAuthCallback() {
    // A3: caminho unico de OAuth — se o onAuthStateChange ja inicializou a
    // sessao, nao processa de novo. Reivindica a flag no inicio para o
    // SIGNED_IN nao rodar em paralelo; em caso de falha, libera de novo.
    if (_sessionInitialized) return;
    _sessionInitialized = true;

    let sessionData = null;
    let attempts = 0;
    const maxAttempts = 10; // até 3 segundos de espera (10 x 300ms)

    while (attempts < maxAttempts) {
      const { data, error } = await client.auth.getSession();
      if (error) {
        console.error("[BOAMEC] Erro ao obter sessão OAuth:", error.message);
        cleanAuthUrl();
        _sessionInitialized = false;
        callShowLogin(`Erro de autenticação: ${error.message}`);
        return;
      }
      if (data?.session?.user) {
        sessionData = data;
        break;
      }
      attempts++;
      await new Promise(r => setTimeout(r, 300));
    }

    cleanAuthUrl();

    if (!sessionData?.session?.user) {
      console.warn("[BOAMEC] Sessão OAuth não encontrada.");
      _sessionInitialized = false;
      if (authLinkError || passwordRecoveryPending) {
        setPasswordRecoveryPending(false);
        callShowLogin("");
        setLoginMode("recovery");
        setLoginMessage("Este link de recuperação venceu ou já foi usado. Peça um link novo aqui.");
      } else {
        callShowLogin("Não foi possível autenticar com o Google. Tente novamente.");
      }
      return;
    }

    const user = sessionData.session.user;

    // Link de recuperacao nao e login comum: primeiro a nova senha.
    if (passwordRecoveryPending) {
      window.BOAMEC_BACKEND.user = user;
      showResetPasswordForm(user.email || "");
      return;
    }
    window.BOAMEC_BACKEND.user = user;

    console.info("[BOAMEC] Sessão OAuth obtida para:", user.email);

    const { profile, company, subscription, error } = await fetchProfileAndCompany(user.id);

    // M9: erro de empresa/assinatura e mostrado, nao ignorado.
    if (error) {
      _sessionInitialized = false;
      callShowLogin(error);
      return;
    }

    if (!profile) {
      console.info("[BOAMEC] Usuário novo - exibindo onboarding.");
      showOnboarding();
      return;
    }

    if (!(await checkSubscriptionBlock(subscription))) {
      return;
    }

    await applyProfileToAppState(profile, company, subscription);
    callShowApp();
    callSetScreen("home");
  }


  function init() {
    const googleBtn = document.querySelector("[data-action='google-login']");
    if (googleBtn) googleBtn.classList.remove("hidden");

    bindOnboardingEvents();
    captureReferralCode();
    console.info("[BOAMEC] Backend Supabase ativo.");

    // Se NÃO for um retorno OAuth (URL sem #access_token), verifica sessão salva normalmente
    // Para retornos OAuth, o onAuthStateChange cuida de tudo ao processar o token da URL
    const isOAuth = window.location.hash.includes("access_token=") || window.location.search.includes("code=");

    // A2: _ready passa a ser uma promise que resolve quando a decisao
    // inicial de auth termina (loadSession ou processOAuthCallback).
    // app.js aguarda essa promise em access()/setScreen() antes de
    // decidir se o usuario esta autenticado — antes, _ready era um
    // booleano imediato e um refresh podia expulsar um usuario com
    // sessao valida para o login antes da sessao ser lida.
    window.BOAMEC_BACKEND._ready = (async () => {
      try {
        if (isOAuth) {
          console.info("[BOAMEC] Retorno OAuth detectado. Processando...");
          await processOAuthCallback();
        } else {
          await loadSession();
        }
      } finally {
        window.BOAMEC_BACKEND._authReady = true;
      }
    })();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
