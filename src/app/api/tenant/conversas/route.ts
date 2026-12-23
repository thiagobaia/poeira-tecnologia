import { getEstado } from "@/lib/baileys-sessions";
import { acessoConversas, erro } from "@/lib/conversas/acesso";
import { ETAPAS, ehEtapa } from "@/lib/conversas/conversas";
import { iaParada } from "@/lib/conversas/ia-chave";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Lista de conversas da unidade, com o total de cada etapa. */
export async function GET(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const params = new URL(request.url).searchParams;
  const etapa = params.get("etapa");
  const busca = params.get("q")?.trim().slice(0, 60) ?? "";

  // Conversa aberta pelo painel e ainda sem nenhuma mensagem não é conversa.
  const daUnidade = { unidadeId: a.unidadeId, ultimaPrevia: { not: null } };
  const where = {
    ...daUnidade,
    ...(ehEtapa(etapa) ? { etapa } : {}),
    ...(busca
      ? { OR: [{ nome: { contains: busca, mode: "insensitive" as const } }, { telefone: { contains: busca.replace(/\D/g, "") || busca } }] }
      : {}),
  };
  const [conversas, porEtapa, esperandoPorEtapa, site, oficial, parada] = await Promise.all([
    prisma.conversaWa.findMany({
      where,
      orderBy: { ultimaMensagemEm: "desc" },
      take: 200,
      select: { id: true, nome: true, telefone: true, etapa: true, naoLidas: true, ultimaMensagemEm: true, ultimaPrevia: true, iaLigada: true, clienteId: true },
    }),
    prisma.conversaWa.groupBy({ by: ["etapa"], where: daUnidade, _count: true }),
    // Quem mandou mensagem e ninguém leu ainda: é o número das bolinhas.
    prisma.conversaWa.groupBy({ by: ["etapa"], where: { ...daUnidade, naoLidas: { gt: 0 } }, _count: true }),
    prisma.tenantSiteConfig.findUnique({ where: { unidadeId: a.unidadeId }, select: { whatsappConectado: true } }),
    prisma.whatsappOficial.findUnique({ where: { unidadeId: a.unidadeId }, select: { ativo: true } }),
    iaParada(a.accountId, a.unidadeId),
  ]);
  const contagem = Object.fromEntries(ETAPAS.map((e) => [e, porEtapa.find((p) => p.etapa === e)?._count ?? 0]));
  const esperando = Object.fromEntries(ETAPAS.map((e) => [e, esperandoPorEtapa.find((p) => p.etapa === e)?._count ?? 0]));

  return NextResponse.json(
    {
      conversas,
      contagem,
      esperando,
      iaParada: parada,
      whatsapp: Boolean(oficial?.ativo) || getEstado(a.unidadeId) === "CONECTADO" || Boolean(site?.whatsappConectado),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const alvo = z.union([
  z.object({ clienteId: z.string().min(1).max(60) }),
  z.object({ telefone: z.string().min(8).max(30), nome: z.string().trim().max(80) }),
]);

/** Acha a conversa do cliente (com ou sem o nono dígito) ou abre uma nova. Não envia nada. */
export async function POST(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const lido = alvo.safeParse(await request.json().catch(() => null));
  if (!lido.success) return erro("Dados inválidos.", 400);

  const cliente =
    "clienteId" in lido.data
      ? await prisma.cliente.findFirst({
          where: { id: lido.data.clienteId, accountId: a.accountId },
          select: { id: true, nome: true, telefone: true },
        })
      : null;
  if ("clienteId" in lido.data && !cliente) return erro("Cliente não encontrado.", 404);
  const nome = cliente?.nome ?? ("nome" in lido.data ? lido.data.nome : "") ?? "";
  const digitos = (cliente?.telefone ?? ("telefone" in lido.data ? lido.data.telefone : "")).replace(/\D/g, "");
  const telefone = digitos.length <= 11 ? `55${digitos}` : digitos;
  if (telefone.length < 12 || telefone.length > 13) return erro("O telefone desse cliente está incompleto. Corrija no cadastro.", 400);

  const candidatas = await prisma.conversaWa.findMany({
    where: { unidadeId: a.unidadeId, telefone: { endsWith: telefone.slice(-8) } },
    select: { id: true, telefone: true, clienteId: true },
  });
  const existente = candidatas.find((c) => c.telefone.slice(0, 4) === telefone.slice(0, 4));
  if (existente) {
    if (cliente && !existente.clienteId) {
      await prisma.conversaWa.update({ where: { id: existente.id }, data: { clienteId: cliente.id } });
    }
    return NextResponse.json({ id: existente.id });
  }
  const dono =
    cliente ??
    (await prisma.cliente.findFirst({
      where: { accountId: a.accountId, telefone: { endsWith: telefone.slice(-8) } },
      select: { id: true, nome: true, telefone: true },
    }));
  const nova = await prisma.conversaWa.upsert({
    where: { unidadeId_telefone: { unidadeId: a.unidadeId, telefone } },
    update: {},
    create: {
      accountId: a.accountId,
      unidadeId: a.unidadeId,
      telefone,
      nome: nome || dono?.nome || null,
      clienteId: dono?.id ?? null,
      etapa: dono ? "CLIENTE" : "NOVO",
    },
    select: { id: true },
  });
  return NextResponse.json({ id: nova.id });
}
