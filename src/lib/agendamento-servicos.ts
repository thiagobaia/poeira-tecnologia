type DecimalLike = number | string | { toString(): string };

type AgendamentoItemLike = {
  servicoId: string;
  duracaoMinutos: number;
  valor: DecimalLike;
  cobertoPlano: boolean;
  servico?: { nome: string } | null;
};

export type AgendamentoServicosInput = {
  itens?: AgendamentoItemLike[];
  servico?: {
    id?: string;
    nome?: string;
    duracaoMinutos?: number;
    preco?: DecimalLike;
  } | null;
  servicoId?: string | null;
};

// Retorna os serviços do agendamento — novo modelo ou legado
export function getServicosDoAgendamento(agendamento: AgendamentoServicosInput): {
  id: string;
  nome: string;
  duracaoMinutos: number;
  valor: number;
  cobertoPlano: boolean;
}[] {
  // Se tem itens novos, usar eles
  if (agendamento.itens && agendamento.itens.length > 0) {
    return agendamento.itens.map((item) => ({
      id: item.servicoId,
      nome: item.servico?.nome ?? "",
      duracaoMinutos: item.duracaoMinutos,
      valor: Number(item.valor),
      cobertoPlano: item.cobertoPlano,
    }));
  }
  // Fallback legado
  if (agendamento.servico?.nome) {
    return [
      {
        id: agendamento.servico.id ?? agendamento.servicoId ?? "",
        nome: agendamento.servico.nome,
        duracaoMinutos: agendamento.servico.duracaoMinutos ?? 0,
        valor: Number(agendamento.servico.preco ?? 0),
        cobertoPlano: false,
      },
    ];
  }
  return [];
}

// Calcula duração total
export function getDuracaoTotal(
  agendamento: Parameters<typeof getServicosDoAgendamento>[0],
): number {
  return getServicosDoAgendamento(agendamento).reduce(
    (acc, s) => acc + s.duracaoMinutos,
    0,
  );
}

// Calcula valor total (só serviços não cobertos pelo plano)
export function getValorTotal(
  agendamento: Parameters<typeof getServicosDoAgendamento>[0],
): number {
  return getServicosDoAgendamento(agendamento)
    .filter((s) => !s.cobertoPlano)
    .reduce((acc, s) => acc + s.valor, 0);
}

// Retorna nome resumido dos serviços pra exibição
export function getNomeServicos(
  agendamento: Parameters<typeof getServicosDoAgendamento>[0],
): string {
  const servicos = getServicosDoAgendamento(agendamento);
  if (servicos.length === 0) return "—";
  return servicos.map((s) => s.nome).join(" + ");
}
