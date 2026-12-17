const ALL_PERMISSIONS = [
  "inicio",
  "agenda",
  "os",
  "clientes",
  "financeiro",
  "mecanicos",
  "produtos",
  "relatorios",
  "configuracoes",
  "usuarios",
];

const ALLOWED_ROLES = [
  "Administrador",
  "Gerente",
  "Mecanico",
  "Financeiro",
  "Atendente",
];

const ALLOWED_STATUSES = ["ativo", "inativo", "bloqueado"];
const ACTIONS = ["convidar", "atualizar", "reenviar", "desativar", "reativar"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, status, payload) {
  res
    .status(status)
    .setHeader("Content-Type", "application/json; charset=utf-8")
    .setHeader("Cache-Control", "no-store")
    .end(JSON.stringify(payload));
}

function envValue(...names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

function appUrl() {
  const configured = envValue("BOAMEC_APP_URL") || "https://boamec.boasolucoesdigitais.com.br";
  try {
    const url = new URL(configured);
    if (!["https:", "http:"].includes(url.protocol)) throw new Error("invalid protocol");
    return url.origin;
  } catch (_) {
    return "https://boamec.boasolucoesdigitais.com.br";
  }
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch (_) {
      throw new RequestError(400, "Dados inválidos. Atualize a página e tente novamente.");
    }
  }
  return req.body;
}

function cleanText(value, maxLength) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function cleanEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function sanitizePermissions(value, role) {
  if (role === "Administrador") return [...ALL_PERMISSIONS];
  if (!Array.isArray(value)) {
    throw new RequestError(400, "Selecione as permissões do usuário.");
  }
  const permissions = [...new Set(value.filter((item) => ALL_PERMISSIONS.includes(item)))];
  if (!permissions.includes("inicio")) permissions.unshift("inicio");
  return permissions;
}

function effectivePermissions(profile) {
  if (profile?.cargo === "Administrador") return [...ALL_PERMISSIONS];
  return Array.isArray(profile?.permissoes)
    ? profile.permissoes.filter((item) => ALL_PERMISSIONS.includes(item))
    : [];
}

