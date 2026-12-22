import type { CargoPlataforma, UserRole } from "@/generated/prisma/client";
import { reativarContaSeDesativada } from "@/lib/conta-exclusao";
import { prisma } from "@/lib/prisma";
import { consumirPassePainel, PASSE_RAIZ } from "@/lib/painel-handoff";
import { lookupTenantAccount, validateTenantCredentials } from "@/lib/tenant-auth";
import { ACESSO_ADMIN_COOKIE, lerCookieAcessoAdmin } from "@/lib/acesso-admin";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

export { getPostLoginPath } from "@/lib/post-login-path";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "E-mail", type: "email" },
        senha: { label: "Senha", type: "password" },
        tenantSlug: { label: "Tenant", type: "text" },
      },
      async authorize(credentials) {
        const email =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";
        const senha =
          typeof credentials?.senha === "string" ? credentials.senha : "";
        const tenantSlug =
          typeof credentials?.tenantSlug === "string"
            ? credentials.tenantSlug.trim().toLowerCase()
            : "";

        if (!email || !senha) {
          return null;
        }

        if (tenantSlug) {
          const result = await validateTenantCredentials(
            email,
            senha,
            tenantSlug,
          );

          if (!result) {
            return null;
          }

          const { user } = result;

          await prisma.user.update({
            where: { id: user.id },
            data: { ultimoLogin: new Date() },
          });

          return {
            id: user.id,
            name: user.nome,
            email: user.email,
            role: user.role,
            accountId: user.accountId,
            cargo: null,
          };
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user) {
          return null;
        }

        if (user.excluido) {
          return null;
        }

        const senhaValida = await bcrypt.compare(senha, user.senha);

        if (!senhaValida) {
          return null;
        }

        if (user.accountId) {
          const account = await prisma.account.findUnique({
            where: { id: user.accountId },
            select: { excluida: true, desativada: true },
          });
          if (!account || account.excluida) {
            return null;
          }
        }

        await reativarContaSeDesativada({
          userId: user.id,
          accountId: user.accountId,
        });

        await prisma.user.update({
          where: { id: user.id },
          data: { ultimoLogin: new Date() },
        });

        let cargo: CargoPlataforma | null = null;
        if (user.role === "ATENDENTE") {
          const profissional = await prisma.profissionalPlataforma.findFirst({
            where: { userId: user.id, ativo: true },
            select: { cargo: true },
          });
          cargo = profissional?.cargo ?? null;
        }

        return {
          id: user.id,
          name: user.nome,
          email: user.email,
          role: user.role,
          accountId: user.accountId,
          cargo,
        };
      },
    }),
    // Passe de uso único (lib/painel-handoff): entra no painel do subdomínio
    // quem acabou de logar/cadastrar em poeira.tech.
    Credentials({
      id: "handoff",
      name: "handoff",
      credentials: {
        passe: { label: "Passe", type: "text" },
        tenantSlug: { label: "Tenant", type: "text" },
      },
      async authorize(credentials) {
        const passe = typeof credentials?.passe === "string" ? credentials.passe : "";
        const tenantSlug =
          typeof credentials?.tenantSlug === "string"
            ? credentials.tenantSlug.trim().toLowerCase()
            : "";
        if (!passe || !tenantSlug) return null;

        const userId = consumirPassePainel(passe, tenantSlug);
        if (!userId) return null;

        // Passe pro site institucional (ex.: assinar a partir do painel do
        // subdomínio): não há tenant pra conferir, só o dono da conta.
        const raiz = tenantSlug === PASSE_RAIZ;
        const [user, tenant] = await Promise.all([
          prisma.user.findUnique({ where: { id: userId } }),
          raiz ? null : lookupTenantAccount(tenantSlug),
        ]);
        if (
          !user ||
          user.excluido ||
          user.desativado ||
          (raiz
            ? user.role !== "CLIENT_ADMIN" || !user.accountId
            : !tenant || user.accountId !== tenant.account.id)
        ) {
          return null;
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { ultimoLogin: new Date() },
        });

        return {
          id: user.id,
          name: user.nome,
          email: user.email,
          role: user.role,
          accountId: user.accountId,
          cargo: null,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    signOut: "/signout",
  },
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id!;
        token.role = user.role;
        token.accountId = user.accountId;
        token.name = user.name;
        token.cargo = user.cargo ?? null;
      }
      if (token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: {
            nome: true,
            role: true,
            accountId: true,
            excluido: true,
            desativado: true,
            account: {
              select: { excluida: true, desativada: true },
            },
          },
        });
        if (
          !dbUser ||
          dbUser.excluido ||
          dbUser.desativado ||
          dbUser.account?.excluida ||
          dbUser.account?.desativada
        ) {
          return {};
        }
        if (trigger === "update" || !token.name || token.accountId == null) {
          token.name = dbUser.nome;
          token.role = dbUser.role;
          token.accountId = dbUser.accountId;
          if (dbUser.role === "ATENDENTE") {
            const profissional = await prisma.profissionalPlataforma.findFirst({
              where: { userId: token.id as string, ativo: true },
              select: { cargo: true },
            });
            token.cargo = profissional?.cargo ?? null;
          } else {
            token.cargo = null;
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (!token.id) {
        return { ...session, user: undefined as never, expires: new Date(0).toISOString() };
      }
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
        session.user.accountId = token.accountId as string | null;
        session.user.cargo = (token.cargo as CargoPlataforma | null) ?? null;
        session.user.acessoAdmin = null;

        // "Acessar como cliente": só SUPER_ADMIN, só com cookie assinado e
        // emitido para ele. O JWT não muda — apenas a conta que o painel usa.
        if (token.role === "SUPER_ADMIN") {
          try {
            const valor = (await cookies()).get(ACESSO_ADMIN_COOKIE)?.value;
            const acesso = lerCookieAcessoAdmin(valor);
            if (acesso && acesso.adminId === token.id) {
              session.user.accountId = acesso.accountId;
              session.user.acessoAdmin = { accountId: acesso.accountId };
            }
          } catch {
            // Fora de contexto de request: sessão normal.
          }
        }
      }

      return session;
    },
  },
});
