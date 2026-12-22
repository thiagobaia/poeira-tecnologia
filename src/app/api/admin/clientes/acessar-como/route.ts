import {
  ACESSO_ADMIN_COOKIE,
  criarCookieAcessoAdmin,
  lerCookieAcessoAdmin,
  origemDoRequest,
  opcoesCookieAcessoAdmin,
} from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** SUPER_ADMIN abre o painel de uma conta ("acessar como cliente"). */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const accountId = String(form?.get("accountId") ?? "").trim();
  if (!accountId) {
    return NextResponse.json({ error: "Conta não informada." }, { status: 400 });
  }

  const unidade = await prisma.unidade.findFirst({
    where: { accountId, ativa: true, subdominio: { isNot: null } },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: { subdominio: { select: { slug: true } } },
  });
  const slug = unidade?.subdominio?.slug;
  if (!slug) {
    return NextResponse.json({ error: "Conta sem painel." }, { status: 404 });
  }

  // Trocar de conta sem sair antes: fecha o acesso anterior deste admin.
  await prisma.acessoAdminLog.updateMany({
    where: { adminId: session.user.id, encerradoEm: null },
    data: { encerradoEm: new Date() },
  });
  await prisma.acessoAdminLog.create({
    data: { adminId: session.user.id, accountId },
  });

  const valor = criarCookieAcessoAdmin(accountId, session.user.id);
  const exp = lerCookieAcessoAdmin(valor)!.exp;
  const response = NextResponse.redirect(new URL(`/app/${slug}/painel`, origemDoRequest(request)), 303);
  response.cookies.set(ACESSO_ADMIN_COOKIE, valor, opcoesCookieAcessoAdmin(exp));
  return response;
}
