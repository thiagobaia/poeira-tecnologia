import { DIA_SEMANA_LABELS } from "@/lib/dia-semana";
import type { DiaSemana } from "@/generated/prisma/client";
import { dateToTimeString } from "@/lib/validations/profissional";

type HorarioItem = {
  diaSemana: DiaSemana;
  horaInicio: Date;
  horaFim: Date;
};

const DIA_ORDEM: DiaSemana[] = ["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"];

const DIA_CURTO: Record<DiaSemana, string> = {
  SEG: "Seg",
  TER: "Ter",
  QUA: "Qua",
  QUI: "Qui",
  SEX: "Sex",
  SAB: "Sáb",
  DOM: "Dom",
};

function formatarHoraCurta(time: string) {
  const [hours, minutes] = time.split(":");
  return minutes === "00" ? `${Number(hours)}h` : `${hours}h${minutes}`;
}

export function formatarHorarioFuncionamento(horarios: HorarioItem[]) {
  if (horarios.length === 0) {
    return null;
  }

  const porDia = new Map(
    horarios.map((horario) => [
      horario.diaSemana,
      `${formatarHoraCurta(dateToTimeString(horario.horaInicio))}–${formatarHoraCurta(dateToTimeString(horario.horaFim))}`,
    ]),
  );

  const grupos: Array<{ dias: DiaSemana[]; horario: string }> = [];

  for (const dia of DIA_ORDEM) {
    const horario = porDia.get(dia);
    if (!horario) continue;

    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.horario === horario) {
      ultimo.dias.push(dia);
      continue;
    }

    grupos.push({ dias: [dia], horario });
  }

  return grupos
    .map((grupo) => {
      const labelDias =
        grupo.dias.length === 1
          ? DIA_CURTO[grupo.dias[0]]
          : `${DIA_CURTO[grupo.dias[0]]}–${DIA_CURTO[grupo.dias[grupo.dias.length - 1]]}`;

      return `${labelDias} ${grupo.horario}`;
    })
    .join(", ");
}

export function getHorarioFuncionamentoLabel(horarios: HorarioItem[]) {
  if (horarios.length === 0) {
    return "Horário de funcionamento em breve.";
  }

  return formatarHorarioFuncionamento(horarios) ?? "Horário de funcionamento em breve.";
}

export { DIA_SEMANA_LABELS };

export type FaixaHorario = { inicio: string; fim: string };

export type DiaFuncionamento = {
  dia: DiaSemana;
  nome: string;
  faixas: FaixaHorario[];
  /** "9h–12h e 14h–20h" ou "Fechado". */
  texto: string;
};

/** Horário pronto para a página pública: semana inteira, dia de hoje e status. */
export type FuncionamentoPublico = {
  dias: DiaFuncionamento[];
  hoje: DiaSemana;
  /** "Aberto · fecha às 20h" / "Fechado · abre amanhã às 9h". */
  status: string | null;
};

const DIA_NOME_CURTO_STATUS: Record<DiaSemana, string> = {
  SEG: "segunda",
  TER: "terça",
  QUA: "quarta",
  QUI: "quinta",
  SEX: "sexta",
  SAB: "sábado",
  DOM: "domingo",
};

const WEEKDAY_PARA_DIA: Record<string, DiaSemana> = {
  Mon: "SEG",
  Tue: "TER",
  Wed: "QUA",
  Thu: "QUI",
  Fri: "SEX",
  Sat: "SAB",
  Sun: "DOM",
};

function minutosDe(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function agoraNoFuso(agora: Date, timeZone: string) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(agora);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return {
    dia: WEEKDAY_PARA_DIA[valor("weekday")] ?? "SEG",
    minutos: Number(valor("hour")) * 60 + Number(valor("minute")),
  };
}

export function montarFuncionamentoPublico(
  horarios: HorarioItem[],
  agora: Date = new Date(),
  timeZone = "America/Sao_Paulo",
): FuncionamentoPublico | null {
  if (horarios.length === 0) return null;

  const dias: DiaFuncionamento[] = DIA_ORDEM.map((dia) => {
    const faixas = horarios
      .filter((h) => h.diaSemana === dia)
      .map((h) => ({
        inicio: dateToTimeString(h.horaInicio),
        fim: dateToTimeString(h.horaFim),
      }))
      .sort((a, b) => minutosDe(a.inicio) - minutosDe(b.inicio));
    return {
      dia,
      nome: DIA_SEMANA_LABELS[dia],
      faixas,
      texto:
        faixas.length > 0
          ? faixas
              .map((f) => `${formatarHoraCurta(f.inicio)}–${formatarHoraCurta(f.fim)}`)
              .join(" e ")
          : "Fechado",
    };
  });

  const { dia: hoje, minutos } = agoraNoFuso(agora, timeZone);
  const indiceHoje = DIA_ORDEM.indexOf(hoje);
  const faixasHoje = dias[indiceHoje].faixas;

  let status: string | null = null;
  const aberta = faixasHoje.find(
    (f) => minutos >= minutosDe(f.inicio) && minutos < minutosDe(f.fim),
  );

  if (aberta) {
    status = `Aberto · fecha às ${formatarHoraCurta(aberta.fim)}`;
  } else {
    const maisTardeHoje = faixasHoje.find((f) => minutosDe(f.inicio) > minutos);
    if (maisTardeHoje) {
      status = `Fechado · abre às ${formatarHoraCurta(maisTardeHoje.inicio)}`;
    } else {
      for (let i = 1; i <= 7; i += 1) {
        const proximo = dias[(indiceHoje + i) % 7];
        if (proximo.faixas.length === 0) continue;
        const quando = i === 1 ? "amanhã" : DIA_NOME_CURTO_STATUS[proximo.dia];
        status = `Fechado · abre ${quando} às ${formatarHoraCurta(proximo.faixas[0].inicio)}`;
        break;
      }
    }
  }

  return { dias, hoje, status };
}

export { formatarHoraCurta };
