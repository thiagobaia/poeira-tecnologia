import { endOfDayBR, pad2, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";

export type FiltroPeriodoTipo = "mes-atual" | "mes-anterior" | "custom";

export type FiltroPeriodo =
  | { tipo: "mes-atual" }
  | { tipo: "mes-anterior" }
  | { tipo: "custom"; inicio: string; fim: string };

export type PeriodoRange = {
  inicio: Date;
  fim: Date;
  label: string;
};

const MESES_CURTOS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export function formatarMesAnoCurto(year: number, month: number) {
  return `${MESES_CURTOS[month - 1]}/${String(year).slice(-2)}`;
}

/**
 * Ano, mês e dia no relógio de Brasília. O servidor costuma rodar em UTC: lá,
 * às 21h do último dia já é o mês seguinte.
 */
export function partesBR(data: Date) {
  const [ano, mes, dia] = toDateKeyBR(data).split("-").map(Number);
  return { ano, mes, dia };
}

const chave = (ano: number, mes: number, dia: number) => `${ano}-${pad2(mes)}-${pad2(dia)}`;
const ultimoDiaDoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();

/** Soma meses sem depender do fuso de quem roda. */
function mesDeslocado(ano: number, mes: number, passo: number) {
  const total = ano * 12 + (mes - 1) + passo;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
}

export function startOfMonth(year: number, month: number) {
  return startOfDayBR(chave(year, month, 1));
}

export function endOfMonth(year: number, month: number) {
  return endOfDayBR(chave(year, month, ultimoDiaDoMes(year, month)));
}

function rangeDoMes(ano: number, mes: number): PeriodoRange {
  return { inicio: startOfMonth(ano, mes), fim: endOfMonth(ano, mes), label: formatarMesAnoCurto(ano, mes) };
}

export function getMesAtualRange(reference = new Date()): PeriodoRange {
  const { ano, mes } = partesBR(reference);
  return rangeDoMes(ano, mes);
}

export function getMesAnteriorRange(reference = new Date()): PeriodoRange {
  const atual = partesBR(reference);
  const { ano, mes } = mesDeslocado(atual.ano, atual.mes, -1);
  return rangeDoMes(ano, mes);
}

export function getPeriodoAnteriorEquivalente(periodo: PeriodoRange): PeriodoRange {
  const duracaoMs = periodo.fim.getTime() - periodo.inicio.getTime();
  const fim = new Date(periodo.inicio.getTime() - 1);
  const inicio = new Date(fim.getTime() - duracaoMs);

  return {
    inicio,
    fim,
    label: "período anterior",
  };
}

/**
 * Mês em andamento compara com os mesmos dias do mês passado: 21 dias contra
 * um mês inteiro sempre pareceria queda.
 */
export function getComparacaoDoMesAtual(reference = new Date()): PeriodoRange {
  const hoje = partesBR(reference);
  const passado = mesDeslocado(hoje.ano, hoje.mes, -1);
  const ultimoDia = Math.min(hoje.dia, ultimoDiaDoMes(passado.ano, passado.mes));
  return {
    inicio: startOfMonth(passado.ano, passado.mes),
    fim: endOfDayBR(chave(passado.ano, passado.mes, ultimoDia)),
    label: `mês passado até o dia ${ultimoDia}`,
  };
}

export function resolveFiltroPeriodo(filtro: FiltroPeriodo): PeriodoRange {
  if (filtro.tipo === "mes-atual") {
    return getMesAtualRange();
  }

  if (filtro.tipo === "mes-anterior") {
    return getMesAnteriorRange();
  }

  return {
    inicio: startOfDayBR(filtro.inicio),
    fim: endOfDayBR(filtro.fim),
    label: `${filtro.inicio} — ${filtro.fim}`,
  };
}

export function getUltimosMeses(quantidade: number, reference = new Date()) {
  const meses: Array<{ year: number; month: number; label: string }> = [];

  const atual = partesBR(reference);
  for (let offset = quantidade - 1; offset >= 0; offset--) {
    const { ano, mes } = mesDeslocado(atual.ano, atual.mes, -offset);
    meses.push({ year: ano, month: mes, label: formatarMesAnoCurto(ano, mes) });
  }

  return meses;
}

export function calcularVariacaoPercentual(
  atual: number,
  anterior: number,
  comparadoCom = "período anterior",
) {
  // Sem base de comparação: não inventa variação.
  if (anterior === 0) {
    return { texto: "Sem base pra comparar", positivo: true };
  }

  const variacao = Math.round(((atual - anterior) / Math.abs(anterior)) * 100);
  if (variacao === 0) return { texto: `Igual ao ${comparadoCom}`, positivo: true };
  return {
    texto: `${Math.abs(variacao)}% ${variacao > 0 ? "acima" : "abaixo"} do ${comparadoCom}`,
    positivo: variacao > 0,
  };
}