function publicUser(profile) {
  if (!profile) return null;
  return {
    id: profile.id,
    empresa_id: profile.empresa_id,
    nome: profile.nome,
    email: profile.email,
    cargo: profile.cargo,
    permissoes: effectivePermissions(profile),
    status: profile.status,
    convite_pendente: Boolean(profile.convite_pendente),
    convite_enviado_em: profile.convite_enviado_em || null,
    convite_aceito_em: profile.convite_aceito_em || null,
    ultimo_login: profile.ultimo_login || null,
  };
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function readJson(response) {
  return response.json().catch(() => ({}));
}

function createSupabaseAdmin({ supabaseUrl, anonKey, serviceKey }) {
  // Chaves novas do Supabase (sb_secret_) nao sao JWT: vao so no apikey.
  // A chave legada service_role (JWT) continua nos dois cabecalhos.
  const serviceHeaders = {
    apikey: serviceKey,
    ...(serviceKey.startsWith("sb_") ? {} : { Authorization: `Bearer ${serviceKey}` }),
    "Content-Type": "application/json",
  };

  async function rest(path, options = {}) {
    const response = await fetchWithTimeout(`${supabaseUrl}/rest/v1/${path}`, {
      ...options,
      headers: {
        ...serviceHeaders,
        ...(options.headers || {}),
      },
    });
    const data = await readJson(response);
    if (!response.ok) {
      const detail = String(data?.message || data?.error || "");
      if (/convite_pendente|convite_enviado_em|convite_aceito_em|registrar_acesso_usuario/i.test(detail)) {
        throw new RequestError(
          503,
          "A atualização de usuários ainda não foi aplicada no banco de dados. Aplique a migration 202612170012 e tente novamente."
        );
      }
      console.error("[BOAMEC] Erro REST ao gerenciar usuários:", response.status, detail || "sem detalhe");
      throw new RequestError(502, "Não foi possível concluir a operação agora. Tente novamente.");
    }
    return data;
  }

  async function authAdmin(path, options = {}) {
    const response = await fetchWithTimeout(`${supabaseUrl}/auth/v1/${path}`, {
      ...options,
      headers: {
        ...serviceHeaders,
        ...(options.headers || {}),
      },
    });
    const data = await readJson(response);
    return { response, data };
  }

  return {
    async getCaller(token) {
      const response = await fetchWithTimeout(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        throw new RequestError(401, "Sua sessão expirou. Entre novamente e tente outra vez.");
      }
      return readJson(response);
    },

    async assertMigrationReady(callerId) {
      await rest(
        `usuarios?id=eq.${encodeURIComponent(callerId)}&select=convite_pendente,convite_enviado_em,convite_aceito_em&limit=1`
      );
    },

    async getProfileById(id) {
      const rows = await rest(`usuarios?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
      return Array.isArray(rows) ? rows[0] || null : null;
    },

    async getProfileByEmail(email) {
      const pattern = email.replace(/([\\%_])/g, "\\$1");
      const rows = await rest(
        `usuarios?email=ilike.${encodeURIComponent(pattern)}&select=*&limit=1`
      );
      return Array.isArray(rows) ? rows[0] || null : null;
    },

    async listCompanyUsers(empresaId) {
      const rows = await rest(
        `usuarios?empresa_id=eq.${encodeURIComponent(empresaId)}&select=*`
      );
      return Array.isArray(rows) ? rows : [];
    },

    async insertProfile(profile) {
      const rows = await rest("usuarios", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(profile),
      });
      return Array.isArray(rows) ? rows[0] : rows;
    },

    async updateProfile(id, empresaId, patch) {
      const rows = await rest(
        `usuarios?id=eq.${encodeURIComponent(id)}&empresa_id=eq.${encodeURIComponent(empresaId)}`,
        {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(patch),
        }
      );
      const profile = Array.isArray(rows) ? rows[0] : rows;
      if (!profile) {
        throw new RequestError(404, "Usuário não encontrado nesta empresa.");
      }
      return profile;
    },

    async findAuthUserByEmail(email) {
      const perPage = 1000;
      for (let page = 1; page <= 10; page += 1) {
        const { response, data } = await authAdmin(
          `admin/users?page=${page}&per_page=${perPage}`,
          { method: "GET" }
        );
        if (!response.ok) {
          console.error("[BOAMEC] Erro ao consultar usuários do Auth:", response.status);
          throw new RequestError(502, "Não foi possível validar o e-mail agora. Tente novamente.");
        }
        const users = Array.isArray(data?.users) ? data.users : [];
        const found = users.find(
          (user) => String(user.email || "").trim().toLowerCase() === email
        );
        if (found) return found;
        if (users.length < perPage) return null;
      }
      throw new RequestError(
        502,
        "Não foi possível validar o e-mail com segurança. Procure o suporte antes de convidar este usuário."
      );
    },

    async invite(email, metadata) {
      const redirectTo = encodeURIComponent(appUrl());
      const { response, data } = await authAdmin(`invite?redirect_to=${redirectTo}`, {
        method: "POST",
        body: JSON.stringify({ email, data: metadata }),
      });

      if (!response.ok) {
        const detail = String(data?.msg || data?.message || data?.error_description || data?.error || "");
        if (/already|registered|exists/i.test(detail)) {
          throw new RequestError(
            409,
            "Este e-mail já possui uma conta de acesso. Por segurança, ele não foi vinculado automaticamente."
          );
        }
        if (response.status === 429) {
          throw new RequestError(429, "Muitos convites foram enviados. Aguarde alguns minutos e tente novamente.");
        }
        console.error("[BOAMEC] Erro ao enviar convite:", response.status, detail || "sem detalhe");
        throw new RequestError(502, "Não foi possível enviar o convite agora. Confira o e-mail e tente novamente.");
      }

      const user = data?.user || data;
      if (!user?.id) {
        throw new RequestError(502, "O convite foi processado, mas o usuário não pôde ser vinculado. Tente novamente.");
      }
      return user;
    },

    async deleteAuthUser(id) {
      try {
        await authAdmin(`admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });
      } catch (error) {
        console.error("[BOAMEC] Não foi possível desfazer convite sem perfil:", error?.message || error);
      }
    },

    async setAuthBan(id, banned) {
      try {
        const { response } = await authAdmin(`admin/users/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: JSON.stringify({ ban_duration: banned ? "876000h" : "none" }),
        });
        if (!response.ok) {
          console.error("[BOAMEC] Não foi possível atualizar o bloqueio no Auth:", response.status);
        }
      } catch (error) {
        console.error("[BOAMEC] Não foi possível atualizar o bloqueio no Auth:", error?.message || error);
      }
    },
  };
}

function assertCanManage(caller) {
  if (!caller || caller.status !== "ativo") {
    throw new RequestError(403, "Seu acesso está desativado. Procure o administrador da empresa.");
  }
  if (caller.cargo !== "Administrador" && !effectivePermissions(caller).includes("usuarios")) {
    throw new RequestError(403, "Você não tem permissão para gerenciar usuários.");
  }
}

function assertNoPrivilegeEscalation(caller, target, nextRole, nextPermissions) {
  const callerIsAdmin = caller.cargo === "Administrador";
  if (callerIsAdmin) return;

  if (target?.cargo === "Administrador" || nextRole === "Administrador") {
    throw new RequestError(
      403,
      "Somente um administrador pode criar ou alterar um usuário administrador."
    );
  }
  if (nextPermissions.includes("usuarios")) {
    throw new RequestError(
      403,
      "Somente um administrador pode conceder a permissão de gerenciar usuários."
    );
  }

  const callerPermissions = effectivePermissions(caller);
  const forbidden = nextPermissions.filter((permission) => !callerPermissions.includes(permission));
  if (forbidden.length) {
    throw new RequestError(403, "Você não pode conceder uma permissão que não possui.");
  }
}

async function assertLastAdminProtected(admin, caller, target, nextRole, nextStatus) {
  if (!target || target.cargo !== "Administrador" || target.status !== "ativo") return;
  if (nextRole === "Administrador" && nextStatus === "ativo") return;

  const users = await admin.listCompanyUsers(caller.empresa_id);
  const activeAdmins = users.filter(
    (user) => user.cargo === "Administrador" && user.status === "ativo"
  );
  if (activeAdmins.length <= 1) {
    throw new RequestError(
      409,
      "A empresa precisa manter pelo menos um administrador ativo. Promova outro usuário antes de fazer esta alteração."
    );
  }
}

function assertSelfProtection(caller, target, nextRole, nextPermissions, nextStatus) {
  if (!target || target.id !== caller.id) return;

  const currentPermissions = effectivePermissions(caller);
  const samePermissions =
    currentPermissions.length === nextPermissions.length &&
    currentPermissions.every((permission) => nextPermissions.includes(permission));

  if (nextRole !== caller.cargo || nextStatus !== caller.status || !samePermissions) {
    throw new RequestError(
      409,
      "Você não pode alterar o próprio cargo, status ou permissões. Peça para outro administrador fazer isso."
    );
  }
}

function readUserInput(body, { requireEmail = false } = {}) {
  const nome = cleanText(body.nome || body.name, 120);
  const email = cleanEmail(body.email);
  const cargo = cleanText(body.cargo || body.role || "Atendente", 40);
  const status = cleanText(body.status || "ativo", 20).toLowerCase();

  if (nome.length < 2) {
    throw new RequestError(400, "Informe o nome do usuário.");
  }
  if ((requireEmail || email) && !EMAIL_PATTERN.test(email)) {
    throw new RequestError(400, "Informe um e-mail válido para o convite.");
  }
  if (!ALLOWED_ROLES.includes(cargo)) {
    throw new RequestError(400, "Selecione um cargo válido.");
  }
  if (!ALLOWED_STATUSES.includes(status)) {
    throw new RequestError(400, "Selecione um status válido.");
  }

  return {
    nome,
    email,
    cargo,
    status,
    permissoes: sanitizePermissions(body.permissoes || body.permissions, cargo),
  };
}

async function resolveTarget(admin, caller, body) {
  const id = cleanText(body.id || body.usuario_id || body.user_id, 80);
  const email = cleanEmail(body.email);
  let target = null;

  if (id) {
    if (!UUID_PATTERN.test(id)) {
      throw new RequestError(400, "Usuário inválido. Atualize a lista e tente novamente.");
    }
    target = await admin.getProfileById(id);
  } else if (email) {
    target = await admin.getProfileByEmail(email);
  }

  if (!target || target.empresa_id !== caller.empresa_id) {
    throw new RequestError(404, "Usuário não encontrado nesta empresa.");
  }
  return target;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Método não permitido." });
  }

  const supabaseUrl = envValue("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL").replace(/\/$/, "");
  const anonKey = envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_ANON_KEY");
  const serviceKey = envValue("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !anonKey || !serviceKey) {
    return send(res, 503, {
      error:
        "O convite de usuários ainda não foi ativado no servidor. Configure as variáveis do Supabase na Vercel e tente novamente.",
    });
  }

  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return send(res, 401, { error: "Autenticação necessária." });
  }

  try {
    const body = parseBody(req);
    const action = cleanText(body.acao || body.action, 30).toLowerCase();
    if (!ACTIONS.includes(action)) {
      throw new RequestError(400, "Ação inválida. Atualize a página e tente novamente.");
    }

    const admin = createSupabaseAdmin({ supabaseUrl, anonKey, serviceKey });
    const authUser = await admin.getCaller(token);
    const caller = await admin.getProfileById(authUser.id);
    assertCanManage(caller);
    await admin.assertMigrationReady(caller.id);

    if (action === "convidar") {
      const input = readUserInput(body, { requireEmail: true });
      if (input.email === cleanEmail(authUser.email) || input.email === cleanEmail(caller.email)) {
        throw new RequestError(
          409,
          "Este é o e-mail do seu próprio acesso. Use o e-mail da pessoa que vai entrar na empresa."
        );
      }
      const existing = await admin.getProfileByEmail(input.email);

      if (existing && existing.empresa_id !== caller.empresa_id) {
        throw new RequestError(
          409,
          "Este e-mail já está vinculado a outra empresa e não pode ser convidado para esta conta."
        );
      }

      assertNoPrivilegeEscalation(caller, existing, input.cargo, input.permissoes);

      if (existing && !existing.convite_pendente) {
        throw new RequestError(
          409,
          "Este e-mail já é usuário desta empresa. Edite o acesso na lista de usuários."
        );
      }

      if (existing) {
        if (existing.status !== "ativo") {
          throw new RequestError(
            409,
            "Este usuário está desativado. Reative o acesso antes de reenviar o convite."
          );
        }
        await admin.invite(input.email, {
          nome: input.nome,
          empresa_id: caller.empresa_id,
          cargo: input.cargo,
        });
        const updated = await admin.updateProfile(existing.id, caller.empresa_id, {
          nome: input.nome,
          cargo: input.cargo,
          permissoes: input.permissoes,
          status: "ativo",
          convite_pendente: true,
          convite_enviado_em: new Date().toISOString(),
          editado_por: caller.id,
          editado_em: new Date().toISOString(),
        });
        return send(res, 200, {
          ok: true,
          message: "Convite reenviado e permissões atualizadas.",
          user: publicUser(updated),
        });
      }

      const existingAuthUser = await admin.findAuthUserByEmail(input.email);
      if (existingAuthUser) {
        throw new RequestError(
          409,
          "Este e-mail já possui uma conta de acesso sem vínculo com esta empresa. Por segurança, ele não foi vinculado automaticamente."
        );
      }

      const invited = await admin.invite(input.email, {
        nome: input.nome,
        empresa_id: caller.empresa_id,
        cargo: input.cargo,
      });

      const profileAfterInvite = await admin.getProfileById(invited.id);
      if (profileAfterInvite?.id === caller.id) {
        throw new RequestError(
          409,
          "Este é o e-mail do seu próprio acesso. Use o e-mail da pessoa que vai entrar na empresa."
        );
      }
      if (profileAfterInvite) {
        if (profileAfterInvite.empresa_id !== caller.empresa_id) {
          throw new RequestError(
            409,
            "Este e-mail já está vinculado a outra empresa e não pode ser convidado para esta conta."
          );
        }
        const updated = await admin.updateProfile(profileAfterInvite.id, caller.empresa_id, {
          nome: input.nome,
          cargo: input.cargo,
          permissoes: input.permissoes,
          status: "ativo",
          convite_pendente: true,
          convite_enviado_em: new Date().toISOString(),
          editado_por: caller.id,
          editado_em: new Date().toISOString(),
        });
        return send(res, 200, {
          ok: true,
          message: "Convite reenviado e permissões atualizadas.",
          user: publicUser(updated),
        });
      }

      let created;
      try {
        created = await admin.insertProfile({
          id: invited.id,
          empresa_id: caller.empresa_id,
          nome: input.nome,
          email: input.email,
          cargo: input.cargo,
          permissoes: input.permissoes,
          status: "ativo",
          convite_pendente: true,
          convite_enviado_em: new Date().toISOString(),
          criado_por: caller.id,
          editado_por: caller.id,
          editado_em: new Date().toISOString(),
        });
      } catch (error) {
        // Nunca apaga a conta Auth aqui: se o convite retornou um usuário
        // que já existia, apagar poderia remover um acesso válido. Uma nova
        // tentativa encontra o perfil e conclui o vínculo com segurança.
        throw error;
      }

      return send(res, 201, {
        ok: true,
        message: "Convite enviado. A pessoa vai definir a própria senha pelo e-mail recebido.",
        user: publicUser(created),
      });
    }

    const target = await resolveTarget(admin, caller, body);

    if (action === "atualizar") {
      const input = readUserInput({
        ...body,
        email: target.email,
        status: body.status || target.status,
      });
      assertNoPrivilegeEscalation(caller, target, input.cargo, input.permissoes);
      assertSelfProtection(caller, target, input.cargo, input.permissoes, input.status);
      await assertLastAdminProtected(admin, caller, target, input.cargo, input.status);

      const updated = await admin.updateProfile(target.id, caller.empresa_id, {
        nome: input.nome,
        cargo: input.cargo,
        permissoes: input.permissoes,
        status: input.status,
        editado_por: caller.id,
        editado_em: new Date().toISOString(),
      });
      await admin.setAuthBan(target.id, input.status !== "ativo");
      return send(res, 200, {
        ok: true,
        message: "Usuário atualizado.",
        user: publicUser(updated),
      });
    }

    if (action === "reenviar") {
      assertNoPrivilegeEscalation(
        caller,
        target,
        target.cargo,
        effectivePermissions(target)
      );
      if (target.status !== "ativo") {
        throw new RequestError(
          409,
          "Este usuário está desativado. Reative o acesso antes de reenviar o convite."
        );
      }
      if (!target.convite_pendente) {
        throw new RequestError(
          409,
          "Este usuário já concluiu o primeiro acesso. Não é necessário reenviar o convite."
        );
      }

      await admin.invite(target.email, {
        nome: target.nome,
        empresa_id: caller.empresa_id,
        cargo: target.cargo,
      });
      const updated = await admin.updateProfile(target.id, caller.empresa_id, {
        convite_pendente: true,
        convite_enviado_em: new Date().toISOString(),
        editado_por: caller.id,
        editado_em: new Date().toISOString(),
      });
      return send(res, 200, {
        ok: true,
        message: "Convite reenviado.",
        user: publicUser(updated),
      });
    }

    if (action === "desativar") {
      assertNoPrivilegeEscalation(
        caller,
        target,
        target.cargo,
        effectivePermissions(target)
      );
      assertSelfProtection(
        caller,
        target,
        target.cargo,
        effectivePermissions(target),
        "inativo"
      );
      await assertLastAdminProtected(admin, caller, target, target.cargo, "inativo");

      const updated = await admin.updateProfile(target.id, caller.empresa_id, {
        status: "inativo",
        editado_por: caller.id,
        editado_em: new Date().toISOString(),
      });
      await admin.setAuthBan(target.id, true);
      return send(res, 200, {
        ok: true,
        message: "Acesso desativado.",
        user: publicUser(updated),
      });
    }

    if (action === "reativar") {
      assertNoPrivilegeEscalation(
        caller,
        target,
        target.cargo,
        effectivePermissions(target)
      );
      const updated = await admin.updateProfile(target.id, caller.empresa_id, {
        status: "ativo",
        editado_por: caller.id,
        editado_em: new Date().toISOString(),
      });
      await admin.setAuthBan(target.id, false);
      return send(res, 200, {
        ok: true,
        message: target.convite_pendente
          ? "Acesso reativado. Reenvie o convite para a pessoa definir a senha."
          : "Acesso reativado.",
        user: publicUser(updated),
      });
    }

    throw new RequestError(400, "Ação inválida. Atualize a página e tente novamente.");
  } catch (error) {
    if (error instanceof RequestError) {
      return send(res, error.status, { error: error.message });
    }
    console.error("[BOAMEC] Erro interno ao gerenciar usuários:", error?.message || error);
    return send(res, 500, {
      error: "Não foi possível concluir a operação agora. Tente novamente.",
    });
  }
}
