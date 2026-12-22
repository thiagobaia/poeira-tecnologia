"use client";

import type { AgendaDiaItem } from "@/components/tenant/agenda-day-list";
import { toDateKeyBR } from "@/lib/agenda-date";
import { formatarMoeda } from "@/lib/format";
import { useEffect, useState } from "react";

const agoraHM = () =>
  new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date());
const minutos = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

function emQuanto(min: number) {
  if (min <= 0) return "agora";
  if (min < 60) return `em ${min} min`;
  return `em ${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;
}

/** Hoje: quem é o próximo e quem vem depois. Outro dia: quanto está marcado. */
export function AgendaASeguir({
  agendamentos,
  dateKey,
  onAbrir,
}: {
  agendamentos: AgendaDiaItem[];
  dateKey: string;
  onAbrir: (item: AgendaDiaItem) => void;
}) {
  const [agora, setAgora] = useState(agoraHM);
  useEffect(() => {
    const t = setInterval(() => setAgora(agoraHM()), 60_000);
    return () => clearInterval(t);
  }, []);

  const doDia = agendamentos.filter((a) => a.dateKey === dateKey && a.status !== "CANCELADO");
  const hoje = dateKey === toDateKeyBR(new Date());
  const fila = hoje ? doDia.filter((a) => (a.status === "CONFIRMADO" || a.status === "AGUARDANDO") && a.horaInicio >= agora) : [];
  const [proximo, ...depois] = fila;

  if (!proximo) {
    const valor = doDia.reduce((t, a) => t + (a.status === "FALTOU" ? 0 : Number(a.precoCobrado)), 0);
    const passou = hoje || dateKey < toDateKeyBR(new Date());
    return (
      <section data-tom="noite" className="cartao grid content-center px-5 py-7 text-center" aria-label="Resumo do dia">
        <p className="cartao-apoio text-[15px]">{passou ? "Rendeu" : "Previsto"}</p>
        <p className="mt-2 text-[34px] leading-none tracking-[-0.05em] tabular-nums">{formatarMoeda(valor).replace(/,\d{2}$/, "")}</p>
        <p className="cartao-apoio mt-3 text-[15px]">
          {doDia.length === 0 ? "Nada marcado" : `${doDia.length} ${doDia.length === 1 ? "horário" : "horários"}`}
        </p>
      </section>
    );
  }

  return (
    <section data-tom="noite" className="cartao p-5" aria-label="A seguir">
      <button type="button" onClick={() => onAbrir(proximo)} className="block w-full text-center">
        <span className="cartao-apoio block text-[15px]">A seguir, {emQuanto(minutos(proximo.horaInicio) - minutos(agora))}</span>
        <span className="mt-2 block text-[44px] leading-none tracking-[-0.055em] tabular-nums">{proximo.horaInicio}</span>
        <span className="mt-3 block truncate text-[17px] font-medium tracking-[-0.015em]">{proximo.pet?.nome ?? proximo.clienteNome}</span>
        <span className="cartao-apoio block truncate text-[15px]">
          {proximo.servicoNome} com {proximo.profissionalNome.split(" ")[0]}
        </span>
      </button>
      {depois.length > 0 ? (
        <ul className="mt-5 grid gap-1 border-t border-white/10 pt-3">
          {depois.slice(0, 3).map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => onAbrir(a)} className="flex w-full items-baseline gap-3 rounded-xl px-1 py-1.5 text-left text-[15px]">
                <span className="cartao-apoio shrink-0 tabular-nums">{a.horaInicio}</span>
                <span className="min-w-0 truncate">{a.pet?.nome ?? a.clienteNome}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
