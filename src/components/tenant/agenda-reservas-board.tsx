"use client";

import { cancelarReserva, fazerCheckout } from "@/actions/tenant/hospedagem";
import { CheckinFolha } from "@/components/tenant/hospedagem/hospedagem-cliente";
import { FolgaFolha } from "@/components/tenant/agenda-bloqueios";
import { FolhaCurta } from "@/components/tenant/agendamento-acoes";
import {
  AgendamentoGaveta,
  type GavetaPrefill,
} from "@/components/tenant/agendamento-gaveta";
import { formatarDataCurta } from "@/lib/agenda-date";
import {
  addDaysToDateKey,
  barSpan,
  eachDateKey,
  occupiesDay,
} from "@/lib/hotel-gantt";
import { cn } from "@/lib/cn";
import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { PageHeader } from "@/components/ui/page-header";
import { RowMenu } from "@/components/ui/row-menu";
import { Lock, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { toast } from "sonner";

const DIA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export type ReservaHotelItem = {
  id: string;
  petNome: string;
  petFoto: string | null;
  tutorNome: string;
  servicoNome: string;
  dataEntrada: string;
  dataSaida: string;
  statusLabel: string;
  tipo: "HOSPEDAGEM" | "CRECHE";
  hospedado: boolean;
  saiu: boolean;
};

type AgendaReservasBoardProps = {
  tenantSlug: string;
  reservas: ReservaHotelItem[];
  vagasHotel: number;
  vagasCreche: number;
  /** Hotel que também dá banho: abas Reservas e Horários. */
  abas?: ReactNode;
  hojeKey: string;
  profissionais: Array<{ value: string; label: string }>;
  horarioHref?: string;
};

/** Botões do cabeçalho do hotel: "Nova reserva" e "Fechar datas" (sem vagas). */
export function HotelAcoesCabecalho({
  tenantSlug,
  profissionais,
  horarioHref,
}: {
  tenantSlug: string;
  profissionais: Array<{ value: string; label: string }>;
  /** "⋯ > Horário de funcionamento", como na Agenda dos outros nichos. */
  horarioHref?: string;
}) {
  const router = useRouter();
  const [gaveta, setGaveta] = useState(false);
  const [fechar, setFechar] = useState(false);
  return (
    <>
      <div className="acoes-linha flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFechar(true)}
          className="topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium"
        >
          <Lock className="size-4" aria-hidden />
          Fechar datas
        </button>
        <button
          type="button"
          onClick={() => setGaveta(true)}
          className="plataforma-btn-coral h-11 gap-2 px-5"
        >
          <Plus className="size-4" aria-hidden />
          Nova reserva
        </button>
        {horarioHref ? (
          <RowMenu
            label="Mais opções da agenda"
            itens={[{ label: "Horário de funcionamento", href: horarioHref }]}
          />
        ) : null}
      </div>
      {gaveta ? (
        <AgendamentoGaveta tenantSlug={tenantSlug} modo="reserva" onClose={() => setGaveta(false)} />
      ) : null}
      {fechar ? (
        <FolgaFolha
          tenantSlug={tenantSlug}
          profissionais={profissionais}
          titulo="Fechar datas"
          textoTodos="Fechar pra toda a equipe"
          onClose={() => setFechar(false)}
          onFeito={() => router.refresh()}
        />
      ) : null}
    </>
  );
}

function ReservaDetalhe({
  tenantSlug,
  reserva,
  onClose,
  onRemarcar,
}: {
  tenantSlug: string;
  reserva: ReservaHotelItem;
  onClose: () => void;
  onRemarcar: () => void;
}) {
  const router = useRouter();
  const [pendente, start] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const [checkin, setCheckin] = useState(false);
  const creche = reserva.tipo === "CRECHE";

  if (checkin) {
    return (
      <CheckinFolha
        tenantSlug={tenantSlug}
        id={reserva.id}
        creche={creche}
        onClose={onClose}
        onFeito={() => router.refresh()}
      />
    );
  }

  function rodar(acao: () => Promise<{ success: boolean; message: string }>) {
    start(async () => {
      const r = await acao();
      if (r.success) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
      onClose();
    });
  }

  return (
    <FolhaCurta
      titulo={reserva.petNome}
      descricao={`${reserva.tutorNome}, ${reserva.servicoNome.toLowerCase()}`}
      onClose={onClose}
      rotulo="reserva"
      rodape={
        confirmar ? (
          <div className="space-y-2">
            <p className="text-center text-[15px]">
              Cancelar a reserva de {reserva.petNome}? A vaga é liberada.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmar(false)}
                className="btn-suave flex-1"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={pendente}
                onClick={() => rodar(() => cancelarReserva(tenantSlug, reserva.id))}
                className="h-11 flex-1 rounded-full bg-error text-[15px] font-medium text-white disabled:opacity-50"
              >
                Cancelar reserva
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {!reserva.hospedado ? (
              <button
                type="button"
                onClick={onRemarcar}
                className="btn-suave"
              >
                Remarcar
              </button>
            ) : null}
            {!reserva.hospedado ? (
              <button
                type="button"
                onClick={() => setConfirmar(true)}
                className="btn-suave text-error"
              >
                Cancelar
              </button>
            ) : null}
            {!reserva.hospedado ? (
              <button
                type="button"
                disabled={pendente}
                onClick={() => setCheckin(true)}
                className="plataforma-btn-coral col-span-2 h-11"
              >
                {creche ? "Registrar entrada" : "Fazer check-in"}
              </button>
            ) : !reserva.saiu ? (
              <button
                type="button"
                disabled={pendente}
                onClick={() => rodar(() => fazerCheckout(tenantSlug, reserva.id))}
                className="plataforma-btn-coral col-span-2 h-11"
              >
                {creche ? "Registrar saída" : "Fazer check-out"}
              </button>
            ) : (
              <p className="col-span-2 text-center text-sm text-aco">Estadia encerrada.</p>
            )}
          </div>
        )
      }
    >
      <dl className="grid gap-2.5 text-[15px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
        <div>
          <dt className="text-aco">{creche ? "Dia" : "Check-in"}</dt>
          <dd className="font-medium first-letter:uppercase">{formatarDataCurta(reserva.dataEntrada)}</dd>
        </div>
        {!creche ? (
          <div>
            <dt className="text-aco">Check-out</dt>
            <dd className="font-medium first-letter:uppercase">{formatarDataCurta(reserva.dataSaida)}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-aco">Situação</dt>
          <dd className="font-medium">{reserva.statusLabel}</dd>
        </div>
      </dl>
    </FolhaCurta>
  );
}

/**
 * Quadro de estadias (hotel/creche): dia vazio abre a reserva naquele dia;
 * a barra abre o detalhe com Remarcar, Cancelar e Check-in/Check-out.
 */
export function AgendaReservasBoard({
  tenantSlug,
  reservas,
  vagasHotel,
  vagasCreche,
  hojeKey,
  profissionais,
  horarioHref,
  abas,
}: AgendaReservasBoardProps) {
  const [gaveta, setGaveta] = useState<GavetaPrefill | null>(null);
  const [aberta, setAberta] = useState<ReservaHotelItem | null>(null);
  // Creche ocupa o próprio dia: no quadro ela vira uma barra de 1 dia.
  const itens = reservas.map((r) => ({
    ...r,
    dataSaidaQuadro: r.dataSaida <= r.dataEntrada ? addDaysToDateKey(r.dataEntrada, 1) : r.dataSaida,
  }));
  const fim = itens.map((i) => i.dataSaidaQuadro).reduce((a, b) => (a > b ? a : b), addDaysToDateKey(hojeKey, 13));
  const days = eachDateKey(hojeKey, fim).slice(0, 21);
  // Hotel e creche têm vagas separadas: um não enche o outro.
  const noDia = (tipo: ReservaHotelItem["tipo"], day: string) =>
    itens.filter((i) => i.tipo === tipo && !i.saiu && occupiesDay(i.dataEntrada, i.dataSaidaQuadro, day)).length;
  const comCreche = itens.some((i) => i.tipo === "CRECHE");

  return (
    <div>
      <PageHeader
        title="Reservas"
        actions={
          <HotelAcoesCabecalho
            tenantSlug={tenantSlug}
            profissionais={profissionais}
            horarioHref={horarioHref}
          />
        }
      />
      {abas}
      <div className="cartao overflow-x-auto p-5 sm:p-6">
        <div
          className="quadro-reservas grid min-w-max items-center gap-x-1 gap-y-2"
          style={{ "--dias": days.length } as CSSProperties}
        >
          <div className="sticky left-0 z-10 self-stretch bg-[var(--surface)]" />
          {days.map((day) => {
            const hotel = noDia("HOSPEDAGEM", day);
            const creche = noDia("CRECHE", day);
            const cheio = vagasHotel > 0 && hotel >= vagasHotel;
            const [semana, numero] = [DIA_CURTO[new Date(`${day}T12:00:00Z`).getUTCDay()], Number(day.slice(8))];
            return (
              <button
                key={day}
                type="button"
                onClick={() => setGaveta({ dateKey: day })}
                aria-label={`Nova reserva com entrada ${formatarDataCurta(day)}: ${hotel} de ${vagasHotel} no hotel, ${creche} de ${vagasCreche} na creche`}
                className={cn(
                  "mb-2 self-start rounded-[18px] px-1 py-2.5 text-center transition-colors",
                  cheio
                    ? "bg-[var(--cheio,var(--noite))] text-[var(--cheio-texto,#fff)]"
                    : "bg-[var(--trilho)] hover:bg-[color-mix(in_srgb,var(--foreground)_8%,var(--trilho))]",
                )}
              >
                <span className="block text-[13px] opacity-70">{day === hojeKey ? "hoje" : semana}</span>
                <span className="block text-xl leading-tight tracking-[-0.03em] tabular-nums">{numero}</span>
                <span className="mt-1 block text-[13px] tabular-nums opacity-80">
                  {hotel}/{vagasHotel}
                </span>
              </button>
            );
          })}

          {itens.length === 0 ? (
            <p className="py-10 text-center text-[15px] text-aco" style={{ gridColumn: "1 / -1" }}>
              Nenhuma reserva nestes dias. Toque num dia pra criar a primeira.
            </p>
          ) : null}

          {itens.map((reserva) => {
            const bar = barSpan(days, reserva.dataEntrada, reserva.dataSaidaQuadro);
            if (!bar) return null;
            return (
              <div key={reserva.id} className="contents">
                <div className="sticky left-0 z-10 flex min-w-0 items-center gap-3 bg-[var(--surface)] pr-3" style={{ gridColumn: 1 }}>
                  <span className="foto-reserva">
                    <PetAvatar nome={reserva.petNome} fotoUrl={reserva.petFoto} size="sm" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{reserva.petNome}</p>
                    <p className="truncate text-[13px] text-aco">{reserva.tutorNome}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAberta(reserva)}
                  className="barra-estadia"
                  data-situacao={
                    reserva.saiu ? "saiu" : reserva.hospedado ? "dentro" : reserva.tipo === "CRECHE" ? "creche" : undefined
                  }
                  style={{ gridColumn: `${bar.start + 2} / span ${bar.span}` }}
                  aria-label={`Estadia de ${reserva.petNome}: ${formatarDataCurta(reserva.dataEntrada)} até ${formatarDataCurta(reserva.dataSaida)}, ${reserva.statusLabel}`}
                >
                  {bar.span > 1 ? `${bar.span} noites` : null}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-aco">
        <Legenda cor="var(--suave)" texto="Reservado" />
        <Legenda cor="var(--cheio, var(--noite))" texto="Hospedado" />
        {itens.some((reserva) => reserva.saiu) ? <Legenda cor="var(--trilho)" texto="Já saiu" /> : null}
        {comCreche ? <Legenda cor="var(--pop)" texto="Creche" /> : null}
      </p>

      {gaveta ? (
        <AgendamentoGaveta
          tenantSlug={tenantSlug}
          modo="reserva"
          prefill={gaveta}
          onClose={() => setGaveta(null)}
        />
      ) : null}
      {aberta ? (
        <ReservaDetalhe
          tenantSlug={tenantSlug}
          reserva={aberta}
          onClose={() => setAberta(null)}
          onRemarcar={() => {
            const r = aberta;
            setAberta(null);
            setGaveta({
              reserva: {
                id: r.id,
                petNome: r.petNome,
                tutorNome: r.tutorNome,
                tipo: r.tipo,
                checkinKey: r.dataEntrada,
                checkoutKey: r.dataSaida,
              },
            });
          }}
        />
      ) : null}
    </div>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-3 rounded-full" style={{ background: cor }} aria-hidden /> {texto}
    </span>
  );
}
