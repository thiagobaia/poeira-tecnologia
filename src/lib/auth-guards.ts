import { auth } from "@/lib/auth";
import { getPostLoginPath } from "@/lib/post-login-path";
import {
  getTenantLoginPath,
  resolveTenantAccount,
} from "@/lib/tenant-auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function requireAuth(loginRedirect?: string) {
  const session = await auth();

  if (!session?.user?.id) {
    const dest = loginRedirect
      ? `/login?redirect=${encodeURIComponent(loginRedirect)}`
      : "/login";
    redirect(dest);
  }

  return session;
}

export async function requireSuperAdmin() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role === "ATENDENTE") {
    redirect(getPostLoginPath("ATENDENTE", session.user.cargo));
  }

  if (session.user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  return session;
}

export async function requireSuperAdminOrAtendente() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (
    session.user.role !== "SUPER_ADMIN" &&
    session.user.role !== "ATENDENTE"
  ) {
    redirect("/dashboard");
  }

  return session;
}

export async function requireSuperAdminOrAtendenteAction() {
  const session = await auth();

  if (
    !session?.user ||
    (session.user.role !== "SUPER_ADMIN" &&
      session.user.role !== "ATENDENTE")
  ) {
    throw new Error("Acesso negado.");
  }

  return session;
}

export async function requireSuperAdminAction() {
  const session = await auth();

  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    throw new Error("Acesso negado.");
  }

  return session;
}

export async function requireClientAdminAction() {
  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Acesso negado.");
  }

  return session;
}

/** Qualquer sessão válida. Role não prende o usuário num painel. */
export async function requireClientAdmin(loginRedirect?: string) {
  return requireAuth(loginRedirect);
}

/**
 * Proteção de rotas do tenant (/app/[tenant]/*).
 *
 * OBRIGATÓRIO em toda página autenticada do tenant. Rotas novas devem ficar em
 * `app/[tenant]/(protected)/` — o layout desse grupo já chama este guard.
 * A rota `/app/[tenant]/login` fica fora do grupo e não usa este guard.
 */
export async function requireTenantUser(tenantSlug: string) {
  const account = await resolveTenantAccount(tenantSlug);
  const session = await auth();

  if (
    !session?.user?.accountId ||
    session.user.accountId !== account.id
  ) {
    const headersList = await headers();
    const loginPath = getTenantLoginPath(
      tenantSlug,
      headersList,
      headersList.get("host"),
    );
    redirect(loginPath);
  }

  return { session, account };
}

export async function requireTenantUserAction(tenantSlug: string) {
  const account = await resolveTenantAccount(tenantSlug);
  const session = await auth();

  if (
    !session?.user?.accountId ||
    session.user.accountId !== account.id
  ) {
    throw new Error("Acesso negado.");
  }

  return { session, account };
}

/** Guard para API routes do tenant — retorna null em vez de redirect. */
export async function requireTenantUserApi(tenantSlug: string) {
  try {
    return await requireTenantUserAction(tenantSlug);
  } catch {
    return null;
  }
}
