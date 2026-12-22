export const PACOTE_SESSOES_STATUS = {
  ATIVO: "ATIVO",
  EXPIRADO: "EXPIRADO",
  CANCELADO: "CANCELADO",
  CONCLUIDO: "CONCLUIDO",
} as const;

export type PacoteSessoesStatus =
  (typeof PACOTE_SESSOES_STATUS)[keyof typeof PACOTE_SESSOES_STATUS];

export const PACOTE_SESSOES_STATUS_LABEL: Record<string, string> = {
  ATIVO: "Ativo",
  EXPIRADO: "Expirado",
  CANCELADO: "Cancelado",
  CONCLUIDO: "Concluído",
};

export type ValidadePreset = "none" | "3m" | "6m";

export type PacoteSessoesMatch = {
  id: string;
  servicoId: string;
  petId: string | null;
  totalSessoes: number;
  sessoesUsadas: number;
  validade: Date | null;
  permiteUsarExpirado: boolean;
  status: string;
  criadoEm: Date;
};

export function sessoesRestantes(total: number, usadas: number): number {
  return Math.max(0, total - usadas);
}

/** 7 restantes de 10 → 70. */
export function percentualRestante(usadas: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((sessoesRestantes(total, usadas) / total) * 100));
}

export function percentualUso(usadas: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((usadas / total) * 100));
}

export function calcularValidade(
  preset: ValidadePreset,
  agora = new Date(),
): Date | null {
  if (preset === "none") return null;
  const meses = preset === "3m" ? 3 : 6;
  const data = new Date(agora);
  data.setMonth(data.getMonth() + meses);
  return data;
}

export function validadeVenceu(
  validade: Date | null | undefined,
  agora = new Date(),
): boolean {
  if (!validade) return false;
  return validade.getTime() < agora.getTime();
}

export function deveExpirar(pacote: {
  status: string;
  validade: Date | null;
  permiteUsarExpirado: boolean;
}): boolean {
  return (
    pacote.status === PACOTE_SESSOES_STATUS.ATIVO &&
    !pacote.permiteUsarExpirado &&
    validadeVenceu(pacote.validade)
  );
}

export function pacoteEstaUsavel(
  pacote: {
    status: string;
    totalSessoes: number;
    sessoesUsadas: number;
    validade: Date | null;
    permiteUsarExpirado: boolean;
  },
  agora = new Date(),
): boolean {
  if (pacote.status === PACOTE_SESSOES_STATUS.CANCELADO) return false;
  if (pacote.status === PACOTE_SESSOES_STATUS.CONCLUIDO) return false;
  if (sessoesRestantes(pacote.totalSessoes, pacote.sessoesUsadas) <= 0) {
    return false;
  }
  if (pacote.status === PACOTE_SESSOES_STATUS.EXPIRADO) {
    return pacote.permiteUsarExpirado;
  }
  if (
    pacote.status === PACOTE_SESSOES_STATUS.ATIVO &&
    validadeVenceu(pacote.validade, agora) &&
    !pacote.permiteUsarExpirado
  ) {
    return false;
  }
  return (
    pacote.status === PACOTE_SESSOES_STATUS.ATIVO ||
    (pacote.status === PACOTE_SESSOES_STATUS.EXPIRADO &&
      pacote.permiteUsarExpirado)
  );
}

export function pacoteCompativelComPet(
  pacotePetId: string | null,
  petId: string | null | undefined,
): boolean {
  if (!pacotePetId) return true;
  if (!petId) return false;
  return pacotePetId === petId;
}

export function escolherPacotesParaServicos(
  pacotes: PacoteSessoesMatch[],
  servicoIds: string[],
  petId: string | null,
  agora = new Date(),
): Map<string, PacoteSessoesMatch> {
  const escolhidos = new Map<string, PacoteSessoesMatch>();
  const usados = new Set<string>();

  const candidatos = pacotes
    .filter(
      (pacote) =>
        pacoteEstaUsavel(pacote, agora) &&
        pacoteCompativelComPet(pacote.petId, petId),
    )
    .sort((a, b) => {
      const petScore = (p: PacoteSessoesMatch) =>
        p.petId && p.petId === petId ? 0 : 1;
      const petDiff = petScore(a) - petScore(b);
      if (petDiff !== 0) return petDiff;
      const va = a.validade?.getTime() ?? Number.POSITIVE_INFINITY;
      const vb = b.validade?.getTime() ?? Number.POSITIVE_INFINITY;
      if (va !== vb) return va - vb;
      return a.criadoEm.getTime() - b.criadoEm.getTime();
    });

  for (const servicoId of servicoIds) {
    const match = candidatos.find(
      (pacote) => pacote.servicoId === servicoId && !usados.has(pacote.id),
    );
    if (match) {
      escolhidos.set(servicoId, match);
      usados.add(match.id);
    }
  }

  return escolhidos;
}

export function statusAposConsumo(
  totalSessoes: number,
  sessoesUsadasApos: number,
): PacoteSessoesStatus {
  if (sessoesUsadasApos >= totalSessoes) {
    return PACOTE_SESSOES_STATUS.CONCLUIDO;
  }
  return PACOTE_SESSOES_STATUS.ATIVO;
}

export function statusAposRestaurar(pacote: {
  status: string;
  totalSessoes: number;
  sessoesUsadasApos: number;
  validade: Date | null;
  permiteUsarExpirado: boolean;
}): PacoteSessoesStatus {
  if (pacote.status === PACOTE_SESSOES_STATUS.CANCELADO) {
    return PACOTE_SESSOES_STATUS.CANCELADO;
  }
  if (pacote.sessoesUsadasApos >= pacote.totalSessoes) {
    return PACOTE_SESSOES_STATUS.CONCLUIDO;
  }
  if (deveExpirar({ ...pacote, status: PACOTE_SESSOES_STATUS.ATIVO })) {
    return PACOTE_SESSOES_STATUS.EXPIRADO;
  }
  return PACOTE_SESSOES_STATUS.ATIVO;
}

export type PacoteSessoesView = {
  id: string;
  clienteId: string;
  clienteNome: string;
  petId: string | null;
  petNome: string | null;
  servicoId: string;
  servicoNome: string;
  servicoPrecoAvulso: number;
  totalSessoes: number;
  sessoesUsadas: number;
  sessoesRestantes: number;
  precoTotal: number;
  validade: string | null;
  status: string;
  permiteUsarExpirado: boolean;
  criadoEm: string;
};
