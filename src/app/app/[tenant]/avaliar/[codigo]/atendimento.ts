import "server-only";

import { lerCodigoAvaliacao } from "@/lib/avaliacao-link";
import { prisma } from "@/lib/prisma";

const NOVENTA_DIAS = 90 * 86_400_000;

/** Atendimento do link: assinado, deste site, já feito e dos últimos 90 dias. */
export async function atendimentoDoCodigo(tenant: string, codigo: string) {
  const id = lerCodigoAvaliacao(codigo);
  if (!id) return null;
  const a = await prisma.agendamento.findFirst({
    where: { id, status: "COMPARECEU", unidade: { subdominio: { slug: tenant } }, dataHoraInicio: { gte: new Date(Date.now() - NOVENTA_DIAS) } },
    select: {
      id: true,
      accountId: true,
      unidadeId: true,
      dataHoraInicio: true,
      cliente: { select: { id: true, nome: true, telefone: true } },
      profissional: { select: { nome: true } },
      servico: { select: { nome: true } },
      itens: { select: { servico: { select: { nome: true } } } },
      unidade: { select: { nome: true } },
    },
  });
  if (!a) return null;
  const feita = await prisma.avaliacao.findUnique({ where: { agendamentoId: id }, select: { id: true } });
  return {
    ...a,
    negocio: a.unidade?.nome ?? "",
    servico: a.itens.length ? a.itens.map((i) => i.servico.nome).join(" + ") : (a.servico?.nome ?? ""),
    profissional: a.profissional.nome,
    jaAvaliou: Boolean(feita),
  };
}
