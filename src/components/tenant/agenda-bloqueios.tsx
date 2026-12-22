"use client";

import {
  criarBloqueioRapido,
  criarFolga,
  type AgendaActionState,
} from "@/actions/tenant/agenda";
import { FolhaCurta } from "@/components/tenant/agendamento-acoes";
import { formatarDataCurta, toDateKeyBR } from "@/lib/agenda-date";
import { cn } from "@/lib/cn";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type Prof = { value: string; label: string };

const initialState: AgendaActionState = { success: false, message: "" };
const DIA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function ChipSimples({
  ativo,
  onClick,
  children,
  className,
  rotulo,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  rotulo?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      aria-label={rotulo}
      onClick={onClick}
      className={cn(
        "escolha shrink-0 justify-center",
        className,
      )}
    >
      {children}
    </button>
  );
}

function ProfChips({
  profissionais,
  valor,
  onChange,
}: {
  profissionais: Prof[];
  valor: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Profissional">
      {profissionais.map((p) => (
        <ChipSimples key={p.value} ativo={valor === p.value} onClick={() => onChange(p.value)}>
          {p.label}
        </ChipSimples>
      ))}
    </div>
  );
}

/** "Bloquear horário": almoço, resto do dia ou das/até, no dia aberto na Agenda. */
export function BloquearHorarioFolha({
  tenantSlug,
  dateKey,
  profissionais,
  profissionalInicial = "",
  onClose,
  onFeito,
}: {
  tenantSlug: string;
  dateKey: string;
  profissionais: Prof[];
  profissionalInicial?: string;
  onClose: () => void;
  onFeito: () => void;
}) {
  const [profissionalId, setProfissionalId] = useState(
    profissionais.length === 1 ? profissionais[0].value : profissionalInicial,
  );
  const [preset, setPreset] = useState<"almoco" | "resto" | "livre" | "">("");
  const [das, setDas] = useState("14:00");
  const [ate, setAte] = useState("18:00");
  const [observacao, setObservacao] = useState("");
  const [enviando, start] = useTransition();

  function faixa(): [string, string] {
    if (preset === "almoco") return ["12:00", "13:00"];
    if (preset === "resto") {
      if (dateKey !== toDateKeyBR(new Date())) return ["00:00", "23:59"];
      const agora = new Date();
      const h = new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "America/Sao_Paulo",
      }).format(agora);
      return [h, "23:59"];
    }
    return [das, ate];
  }

  function confirmar() {
    const [ini, fim] = faixa();
    const fd = new FormData();
    fd.set("profissionalId", profissionalId);
    fd.set("dateKey", dateKey);
    fd.set("horaInicio", ini);
    fd.set("horaFim", fim);
    if (observacao) fd.set("observacao", observacao);
    start(async () => {
      const r = await criarBloqueioRapido(tenantSlug, initialState, fd);
      if (!r.success) return void toast.error(r.message);
      toast.success(r.message);
      onFeito();
      onClose();
    });
  }

  return (
    <FolhaCurta
      titulo="Bloquear horário"
      descricao={formatarDataCurta(dateKey)}
      onClose={onClose}
      rotulo="bloquear"
      rodape={
        <button
          type="button"
          disabled={!profissionalId || !preset || enviando}
          onClick={confirmar}
          className="plataforma-btn-coral h-12 w-full text-base"
        >
          {enviando ? "Salvando…" : "Bloquear"}
        </button>
      }
    >
      {profissionais.length > 1 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Profissional</h3>
          <ProfChips profissionais={profissionais} valor={profissionalId} onChange={setProfissionalId} />
        </section>
      ) : null}
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Quando</h3>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quando">
          <ChipSimples ativo={preset === "almoco"} onClick={() => setPreset("almoco")}>
            Almoço 12h–13h
          </ChipSimples>
          <ChipSimples ativo={preset === "resto"} onClick={() => setPreset("resto")}>
            Resto do dia
          </ChipSimples>
          <ChipSimples ativo={preset === "livre"} onClick={() => setPreset("livre")}>
            Das… até…
          </ChipSimples>
        </div>
        {preset === "livre" ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm text-aco">
              Das
              <input
                type="time"
                value={das}
                onChange={(e) => setDas(e.target.value)}
                className="mt-1 w-full rounded-xl border border-concreto/12 bg-surface px-3 py-2 text-foreground"
              />
            </label>
            <label className="text-sm text-aco">
              Até
              <input
                type="time"
                value={ate}
                onChange={(e) => setAte(e.target.value)}
                className="mt-1 w-full rounded-xl border border-concreto/12 bg-surface px-3 py-2 text-foreground"
              />
            </label>
          </div>
        ) : null}
      </section>
      <input
        value={observacao}
        onChange={(e) => setObservacao(e.target.value)}
        placeholder="Motivo (opcional)"
        aria-label="Motivo"
        className="w-full rounded-xl border border-concreto/12 bg-surface px-3 py-2.5 text-sm"
      />
    </FolhaCurta>
  );
}

