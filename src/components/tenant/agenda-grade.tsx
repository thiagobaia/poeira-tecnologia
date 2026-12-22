"use client";

import type { AgendaDiaItem } from "@/components/tenant/agenda-day-list";
import type { TurnoAgenda } from "@/components/tenant/agenda-turno";
import { PetAlertaIcone } from "@/components/tenant/pets/pet-alerta-inline";
import { toDateKeyBR } from "@/lib/agenda-date";
import { STATUS_AGENDAMENTO_LABELS } from "@/lib/agenda-status";
import { cn } from "@/lib/cn";
import { agruparTurnos } from "@/lib/passeio-turno";
import { getUserInitials } from "@/lib/user-display";
import { Check, Plus } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/** Altura de uma hora. 30 minutos cabem em duas linhas de texto. */
const HORA_PX = 92;
const ABRE_PADRAO = 8;
const FECHA_PADRAO = 18;

export type ProfissionalGrade = { value: string; label: string; diasTrabalho?: string[] };

/** Uma coluna da grade: um profissional num dia, ou um dia inteiro. */
export type ColunaGrade = {
  id: string;
  dateKey: string;
  /** Sem profissional: a coluna mostra o dia de todo mundo. */
  profissionalId?: string;
  cabecalho: ReactNode;
  /** Escrito no topo quando não tem nada marcado nem dá pra marcar. */
  fechada?: string;
};

type Bloco = ReturnType<typeof agruparTurnos<AgendaDiaItem>>[number];
type Posicionado = {
  bloco: Bloco;
  item: AgendaDiaItem;
  inicio: number;
  fim: number;
  faixa: number;
  faixas: number;
};

function minutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

function hhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

function minutosAgora(): number {
  return minutos(
    new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
  );
}

/** Lado a lado quando dois horários do mesmo profissional se cruzam. */
function posicionar(blocos: Bloco[]): Posicionado[] {
  const lista = blocos
    .map((bloco) => {
      const item = bloco.tipo === "turno" ? bloco.itens[0] : bloco.item;
      const inicio = minutos(item.horaInicio);
      return { bloco, item, inicio, fim: inicio + Math.max(15, item.servicoDuracaoMinutos), faixa: 0, faixas: 1 };
    })
    .sort((a, b) => a.inicio - b.inicio || b.fim - a.fim);
  let grupo: Posicionado[] = [];
  let fimDoGrupo = -1;
  const fechar = () => {
    const total = Math.max(1, ...grupo.map((g) => g.faixa + 1));
    for (const g of grupo) g.faixas = total;
    grupo = [];
  };
  for (const atual of lista) {
    if (atual.inicio >= fimDoGrupo) {
      fechar();
      fimDoGrupo = -1;
    }
    const ocupadas = new Set(grupo.filter((g) => g.fim > atual.inicio).map((g) => g.faixa));
    while (ocupadas.has(atual.faixa)) atual.faixa += 1;
    grupo.push(atual);
    fimDoGrupo = Math.max(fimDoGrupo, atual.fim);
  }
  fechar();
  return lista;
}

/**
 * A agenda em grade: hora na vertical, uma coluna por profissional (dia) ou
 * por dia (semana). Tocar num horário marcado abre o detalhe; tocar num espaço
 * livre já marca ali.
 */
