import {
  ACESSO_ADMIN_COOKIE,
  apagarCookieAcessoAdmin,
  lerCookieAcessoAdmin,
  origemDoRequest,
} from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

/**
 * Encerra o "acessar como cliente". Qualquer um pode chamar para apagar o
 * cookie; só o SUPER_ADMIN dono do cookie fecha o log.
 */
export async function POST(request: Request) {
  const session = await auth();
  const acesso = lerCookieAcessoAdmin((await cookies()).get(ACESSO_ADMIN_COOKIE)?.value);

  if (acesso && session?.user?.role === "SUPER_ADMIN" && session.user.id === acesso.adminId) {
    await prisma.acessoAdminLog.updateMany({
      where: { adminId: acesso.adminId, accountId: acesso.accountId, encerradoEm: null },
      data: { encerradoEm: new Date() },
    });
  }

  // Saindo da demo do contato frio: volta pra lista de demos.
  const demo = acesso
    ? await prisma.account.findUnique({ where: { id: acesso.accountId }, select: { isDemo: true } })
    : null;
  const destino =
    session?.user?.role === "SUPER_ADMIN"
      ? demo?.isDemo
        ? "/admin/prospeccao/contato-frio"
        : "/admin/contas"
      : "/";
  return apagarCookieAcessoAdmin(NextResponse.redirect(new URL(destino, origemDoRequest(request)), 303));
}
