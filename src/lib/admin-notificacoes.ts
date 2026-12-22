import { AccountStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const TIPOS_NOTIFICACAO_ADMIN = [
  "NOVA_CONTA",
  "COMPRA_FERRAMENTA",
  "NOVO_AFILIADO",
  "TRIAL_VENCENDO",
  "CHAMADO",
  "CONTRATO_SERVICO",
  "CANCELAMENTO",
  "PEDIU_CONFIGURACAO",
  "CONTATO_FRIO_CONVERTIDO",
  "NOVO_LEAD",
  "PREVIA_PAGA",
] as const;

export type TipoNotificacaoAdmin = (typeof TIPOS_NOTIFICACAO_ADMIN)[number];

export type NotificacaoAdminDTO = {
  id: string;
  tipo: string;
  titulo: string;
  descricao: string | null;
  lida: boolean;
  url: string | null;
  criadaEm: string;
};

export type NotificacoesAdminPayload = {
  itens: NotificacaoAdminDTO[];
  naoLidas: number;
};

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Registra uma notificação no sino do Admin. Nunca lança: é efeito colateral e
 * não pode derrubar cadastro, webhook ou checkout. Com `chave`, reprocessar o
 * mesmo evento não duplica.
 */
export async function notificarAdmin(opts: {
  tipo: TipoNotificacaoAdmin;
  titulo: string;
  descricao?: string | null;
  url?: string | null;
  chave?: string;
  adminId?: string | null;
}): Promise<void> {
  const data = {
    tipo: opts.tipo,
    titulo: opts.titulo,
    descricao: opts.descricao ?? null,
    url: opts.url ?? null,
    adminId: opts.adminId ?? null,
  };
  try {
    if (opts.chave) {
      await prisma.adminNotificacao.upsert({
        where: { chave: opts.chave },
        create: { ...data, chave: opts.chave },
        update: {},
      });
    } else {
      await prisma.adminNotificacao.create({ data });
    }
  } catch (err) {
    console.error("[admin-notificacao]", opts.tipo, err);
  }
}

/**
 * Cria "Trial vencendo" para trials que expiram hoje ou amanhã. Idempotente
 * (chave por conta + data de expiração) — roda no cron de trials e, com
 * throttle, ao carregar o sino, para não depender da frequência do cron.
 */
export async function sincronizarNotificacoesTrialVencendo(
  agora: Date = new Date(),
): Promise<number> {
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const amanha = new Date(hoje.getTime() + DIA_MS);
  const limite = new Date(hoje.getTime() + 2 * DIA_MS);

  const contas = await prisma.account.findMany({
    where: {
      isDemo: false,
      status: AccountStatus.TRIAL,
      excluida: false,
      trialExpiraEm: { gte: agora, lt: limite },
    },
    select: { id: true, nome: true, trialExpiraEm: true },
  });
  if (contas.length === 0) return 0;

  const resultado = await prisma.adminNotificacao.createMany({
    data: contas.map((c) => {
      const expira = c.trialExpiraEm ?? agora;
      const quando = expira < amanha ? "hoje" : "amanhã";
      return {
        tipo: "TRIAL_VENCENDO",
        titulo: `Trial vencendo: ${c.nome} expira ${quando}`,
        url: "/admin/dashboard/trials?filtro=vencendo",
        chave: `trial-vencendo:${c.id}:${expira.toISOString().slice(0, 10)}`,
      };
    }),
    skipDuplicates: true,
  });
  return resultado.count;
}

let ultimaSincronizacaoTrial = 0;
const INTERVALO_SINCRONIZACAO_TRIAL_MS = 5 * 60 * 1000;

/** Últimas notificações do sino + total de não lidas. Falha → sino vazio. */
export async function carregarNotificacoesAdmin(
  adminId: string,
  limite = 10,
): Promise<NotificacoesAdminPayload> {
  try {
    if (Date.now() - ultimaSincronizacaoTrial > INTERVALO_SINCRONIZACAO_TRIAL_MS) {
      ultimaSincronizacaoTrial = Date.now();
      await sincronizarNotificacoesTrialVencendo();
    }

    const where = { OR: [{ adminId: null }, { adminId }] };
    const [itens, naoLidas] = await Promise.all([
      prisma.adminNotificacao.findMany({
        where,
        orderBy: { criadaEm: "desc" },
        take: limite,
      }),
      prisma.adminNotificacao.count({ where: { ...where, lida: false } }),
    ]);

    return {
      itens: itens.map((n) => ({
        id: n.id,
        tipo: n.tipo,
        titulo: n.titulo,
        descricao: n.descricao,
        lida: n.lida,
        url: n.url,
        criadaEm: n.criadaEm.toISOString(),
      })),
      naoLidas,
    };
  } catch (err) {
    console.error("[admin-notificacao] falha ao carregar", err);
    return { itens: [], naoLidas: 0 };
  }
}
