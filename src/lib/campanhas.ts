import type { CargoPlataforma, Prisma, UserRole } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { getPostLoginPath } from "@/lib/post-login-path";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export type SessaoComercial = {
  userId: string;
  role: UserRole;
  cargo: CargoPlataforma | null;
  profissionalId: string;
  nome: string;
  isSuperAdmin: boolean;
};

/** Comercial (cargo) ou SUPER_ADMIN. */
export async function requireComercialOuAdmin(): Promise<SessaoComercial> {
  const session = await auth();
  if (!session?.user) redirect("/login");

  if (session.user.role === "SUPER_ADMIN") {
    return {
      userId: session.user.id,
      role: session.user.role,
      cargo: null,
      profissionalId: session.user.id,
      nome: session.user.name ?? "Admin",
      isSuperAdmin: true,
    };
  }

  if (session.user.role !== "ATENDENTE" || session.user.cargo !== "COMERCIAL") {
    redirect(getPostLoginPath(session.user.role, session.user.cargo));
  }

  const profissional = await prisma.profissionalPlataforma.findFirst({
    where: { userId: session.user.id, ativo: true },
    select: { id: true, nome: true, cargo: true },
  });

  if (!profissional || profissional.cargo !== "COMERCIAL") {
    redirect("/login");
  }

  return {
    userId: session.user.id,
    role: session.user.role,
    cargo: profissional.cargo,
    profissionalId: profissional.id,
    nome: profissional.nome,
    isSuperAdmin: false,
  };
}

export async function registrarCampanhaEvento(params: {
  campanhaId: string;
  tipo: string;
  atorId: string;
  dados?: Prisma.InputJsonValue;
}) {
  await prisma.campanhaEvento.create({
    data: {
      campanhaId: params.campanhaId,
      tipo: params.tipo,
      atorId: params.atorId,
      dadosEmJson: params.dados ?? {},
    },
  });
}

export type PerformanceSparkPoint = {
  data: string;
  assinaturas: number;
  receita: number;
};

