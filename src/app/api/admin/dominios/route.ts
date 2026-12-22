import { AccountStatus, DominioStatus } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { urlPainelCloudflareCustomHostnames } from "@/lib/cloudflare-custom-hostname";
import { serializarDominio } from "@/lib/dominio-proprio-server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const busca = searchParams.get("busca")?.trim() ?? "";
  const status = searchParams.get("status")?.trim() ?? "";
  const nicho = searchParams.get("nicho")?.trim() ?? "";

  const dominios = await prisma.dominioCustom.findMany({
    where: {
      ...(status && status !== "todos"
        ? { dominioStatus: status as DominioStatus }
        : {}),
      ...(busca
        ? {
            OR: [
              { dominio: { contains: busca, mode: "insensitive" } },
              { account: { email: { contains: busca, mode: "insensitive" } } },
              { account: { nome: { contains: busca, mode: "insensitive" } } },
              {
                unidades: {
                  some: {
                    unidade: {
                      nome: { contains: busca, mode: "insensitive" },
                    },
                  },
                },
              },
            ],
          }
        : {}),
      ...(nicho && nicho !== "todos"
        ? {
            OR: [
              { account: { nicho: nicho as never } },
              { unidades: { some: { unidade: { nicho: nicho as never } } } },
            ],
          }
        : {}),
    },
    include: {
      account: {
        select: {
          id: true,
          nome: true,
          email: true,
          status: true,
          nicho: true,
          subscriptions: {
            where: { status: "ATIVA" },
            include: { plan: { select: { nome: true } } },
            take: 1,
            orderBy: { criadaEm: "desc" },
          },
        },
      },
      unidades: {
        include: {
          unidade: {
            select: {
              id: true,
              nome: true,
              nicho: true,
              subdominio: { select: { slug: true } },
            },
          },
        },
      },
    },
    orderBy: { criadoEm: "desc" },
  });

  const resumo = {
    total: dominios.length,
    ativos: dominios.filter((d) => d.dominioStatus === DominioStatus.ATIVO)
      .length,
    pendentes: dominios.filter(
      (d) =>
        d.dominioStatus === DominioStatus.PENDENTE ||
        d.dominioStatus === DominioStatus.PROPAGANDO,
    ).length,
    erros: dominios.filter(
      (d) =>
        d.dominioStatus === DominioStatus.ERRO_DNS ||
        d.dominioStatus === DominioStatus.ERRO,
    ).length,
    desconectados: dominios.filter(
      (d) => d.dominioStatus === DominioStatus.DESCONECTADO,
    ).length,
  };

  // Subdomínios que ainda são só de prévia (sem conta), separados dos domínios próprios.
  const previasSub = await prisma.subdominio.findMany({
    where: {
      accountId: null,
      previaId: { not: null },
      ...(busca ? { slug: { contains: busca, mode: "insensitive" } } : {}),
    },
    select: {
      slug: true,
      createdAt: true,
      previa: { select: { id: true, status: true, expiraEm: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return NextResponse.json({
    previas: previasSub.map((p) => ({
      slug: p.slug,
      previaId: p.previa?.id ?? null,
      status: p.previa?.status ?? null,
      expiraEm: p.previa?.expiraEm ?? null,
      criadoEm: p.createdAt,
    })),
    resumo,
    cloudflareUrl: urlPainelCloudflareCustomHostnames(),
    dominios: dominios.map((d) => ({
      ...serializarDominio(d, { visao: "admin" }),
      conta: {
        id: d.account.id,
        nome: d.account.nome,
        email: d.account.email,
        status: d.account.status as AccountStatus,
        nicho: d.account.nicho,
        plano: d.account.subscriptions[0]?.plan.nome ?? "—",
      },
    })),
  });
}
