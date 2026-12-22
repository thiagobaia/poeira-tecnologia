import "server-only";

import { comissaoPadraoDoNicho, horarioPadraoDoNicho, type HorarioPadrao } from "@/lib/padroes-nicho";
import { prisma } from "@/lib/prisma";
import { dateToTimeString } from "@/lib/validations/profissional";
import type { DiaSemana } from "@/generated/prisma/client";

/**
 * "Seu negócio está X% pronto": o checklist que o próprio sistema mostra.
 * Cada item tem peso; só conta o que se aplica ao negócio (comissão, por
 * exemplo, só com 2+ profissionais).
 */

export type NegocioProntoItemId = "horario" | "servicos" | "contas" | "comissao" | "link" | "meta" | "agendamento";

export type NegocioProntoItem = {
  id: NegocioProntoItemId;
  titulo: string;
  descricao: string;
  feito: boolean;
  peso: number;
};

export type NegocioProntoServico = { id: string; nome: string; preco: number; duracaoMinutos: number; ativo: boolean };
export type NegocioProntoProfissional = { id: string; nome: string; percentual: number | null };

export type NegocioPronto = {
  percentual: number;
  itens: NegocioProntoItem[];
  /** Pré-preenchimentos das gavetas (nenhum formulário abre vazio). */
  horario: HorarioPadrao & { atual: { dias: DiaSemana[]; inicio: string; fim: string } | null };
  servicos: NegocioProntoServico[];
  profissionais: NegocioProntoProfissional[];
  comissaoPadrao: number;
  nicho: string | null;
  subSegmento: string | null;
};

const PESOS: Record<NegocioProntoItemId, number> = {
  horario: 20,
  servicos: 20,
  agendamento: 20,
  contas: 15,
  comissao: 10,
  meta: 10,
  link: 10,
};

export async function getNegocioPronto(unidadeId: string): Promise<NegocioPronto> {
  const [unidade, horarios, servicos, profissionais, agendamentos, contasFixas, metas] = await Promise.all([
    prisma.unidade.findUniqueOrThrow({
      where: { id: unidadeId },
      select: {
        nicho: true,
        subSegmento: true,
        linkCompartilhadoEm: true,
        horarioConfirmadoEm: true,
        precosConfirmadosEm: true,
      },
    }),
    prisma.horarioFuncionamento.findMany({
      where: { unidadeId },
      select: { diaSemana: true, horaInicio: true, horaFim: true },
    }),
    prisma.servico.findMany({
      where: { unidadeId, tipo: "PADRAO" },
      orderBy: { id: "asc" },
      select: { id: true, nome: true, preco: true, duracaoMinutos: true, ativo: true },
    }),
    prisma.profissional.findMany({
      where: { unidadeId, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, percentualComissao: true },
    }),
    prisma.agendamento.count({ where: { unidadeId } }),
    prisma.contaRecorrente.count({ where: { unidadeId, ativo: true } }),
    prisma.metaCaixinha.count({ where: { unidadeId } }),
  ]);

  const padrao = horarioPadraoDoNicho(unidade.nicho, unidade.subSegmento);
  const ativos = servicos.filter((s) => s.ativo);
  const servicosOk =
    Boolean(unidade.precosConfirmadosEm) ||
    (ativos.length > 0 && ativos.every((s) => Number(s.preco) > 0 && s.duracaoMinutos > 0));
  const comEquipe = profissionais.length >= 2;

  const itens: NegocioProntoItem[] = [
    {
      id: "horario",
      titulo: "Horário de funcionamento",
      descricao: `Você atende ${padrao.frase}?`,
      feito: horarios.length > 0 || Boolean(unidade.horarioConfirmadoEm),
      peso: PESOS.horario,
    },
    {
      id: "servicos",
      titulo: "Serviços com preço e duração",
      descricao: "Confira os preços que vieram do cadastro.",
      feito: servicosOk,
      peso: PESOS.servicos,
    },
    {
      id: "contas",
      titulo: "Contas fixas do mês",
      descricao: "Quanto custa manter o negócio aberto? Aluguel, água, luz…",
      feito: contasFixas > 0,
      peso: PESOS.contas,
    },
    ...(comEquipe
      ? [
          {
            id: "comissao" as const,
            titulo: "Comissão da equipe",
            descricao: "Quanto cada profissional ganha por atendimento.",
            feito: profissionais.every((p) => p.percentualComissao !== null),
            peso: PESOS.comissao,
          },
        ]
      : []),
    {
      id: "link",
      titulo: "Link do site no Instagram e WhatsApp",
      descricao: "Copie e cole na bio e no status.",
      feito: Boolean(unidade.linkCompartilhadoEm),
      peso: PESOS.link,
    },
    {
      id: "meta",
      titulo: "Primeira meta",
      descricao: "Pra que você quer juntar dinheiro? O sistema diz quanto separar por semana.",
      feito: metas > 0,
      peso: PESOS.meta,
    },
    {
      id: "agendamento",
      titulo: "Primeiro agendamento",
      descricao: "Marque um horário pra ver a agenda funcionando.",
      feito: agendamentos > 0,
      peso: PESOS.agendamento,
    },
  ];

  const total = itens.reduce((a, i) => a + i.peso, 0);
  const feito = itens.filter((i) => i.feito).reduce((a, i) => a + i.peso, 0);
  const primeiro = horarios[0];

  return {
    percentual: total > 0 ? Math.round((feito / total) * 100) : 100,
    itens,
    horario: {
      ...padrao,
      atual: primeiro
        ? {
            dias: [...new Set(horarios.map((h) => h.diaSemana))],
            inicio: dateToTimeString(primeiro.horaInicio),
            fim: dateToTimeString(primeiro.horaFim),
          }
        : null,
    },
    servicos: servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      preco: Number(s.preco),
      duracaoMinutos: s.duracaoMinutos,
      ativo: s.ativo,
    })),
    profissionais: profissionais.map((p) => ({
      id: p.id,
      nome: p.nome,
      percentual: p.percentualComissao === null ? null : Number(p.percentualComissao),
    })),
    comissaoPadrao: comissaoPadraoDoNicho(unidade.nicho),
    nicho: unidade.nicho,
    subSegmento: unidade.subSegmento,
  };
}
