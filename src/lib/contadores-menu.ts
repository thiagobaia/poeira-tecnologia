import { endOfDayBR, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { prisma } from "@/lib/prisma";
import { respostasNaoLidas } from "@/lib/suporte-chamados";

/** Número ao lado do item do menu; `alerta` = pede ação (vermelho). */
export type ContadorMenu = { n: number; alerta?: boolean; dica: string };
export type ContadoresMenu = Partial<Record<string, ContadorMenu>>;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Um contador por destino do menu. Zerado não aparece. `null` = todos os módulos. */
export async function contadoresDoMenu(accountId: string, unidadeId: string, modulosAtivos: readonly string[] | null): Promise<ContadoresMenu> {
  const hoje = toDateKeyBR(new Date());
  const [porAtender, clientes, conversas, planos, produtos, servicos, equipe, reservas, suporte] = await Promise.all([
    prisma.agendamento.count({
      where: {
        unidadeId,
        status: { in: ["CONFIRMADO", "AGUARDANDO"] },
        dataHoraInicio: { gte: startOfDayBR(hoje), lte: endOfDayBR(hoje) },
      },
    }),
    prisma.cliente.count({ where: { unidadeId } }),
    prisma.conversaWa.count({ where: { unidadeId, naoLidas: { gt: 0 } } }),
    prisma.planoAssinatura.count({ where: { unidadeId, status: "PENDENTE" } }),
    !modulosAtivos || modulosAtivos.includes("produtos")
      ? prisma.produto.count({ where: { unidadeId, ativo: true, estoque: { lte: prisma.produto.fields.estoqueMinimo } } })
      : 0,
    prisma.servico.count({ where: { unidadeId, ativo: true } }),
    prisma.profissional.count({ where: { unidadeId, ativo: true } }),
    !modulosAtivos || modulosAtivos.includes("produtos")
      ? prisma.reservaProduto.count({ where: { status: "PENDENTE", produto: { unidadeId } } })
      : 0,
    respostasNaoLidas(accountId),
  ]);
  const todos: Record<string, ContadorMenu> = {
    "/agenda": { n: porAtender, dica: `${porAtender} por atender hoje` },
    "/clientes": { n: clientes, dica: plural(clientes, "cadastro", "cadastros") },
    "/conversas": { n: conversas, alerta: true, dica: plural(conversas, "conversa não lida", "conversas não lidas") },
    "/clube": { n: planos, alerta: true, dica: plural(planos, "pedido de plano", "pedidos de plano") },
    "/suporte": { n: suporte, alerta: true, dica: plural(suporte, "resposta nova do suporte", "respostas novas do suporte") },
    "/catalogo": reservas
      ? { n: reservas + produtos, alerta: true, dica: [plural(reservas, "reserva esperando", "reservas esperando"), produtos ? plural(produtos, "produto acabando", "produtos acabando") : ""].filter(Boolean).join(", ") }
      : produtos
      ? { n: produtos, alerta: true, dica: plural(produtos, "produto acabando", "produtos acabando") }
      : { n: servicos, dica: plural(servicos, "serviço", "serviços") },
    "/profissionais": { n: equipe, dica: plural(equipe, "profissional", "profissionais") },
  };
  return Object.fromEntries(Object.entries(todos).filter(([, c]) => c.n > 0));
}
