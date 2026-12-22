/**
 * Regras puras de upgrade/downgrade de plano.
 * Seguro para Client Components (sem Prisma / sem HTTP).
 */

import type { EstadoContaCanonico } from "@/lib/estado-conta-canonico";

export type TipoMudancaPlano = "upgrade" | "downgrade" | "mesmo";

export type DiferencaUpgradeProporcional = {
  diasRestantes: number;
  fracaoCiclo: number;
  diferencaCheia: number;
  diferencaProporcional: number;
  /** true se a cobrança imediata fica abaixo de R$ 0,01. */
  gratuito: boolean;
};

const CICLO_DIAS = 30;
const MIN_COBRANCA_RS = 0.01;

/** Só ATIVO pode fazer upgrade/downgrade self-serve. */
export function podeMudarPlano(estado: EstadoContaCanonico | string): boolean {
  return estado === "ATIVO";
}

export function classificarMudancaPlano(
  precoAtual: number,
  precoNovo: number,
): TipoMudancaPlano {
  const a = Number(precoAtual);
  const n = Number(precoNovo);
  if (n > a) return "upgrade";
  if (n < a) return "downgrade";
  return "mesmo";
}

/**
 * Diferença proporcional do upgrade:
 * (preçoNovo - preçoAtual) × (diasRestantesNoCiclo / 30).
 * diasRestantes = clamp(dias até renovaEm/proximaCobranca, 0..30).
 */
export function calcularDiferencaUpgradeProporcional(opts: {
  precoAtual: number;
  precoNovo: number;
  renovaEm: Date | string | null | undefined;
  agora?: Date;
}): DiferencaUpgradeProporcional {
  const agora = opts.agora ?? new Date();
  const fim = opts.renovaEm ? new Date(opts.renovaEm) : null;
  let diasRestantes = 0;
  if (fim && !Number.isNaN(fim.getTime())) {
    const ms = fim.getTime() - agora.getTime();
    diasRestantes = Math.max(
      0,
      Math.min(CICLO_DIAS, Math.ceil(ms / (1000 * 60 * 60 * 24))),
    );
  }

  const diferencaCheia = Math.max(0, Number(opts.precoNovo) - Number(opts.precoAtual));
  const fracaoCiclo = diasRestantes / CICLO_DIAS;
  const bruto = diferencaCheia * fracaoCiclo;
  const diferencaProporcional =
    Math.round((bruto + Number.EPSILON) * 100) / 100;
  const gratuito = diferencaProporcional < MIN_COBRANCA_RS;

  return {
    diasRestantes,
    fracaoCiclo,
    diferencaCheia,
    diferencaProporcional: gratuito ? 0 : diferencaProporcional,
    gratuito,
  };
}

export function formatarDataCurtaBr(data: Date | string | null | undefined): string {
  if (!data) return "—";
  const d = typeof data === "string" ? new Date(data) : data;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

/** Dia civil anterior à vigência (apresentação da faixa de downgrade). */
export function formatarDiaAntesVigencia(
  data: Date | string | null | undefined,
): string {
  if (!data) return "—";
  const d = typeof data === "string" ? new Date(data) : new Date(data);
  if (Number.isNaN(d.getTime())) return "—";
  d.setDate(d.getDate() - 1);
  return d.toLocaleDateString("pt-BR");
}

/** Texto de confirmação do downgrade agendado. */
export function mensagemConfirmacaoDowngrade(opts: {
  planoAtualNome: string;
  planoNovoNome: string;
  vigenciaEm: Date | string | null | undefined;
}): string {
  const data = formatarDataCurtaBr(opts.vigenciaEm);
  return `Seu plano atual (${opts.planoAtualNome}) continua até ${data}. A partir daí, você passará para o ${opts.planoNovoNome}.`;
}

/** Faixa informativa enquanto o downgrade está agendado. */
export function mensagemDowngradeAgendado(opts: {
  planoAtualNome: string;
  planoNovoNome: string;
  vigenciaEm: Date | string | null | undefined;
}): string {
  const data = formatarDataCurtaBr(opts.vigenciaEm);
  return `Mudança agendada: ${opts.planoAtualNome} → ${opts.planoNovoNome} a partir de ${data}`;
}
