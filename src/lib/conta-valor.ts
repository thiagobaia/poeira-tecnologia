import { prisma } from "@/lib/prisma";

export type PacoteValorItem = {
  nome: string;
  preco: number;
  quantidade: number;
};

export type ValorMensalConta = {
  precoPlano: number;
  pacotes: PacoteValorItem[];
  precoPacotes: number;
  total: number;
};

type ValorMensalOpcoes = {
  /** Inclui pacotes ainda pendentes de pagamento (ativo=false) no total projetado. */
  incluirPendentes?: boolean;
};

/** Valor mensal lógico da conta: plano da subscription ATIVA + pacotes × quantidade. */
export async function valorMensalConta(
  accountId: string,
  opcoes: ValorMensalOpcoes = {},
): Promise<ValorMensalConta> {
  const incluirPendentes = opcoes.incluirPendentes === true;

  const [subscription, accountPacotes] = await Promise.all([
    prisma.subscription.findFirst({
      where: { accountId, status: "ATIVA" },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
    }),
    prisma.accountPacote.findMany({
      where: {
        accountId,
        suspensoPorPlano: false,
        // Cancelamento agendado: acesso até a renovação, fora da próxima cobrança.
        cancelamentoAgendadoEm: null,
        ...(incluirPendentes ? {} : { ativo: true }),
      },
      include: { pacote: true },
    }),
  ]);

  const precoPlano = subscription ? Number(subscription.plan.preco) : 0;

  const pacotes: PacoteValorItem[] = accountPacotes
    .filter((ap) => ap.pacote.ativo && (incluirPendentes || ap.ativo))
    .map((ap) => {
      const qtdBruta = Math.max(1, ap.quantidade);
      const qtdCancelando = Math.max(0, ap.quantidadeCancelamentoAgendada ?? 0);
      // Unidades com cancelamento parcial saem da próxima cobrança, mas o acesso
      // mantém `quantidade` até a renovação (ver pacotes-acesso / reconciliacao).
      const quantidade = Math.max(0, qtdBruta - qtdCancelando);
      if (quantidade <= 0) return null;
      const unitario = Number(ap.pacote.preco);
      return {
        nome: ap.pacote.nome,
        preco: unitario * quantidade,
        quantidade,
      };
    })
    .filter((p): p is PacoteValorItem => p != null);

  const precoPacotes = pacotes.reduce((soma, p) => soma + p.preco, 0);

  return {
    precoPlano,
    pacotes,
    precoPacotes,
    total: precoPlano + precoPacotes,
  };
}

