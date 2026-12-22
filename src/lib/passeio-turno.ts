/**
 * Passeio em grupo: um "turno" é o mesmo serviço, com o mesmo profissional e
 * o mesmo horário de início. Cada pet é um agendamento próprio; o turno junta
 * esses agendamentos num bloco só ("3 de 6 pets").
 */

export type ItemDeTurno = {
  servicoId: string | null;
  profissionalId: string;
  dataHoraInicio: string | Date;
  status: string;
  /** Capacidade do serviço; 1 = atendimento individual (não agrupa). */
  capacidadeTurno?: number;
};

export type BlocoAgenda<T> =
  | { tipo: "item"; item: T }
  | { tipo: "turno"; chave: string; itens: T[]; capacidade: number; ocupados: number };

/** Ocupa vaga: tudo que não foi cancelado (mesma regra da disponibilidade). */
export function ocupaVaga(status: string): boolean {
  return status !== "CANCELADO";
}

export function chaveTurno(item: ItemDeTurno): string {
  const inicio =
    typeof item.dataHoraInicio === "string"
      ? new Date(item.dataHoraInicio).getTime()
      : item.dataHoraInicio.getTime();
  return `${item.servicoId}|${item.profissionalId}|${inicio}`;
}

/** Mantém a ordem da lista; o turno entra na posição do primeiro pet. */
export function agruparTurnos<T extends ItemDeTurno>(itens: T[]): BlocoAgenda<T>[] {
  const blocos: BlocoAgenda<T>[] = [];
  const turnos = new Map<string, Extract<BlocoAgenda<T>, { tipo: "turno" }>>();
  for (const item of itens) {
    const capacidade = item.capacidadeTurno ?? 1;
    if (capacidade <= 1 || !item.servicoId) {
      blocos.push({ tipo: "item", item });
      continue;
    }
    const chave = chaveTurno(item);
    let turno = turnos.get(chave);
    if (!turno) {
      turno = { tipo: "turno", chave, itens: [], capacidade, ocupados: 0 };
      turnos.set(chave, turno);
      blocos.push(turno);
    }
    turno.itens.push(item);
    if (ocupaVaga(item.status)) turno.ocupados += 1;
  }
  return blocos;
}