export async function carregarMetricasComercialPara(sessao: SessaoComercial) {
  const agora = new Date();
  const seteDias = new Date(agora.getTime() - 7 * 24 * 60 * 60 * 1000);
  const trintaDias = new Date(agora.getTime() - 30 * 24 * 60 * 60 * 1000);
  const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);
  const fimMesAnterior = new Date(inicioMes.getTime() - 1);
  const inicioMesAnterior = new Date(
    fimMesAnterior.getFullYear(),
    fimMesAnterior.getMonth(),
    1,
  );

  const aguardandoWhere = sessao.isSuperAdmin
    ? { status: "EM_REVISAO" as const }
    : { status: "EM_REVISAO" as const, criadaPor: sessao.profissionalId };

  const rascunhosWhere = sessao.isSuperAdmin
    ? { status: "RASCUNHO" as const }
    : { status: "RASCUNHO" as const, criadaPor: sessao.profissionalId };

  const selectCurta = {
    id: true,
    nome: true,
    inicioEm: true,
    fimEm: true,
    atualizadaEm: true,
  } as const;

  const [
    ativas,
    aguardando,
    rascunhos,
    proxima,
    ativasLista,
    aguardandoLista,
    rascunhosLista,
    assinaturasMes,
    assinaturasMesAnterior,
    assinaturasSemana,
    ultimaAguardando,
    atividadeRecente,
  ] = await Promise.all([
    prisma.campanha.count({
      where: {
        status: "APROVADA",
        inicioEm: { lte: agora },
        fimEm: { gte: agora },
      },
    }),
    prisma.campanha.count({ where: aguardandoWhere }),
    prisma.campanha.count({ where: rascunhosWhere }),
    prisma.campanha.findFirst({
      where: {
        status: "APROVADA",
        inicioEm: { gt: agora },
      },
      orderBy: { inicioEm: "asc" },
      select: { id: true, nome: true, inicioEm: true },
    }),
    prisma.campanha.findMany({
      where: {
        status: "APROVADA",
        inicioEm: { lte: agora },
        fimEm: { gte: agora },
      },
      orderBy: { fimEm: "asc" },
      take: 3,
      select: selectCurta,
    }),
    prisma.campanha.findMany({
      where: aguardandoWhere,
      orderBy: { atualizadaEm: "asc" },
      take: 3,
      select: selectCurta,
    }),
    prisma.campanha.findMany({
      where: rascunhosWhere,
      orderBy: { atualizadaEm: "desc" },
      take: 3,
      select: selectCurta,
    }),
    prisma.subscription.aggregate({
      where: {
        campanhaId: { not: null },
        criadaEm: { gte: inicioMes, lte: agora },
      },
      _count: { _all: true },
      _sum: { precoPagoNoMomento: true },
    }),
    prisma.subscription.aggregate({
      where: {
        campanhaId: { not: null },
        criadaEm: { gte: inicioMesAnterior, lte: fimMesAnterior },
      },
      _count: { _all: true },
      _sum: { precoPagoNoMomento: true },
    }),
    prisma.subscription.findMany({
      where: {
        campanhaId: { not: null },
        criadaEm: { gte: seteDias, lte: agora },
      },
      select: { criadaEm: true, precoPagoNoMomento: true },
    }),
    prisma.campanha.findFirst({
      where: aguardandoWhere,
      orderBy: { atualizadaEm: "asc" },
      select: { atualizadaEm: true },
    }),
    prisma.campanhaEvento.findMany({
      where: sessao.isSuperAdmin
        ? undefined
        : { atorId: sessao.profissionalId },
      orderBy: { criadaEm: "desc" },
      take: 5,
      select: {
        id: true,
        tipo: true,
        criadaEm: true,
        campanha: { select: { id: true, nome: true } },
      },
    }),
  ]);

  // Sparkline 7d agrupado por dia (últimos 7 dias)
  const sparkMap = new Map<string, { assinaturas: number; receita: number }>();
  const cursor = new Date(seteDias);
  cursor.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const key = cursor.toISOString().slice(0, 10);
    sparkMap.set(key, { assinaturas: 0, receita: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  for (const s of assinaturasSemana) {
    const key = s.criadaEm.toISOString().slice(0, 10);
    const slot = sparkMap.get(key);
    if (slot) {
      slot.assinaturas += 1;
      slot.receita += Number(s.precoPagoNoMomento);
    }
  }
  const performanceSparkline: PerformanceSparkPoint[] = Array.from(
    sparkMap.entries(),
  ).map(([data, v]) => ({
    data,
    assinaturas: v.assinaturas,
    receita: v.receita,
  }));

  const receitaMes = Number(assinaturasMes._sum.precoPagoNoMomento ?? 0);
  const receitaMesAnterior = Number(
    assinaturasMesAnterior._sum.precoPagoNoMomento ?? 0,
  );
  const totalAssinaturasMes = assinaturasMes._count._all;
  const totalAssinaturasMesAnterior = assinaturasMesAnterior._count._all;

  const variacaoReceita =
    receitaMesAnterior > 0
      ? ((receitaMes - receitaMesAnterior) / receitaMesAnterior) * 100
      : receitaMes > 0
        ? 100
        : 0;

  const variacaoAssinaturas =
    totalAssinaturasMesAnterior > 0
      ? ((totalAssinaturasMes - totalAssinaturasMesAnterior) /
          totalAssinaturasMesAnterior) *
        100
      : totalAssinaturasMes > 0
        ? 100
        : 0;

  // Descontos concedidos no mês (aproximação): comparação com lista de planos.
  // Como não temos snapshot do preço "cheio", usamos precoPagoNoMomento como proxy
  // até termos rastreamento por campanha alvo × preço original.
  const descontosMesEstimado = 0; // exposto separado; UI mostra "em breve" se 0

  return {
    ativas,
    aguardando,
    rascunhos,
    proxima,
    ativasLista,
    aguardandoLista,
    rascunhosLista,
    isSuperAdmin: sessao.isSuperAdmin,
    performance: {
      totalAssinaturasMes,
      receitaMes,
      variacaoReceita,
      variacaoAssinaturas,
      sparkline: performanceSparkline,
    },
    descontosMesEstimado,
    ultimaAguardandoEm: ultimaAguardando?.atualizadaEm ?? null,
    atividadeRecente,
    inicioMes,
    // últimos 30d — usado por outros consumidores se necessário
    janela30d: { inicio: trintaDias, fim: agora },
  };
}

export {
  CAMPANHA_STATUS_LABELS,
  campanhaEditavel,
} from "@/lib/campanhas-shared";
