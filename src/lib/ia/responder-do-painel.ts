import "server-only";

import { endOfDayBR, formatarHora, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { getNomeServicos } from "@/lib/agendamento-servicos";
import { contarClientesSumidos } from "@/lib/clientes-listagem";
import { formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";

/** Quando a pergunta foge do que dá pra responder sem IA. */
export const AJUDA_DO_ASSISTENTE =
  "Essa eu ainda não sei responder. Posso te dizer quem está marcado hoje ou amanhã, quem é o próximo, quanto entrou hoje, na semana ou no mês, e quais clientes sumiram.";

const MAX_LINHAS = 15;

function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

type Intencao =
  | { tipo: "agenda"; dias: 0 | 1 }
  | { tipo: "proximo" }
  | { tipo: "dinheiro"; periodo: "hoje" | "semana" | "mes" }
  | { tipo: "sumidos" };

/** Entende o jeito que o dono digita ("quem ta marcado hj"). */
export function entenderPergunta(texto: string): Intencao | null {
  const t = texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Frase comprida ou "como faço": é dúvida de uso, não pedido de número.
  if (!t || t.split(" ").length > 14 || /\b(como|onde|porque|por que)\b/.test(t)) return null;
  // Período que não sabemos calcular: melhor não chutar com o dado errado.
  if (/\b(ontem|passad[oa]|anteontem|ano|outr[oa]|previsao|previsto)\b/.test(t)) return null;

  if (/\b(sumid[oa]s?|sumiu|sumiram|nao volta(m|ram)?|sem voltar)\b/.test(t)) return { tipo: "sumidos" };
  if (/\bproxim[oa]\b/.test(t) && !/\b(semana|mes|dias?)\b/.test(t)) return { tipo: "proximo" };
  if (/\b(quanto|receita|faturamento|faturei|faturou|entrou|ganhei|caixa)\b/.test(t)) {
    if (/\b(custa|preco|lucro|sobrou|gastei|comissao|despesas?)\b/.test(t)) return null;
    const periodo = /\bmes\b/.test(t) ? "mes" : /\bsemana\b/.test(t) ? "semana" : "hoje";
    return /\b(quantos|quantas)\b/.test(t) ? null : { tipo: "dinheiro", periodo };
  }
  if (/\b(marcad[oa]s?|agendad[oa]s?|agenda|agendamentos?|horarios?|atendimentos?)\b/.test(t)) {
    if (/\b(semana|mes|livres?|vagos?|disponive(l|is)|cancelad[oa]s?)\b/.test(t)) return null;
    if (/\bamanha\b/.test(t)) return { tipo: "agenda", dias: 1 };
    if (/\b(hoje|hj)\b/.test(t)) return { tipo: "agenda", dias: 0 };
  }
  return null;
}

/** Resposta com os dados da unidade aberta; null = deixa pra IA. */
export async function responderDoPainel(accountId: string, pergunta: string): Promise<string | null> {
  const intencao = entenderPergunta(pergunta);
  if (!intencao) return null;

  const { scopeId, scopeType } = await resolveQueryScope(accountId);
  const escopo = buildScopeWhere(scopeId, scopeType);
  const agora = new Date();
  const hoje = toDateKeyBR(agora);

  if (intencao.tipo === "sumidos") {
    const { total, dias } = await contarClientesSumidos(accountId);
    return total === 0
      ? `Ninguém está sem vir há mais de ${dias} dias.`
      : `${total} ${total === 1 ? "cliente não volta" : "clientes não voltam"} há mais de ${dias} dias. A lista, com a mensagem pronta do WhatsApp, está em Clientes, na aba Sumidos.`;
  }

  if (intencao.tipo === "dinheiro") {
    const diaDaSemana = (new Date(`${hoje}T12:00:00Z`).getUTCDay() + 6) % 7;
    const [inicio, nome] =
      intencao.periodo === "mes"
        ? [`${hoje.slice(0, 7)}-01`, "neste mês"]
        : intencao.periodo === "semana"
          ? [somarDias(hoje, -diaDaSemana), "nesta semana"]
          : [hoje, "hoje"];
    const soma = await prisma.movimentoFinanceiro.aggregate({
      where: { ...escopo, tipo: "RECEITA", data: { gte: startOfDayBR(inicio), lte: endOfDayBR(hoje) } },
      _sum: { valor: true },
    });
    const valor = Number(soma._sum.valor ?? 0);
    return valor === 0 ? `Ainda não entrou nada ${nome}.` : `Entrou ${formatarMoeda(valor)} ${nome}.`;
  }

  const dia = intencao.tipo === "agenda" ? somarDias(hoje, intencao.dias) : hoje;
  const lista = await prisma.agendamento.findMany({
    where: {
      ...escopo,
      dataHoraInicio: { gte: intencao.tipo === "proximo" ? agora : startOfDayBR(dia), lte: endOfDayBR(dia) },
      status: intencao.tipo === "proximo" ? { in: ["CONFIRMADO", "AGUARDANDO"] } : { not: "CANCELADO" },
    },
    orderBy: { dataHoraInicio: "asc" },
    ...(intencao.tipo === "proximo" ? { take: 1 } : {}),
    include: {
      cliente: { select: { nome: true } },
      pet: { select: { nome: true } },
      profissional: { select: { nome: true } },
      servico: true,
      itens: { include: { servico: true } },
    },
  });
  const linha = (a: (typeof lista)[number]) =>
    `${formatarHora(a.dataHoraInicio)} ${a.pet ? `${a.pet.nome} (${a.cliente.nome})` : a.cliente.nome}, ${getNomeServicos(a)} com ${a.profissional.nome}`;

  if (intencao.tipo === "proximo") {
    return lista[0] ? `O próximo é às ${linha(lista[0])}.` : "Não tem mais ninguém marcado pra hoje.";
  }
  const quando = intencao.dias === 0 ? "hoje" : "amanhã";
  if (lista.length === 0) return `Ninguém marcado pra ${quando}.`;
  const resto = lista.length - MAX_LINHAS;
  return [
    `${lista.length} ${lista.length === 1 ? "horário marcado" : "horários marcados"} ${quando}:`,
    ...lista.slice(0, MAX_LINHAS).map(linha),
    ...(resto > 0 ? [`E mais ${resto}. Veja todos na Agenda.`] : []),
  ].join("\n");
}