/** "Folga ou feriado": 1 ou mais dias inteiros, pra equipe toda de uma vez. */
export function FolgaFolha({
  tenantSlug,
  profissionais,
  titulo = "Folga ou feriado",
  textoTodos = "Todos os profissionais",
  onClose,
  onFeito,
}: {
  tenantSlug: string;
  profissionais: Prof[];
  titulo?: string;
  textoTodos?: string;
  onClose: () => void;
  onFeito: () => void;
}) {
  const hojeKey = toDateKeyBR(new Date());
  const dias = Array.from({ length: 28 }, (_, i) => somarDias(hojeKey, i));
  const [marcados, setMarcados] = useState<string[]>([]);
  const [todos, setTodos] = useState(true);
  const [profissionalId, setProfissionalId] = useState(
    profissionais.length === 1 ? profissionais[0].value : "",
  );
  const [feriado, setFeriado] = useState(false);
  const [enviando, start] = useTransition();

  function alternar(d: string) {
    setMarcados((a) => (a.includes(d) ? a.filter((x) => x !== d) : [...a, d]));
  }

  function confirmar() {
    start(async () => {
      const r = await criarFolga(tenantSlug, {
        dias: marcados,
        todos: todos || profissionais.length === 1,
        profissionalId: todos ? undefined : profissionalId,
        tipo: feriado ? "FERIADO" : "FOLGA",
      });
      if (!r.success) return void toast.error(r.message);
      toast.success(r.message);
      onFeito();
      onClose();
    });
  }

  return (
    <FolhaCurta
      titulo={titulo}
      onClose={onClose}
      rotulo="folga"
      rodape={
        <button
          type="button"
          disabled={marcados.length === 0 || (!todos && !profissionalId) || enviando}
          onClick={confirmar}
          className="plataforma-btn-coral h-12 w-full text-base"
        >
          {enviando
            ? "Salvando…"
            : marcados.length > 1
              ? `Fechar ${marcados.length} dias`
              : "Fechar o dia"}
        </button>
      }
    >
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias">
        {dias.map((d) => {
          const dt = new Date(`${d}T12:00:00Z`);
          const semana = DIA_CURTO[dt.getUTCDay()];
          return (
            <ChipSimples
              key={d}
              ativo={marcados.includes(d)}
              onClick={() => alternar(d)}
              rotulo={`${semana} ${dt.getUTCDate()}`}
              className="!flex !min-h-[58px] flex-col !gap-0 !rounded-[18px] !px-0"
            >
              <span className="text-[13px] font-normal opacity-65">{semana}</span>
              <span className="text-lg leading-tight tabular-nums">{dt.getUTCDate()}</span>
            </ChipSimples>
          );
        })}
      </div>
      {profissionais.length > 1 ? (
        <label className="flex items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            checked={todos}
            onChange={(e) => setTodos(e.target.checked)}
            className="size-4 accent-accent"
          />
          {textoTodos}
        </label>
      ) : null}
      {!todos && profissionais.length > 1 ? (
        <ProfChips profissionais={profissionais} valor={profissionalId} onChange={setProfissionalId} />
      ) : null}
      <label className="flex items-center gap-3 text-[15px]">
        <input
          type="checkbox"
          checked={feriado}
          onChange={(e) => setFeriado(e.target.checked)}
          className="size-4 accent-accent"
        />
        É feriado
      </label>
    </FolhaCurta>
  );
}
