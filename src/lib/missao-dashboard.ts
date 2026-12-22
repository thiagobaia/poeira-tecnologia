import "server-only";

import { toDateKeyBR } from "@/lib/agenda-date";
import { prisma } from "@/lib/prisma";

/**
 * Missões do dashboard: uma ação sugerida por vez, nunca obrigatória.
 * Mostra a primeira aplicável que o dono não pulou (×).
 */

export const MISSOES_IDS = [
  "primeiro-atendimento",
  "primeira-meta",
  "semana-completa",
  "meu-site",
  "produtos",
] as const;

export type MissaoId = (typeof MISSOES_IDS)[number];

export type MissaoAcao = "registrar" | "criar-meta" | "montar-site" | "ativar-produtos";

export type Missao = {
  id: MissaoId;
  icone: string;
  texto: string;
  acao: { tipo: MissaoAcao; rotulo: string } | null;
};

export function isMissaoId(valor: string): valor is MissaoId {
  return (MISSOES_IDS as readonly string[]).includes(valor);
}

export function lerMissoesPuladas(valor: unknown): MissaoId[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((v): v is MissaoId => typeof v === "string" && isMissaoId(v));
}

type EstadoMissoes = {
  atendimentos: number;
  metas: number;
  diasComAtendimento: number;
  modulosAtivos: readonly string[];
  /** Site já tem foto de capa: o dono passou pelo Meu Site. */
  siteComFotos: boolean;
  puladas: readonly string[];
};

export function escolherMissao(e: EstadoMissoes): Missao | null {
  const candidatas: Array<Missao & { cumprida: boolean }> = [
    {
      id: "primeiro-atendimento",
      icone: "✂️",
      texto: "Registre seu primeiro cliente",
      acao: { tipo: "registrar", rotulo: "Registrar" },
      cumprida: e.atendimentos >= 1,
    },
    {
      id: "primeira-meta",
      icone: "🎯",
      texto: "Crie uma meta — em quantos dias você compra o que quiser?",
      acao: { tipo: "criar-meta", rotulo: "Criar meta" },
      cumprida: e.metas >= 1,
    },
    {
      id: "semana-completa",
      icone: "📊",
      texto: "Registre a semana toda e descubra qual dia dá mais lucro",
      acao: null,
      cumprida: e.diasComAtendimento >= 7,
    },
    {
      id: "meu-site",
      icone: "🌐",
      // O site já nasce no ar; a missão é deixar com a cara da barbearia.
      texto: "Seu site já está no ar — coloque suas fotos e apareça no Google",
      acao: { tipo: "montar-site", rotulo: "Abrir meu site" },
      cumprida: e.siteComFotos,
    },
    {
      id: "produtos",
      icone: "🧴",
      texto: "Vende produto na barbearia? Registra junto com o corte",
      acao: { tipo: "ativar-produtos", rotulo: "Ativar produtos" },
      // Só faz sentido depois de pegar o ritmo (+10 atendimentos).
      cumprida: e.modulosAtivos.includes("produtos") || e.atendimentos <= 10,
    },
  ];
  const missao = candidatas.find((m) => !m.cumprida && !e.puladas.includes(m.id));
  if (!missao) return null;
  return { id: missao.id, icone: missao.icone, texto: missao.texto, acao: missao.acao };
}

export async function getMissaoDashboard(unidadeId: string): Promise<Missao | null> {
  const unidade = await prisma.unidade.findUnique({
    where: { id: unidadeId },
    select: { modulosAtivos: true, missoesPuladas: true },
  });
  if (!unidade) return null;

  const [atendimentos, metas, datas, site] = await Promise.all([
    prisma.agendamento.count({ where: { unidadeId, status: "COMPARECEU" } }),
    prisma.metaCaixinha.count({ where: { unidadeId } }),
    prisma.agendamento.findMany({
      where: { unidadeId, status: "COMPARECEU" },
      select: { dataHoraInicio: true },
      orderBy: { dataHoraInicio: "desc" },
      take: 500,
    }),
    prisma.tenantSiteConfig.findUnique({
      where: { unidadeId },
      select: { fotoCapa: true, fotosHero: true },
    }),
  ]);
  const diasComAtendimento = new Set(datas.map((d) => toDateKeyBR(d.dataHoraInicio))).size;

  return escolherMissao({
    atendimentos,
    metas,
    diasComAtendimento,
    modulosAtivos: unidade.modulosAtivos,
    siteComFotos: Boolean(site?.fotoCapa) || (site?.fotosHero.length ?? 0) > 0,
    puladas: lerMissoesPuladas(unidade.missoesPuladas),
  });
}