export function AgendaGrade({
  agendamentos,
  colunas,
  onAbrir,
  onAbrirTurno,
  onMarcar,
}: {
  /** Sem os cancelados. */
  agendamentos: AgendaDiaItem[];
  colunas: ColunaGrade[];
  onAbrir: (item: AgendaDiaItem) => void;
  onAbrirTurno: (turno: TurnoAgenda) => void;
  onMarcar: (hora: string, dateKey: string, profissionalId?: string) => void;
}) {
  const rolagem = useRef<HTMLDivElement>(null);
  const hojeKey = toDateKeyBR(new Date());
  const hoje = colunas.some((c) => c.dateKey === hojeKey);
  const [agora, setAgora] = useState(minutosAgora);
  useEffect(() => {
    const t = setInterval(() => setAgora(minutosAgora()), 60_000);
    return () => clearInterval(t);
  }, []);

  // O próximo de hoje ganha a cor do cartão "A seguir".
  const proximoId = agendamentos
    .filter((a) => a.dateKey === hojeKey && (a.status === "CONFIRMADO" || a.status === "AGUARDANDO") && minutos(a.horaInicio) >= agora)
    .sort((a, b) => minutos(a.horaInicio) - minutos(b.horaInicio))[0]?.id;

  const inicios = agendamentos.map((a) => minutos(a.horaInicio));
  const fins = agendamentos.map((a) => minutos(a.horaInicio) + a.servicoDuracaoMinutos);
  const primeira = Math.floor(Math.min(ABRE_PADRAO * 60, ...inicios) / 60);
  const ultima = Math.min(24, Math.ceil(Math.max(FECHA_PADRAO * 60, ...fins) / 60));
  const horas = Array.from({ length: ultima - primeira }, (_, i) => primeira + i);
  const topo = (min: number) => ((min - primeira * 60) / 60) * HORA_PX;
  const altura = horas.length * HORA_PX;

  // Abre já na hora de agora (ou no primeiro horário marcado do dia).
  const alvo = hoje ? agora - 60 : (inicios.length ? Math.min(...inicios) : ABRE_PADRAO * 60) - 15;
  const alvoInicial = useRef(alvo);
  useEffect(() => {
    alvoInicial.current = alvo;
  });
  useEffect(() => {
    rolagem.current?.scrollTo({ top: Math.max(0, topo(alvoInicial.current)) });
    // Só ao trocar de dia: não puxa a tela enquanto a pessoa lê.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colunas[0]?.dateKey, colunas.length]);

  const grade: CSSProperties = {
    gridTemplateColumns: `60px repeat(${Math.max(1, colunas.length)}, minmax(${colunas.length > 4 ? 104 : 168}px, 1fr))`,
  };

  return (
    <div ref={rolagem} className="max-h-[max(460px,calc(100dvh-410px))] overflow-auto overscroll-contain pr-3" data-agenda-grade>
      <div className="grid min-w-fit" style={grade}>
        <div className="sticky left-0 top-0 z-30 bg-surface" />
        {colunas.map((c) => (
          <div key={c.id} className="sticky top-0 z-20 bg-surface">
            {c.cabecalho}
          </div>
        ))}

        <div className="sticky left-0 z-10 bg-surface" style={{ height: altura }}>
          {horas.map((h, i) => (
            <span
              key={h}
              className={cn("absolute right-3 text-[13px] tabular-nums text-aco", i > 0 && "-translate-y-1/2")}
              style={{ top: i * HORA_PX + (i === 0 ? 4 : 0) }}
            >
              {hhmm(h * 60)}
            </span>
          ))}
          {hoje && agora >= primeira * 60 && agora <= ultima * 60 ? (
            <span
              className="absolute right-1 z-[7] -translate-y-1/2 rounded-full bg-foreground px-2 py-1 text-xs leading-none tabular-nums text-background"
              style={{ top: topo(agora) }}
            >
              {hhmm(agora)}
            </span>
          ) : null}
        </div>

        {colunas.map((c) => {
          const daColuna = agendamentos.filter(
            (a) => a.dateKey === c.dateKey && (!c.profissionalId || a.profissionalId === c.profissionalId),
          );
          const colunaHoje = c.dateKey === hojeKey;
          return (
            <div
              key={c.id}
              className="relative"
              style={{
                height: altura,
                backgroundImage: `repeating-linear-gradient(to bottom, var(--border) 0 1px, transparent 1px ${HORA_PX}px)`,
              }}
            >
              {c.fechada && daColuna.length === 0 ? (
                <p className="absolute inset-x-2 top-4 rounded-2xl bg-[var(--trilho)] px-2 py-2 text-center text-sm text-aco">{c.fechada}</p>
              ) : c.dateKey >= hojeKey ? (
                horas.flatMap((h) => [h * 60, h * 60 + 30]).map((min) =>
                  colunaHoje && min < agora ? null : (
                    <button
                      key={min}
                      type="button"
                      tabIndex={-1}
                      onClick={() => onMarcar(hhmm(min), c.dateKey, c.profissionalId)}
                      aria-label={`Marcar às ${hhmm(min)}`}
                      className="grade-vaga absolute inset-x-1 flex items-center justify-center rounded-lg"
                      style={{ top: topo(min) + 1, height: HORA_PX / 2 - 2 }}
                    >
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                        <Plus className="size-3.5" aria-hidden />
                        {hhmm(min)}
                      </span>
                    </button>
                  ),
                )
              ) : null}

              {posicionar(agruparTurnos(daColuna)).map(({ bloco, item, inicio, fim, faixa, faixas }) => {
                const turno = bloco.tipo === "turno" ? bloco : null;
                const alturaBloco = Math.max(24, ((fim - inicio) / 60) * HORA_PX - 3);
                const nome = turno ? `${turno.itens.length} pets` : (item.pet?.nome ?? item.clienteNome);
                const curto = alturaBloco < 40;
                const alto = alturaBloco >= 62;
                const comServico = !alto || alturaBloco >= 84;
                return (
                  <button
                    key={turno ? turno.chave : item.id}
                    type="button"
                    onClick={() => (turno ? onAbrirTurno(turno) : onAbrir(item))}
                    aria-label={`${item.horaInicio}, ${nome}, ${item.servicoNome}, ${STATUS_AGENDAMENTO_LABELS[item.status]}`}
                    data-status={item.status}
                    data-proximo={proximoId === item.id || undefined}
                    title={`${item.horario} · ${nome} · ${item.servicoNome}`}
                    className={cn(
                      "grade-bloco absolute z-[5] flex overflow-hidden text-left",
                      colunas.length > 4 ? "rounded-xl px-1.5" : "rounded-[18px] px-3",
                      curto ? "items-center gap-1.5 py-0" : alto ? "flex-col justify-start gap-0.5 py-2.5" : "flex-col justify-center py-1",
                      item.status === "FALTOU" && "opacity-70",
                    )}
                    style={{
                      top: topo(inicio) + 1,
                      height: alturaBloco,
                      left: `calc(${(faixa / faixas) * 100}% + 4px)`,
                      width: `calc(${100 / faixas}% - ${faixas > 1 ? 5 : 8}px)`,
                    }}
                  >
                    <span className="grade-iniciais w-full text-center text-xs font-medium leading-tight" aria-hidden>
                      {getUserInitials(nome)}
                    </span>
                    <span className="grade-inteiro flex w-full min-w-0 items-center gap-1.5 text-sm font-medium leading-tight">
                      {alto ? null : <span className="shrink-0 tabular-nums">{item.horaInicio}</span>}
                      <span className={cn("truncate", item.status === "FALTOU" && "line-through")}>{nome}</span>
                      {item.pet && !turno ? (
                        <PetAlertaIcone alergias={item.pet.alergias} observacoes={item.pet.observacoes} />
                      ) : null}
                      {item.status === "COMPARECEU" ? (
                        <Check className="ml-auto size-3.5 shrink-0" strokeWidth={2.6} aria-hidden />
                      ) : null}
                    </span>
                    {alto ? <span className="grade-inteiro w-full truncate text-[13px] leading-tight tabular-nums opacity-75">{comServico ? `${hhmm(inicio)} às ${hhmm(fim)}` : `${hhmm(inicio)}, ${item.servicoNome}`}</span> : null}
                    {!curto && comServico ? <span className="grade-inteiro w-full truncate text-[13px] leading-tight opacity-75">{item.servicoNome}</span> : null}
                  </button>
                );
              })}

              {colunaHoje && agora >= primeira * 60 && agora <= ultima * 60 ? (
                <span className="pointer-events-none absolute inset-x-0 z-[6] h-0.5 -translate-y-1/2 bg-foreground" style={{ top: topo(agora) }} aria-hidden>
                  {c === colunas.find((x) => x.dateKey === hojeKey) ? <span className="absolute left-0 top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-foreground" /> : null}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
