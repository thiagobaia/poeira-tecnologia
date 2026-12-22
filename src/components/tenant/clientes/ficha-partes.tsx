"use client";

import type { ClienteHistoricoItem } from "@/actions/tenant/clientes";
import { formatarMoeda } from "@/lib/format";
import { useState, type ReactNode } from "react";

/** Peças da ficha, usadas na página do cliente e na do pet. */

const DIA_MS = 86_400_000;
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MES_LONGO = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const POR_VEZ = 12;

const tempo = (dia: string) => Date.parse(`${dia}T12:00:00Z`);
const diasEntre = (a: string, b: string) => Math.round((tempo(b) - tempo(a)) / DIA_MS);
const semanaDe = (dia: string) => new Date(tempo(dia)).getUTCDay();
export const diaMes = (dia: string) => `${Number(dia.slice(8))} de ${MES[Number(dia.slice(5, 7)) - 1]}`;

/** O valor que mais aparece (null se a lista é vazia). */
function maisComum<T extends string | number>(lista: T[]): T | null {
  const conta = new Map<T, number>();
  for (const x of lista) conta.set(x, (conta.get(x) ?? 0) + 1);
  return [...conta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Tudo o que dá pra tirar do histórico: ritmo, costume e o próximo horário. */
export function lerHistorico(itens: ClienteHistoricoItem[], hoje: string) {
  const visitas = itens.filter((i) => i.status === "COMPARECEU");
  const proximo = itens
    .filter((i) => i.dia >= hoje && (i.status === "CONFIRMADO" || i.status === "AGUARDANDO"))
    .sort((a, b) => (a.dia + a.horario).localeCompare(b.dia + b.horario))[0];
  const dias = [...new Set(visitas.map((v) => v.dia))].sort();
  const intervalos = dias.slice(1).map((d, i) => diasEntre(dias[i], d)).sort((a, b) => a - b);
  const [ano, mes] = hoje.split("-").map(Number);
  const meses = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(ano, mes - 12 + i, 1));
    const chave = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    return { chave, nome: MES[d.getUTCMonth()], n: visitas.filter((v) => v.dia.startsWith(chave)).length };
  });
  return {
    visitas: visitas.length,
    gasto: visitas.reduce((t, v) => t + v.precoCobrado, 0),
    faltas: itens.filter((i) => i.status === "FALTOU").length,
    proximo,
    // Meio da lista: uma viagem de seis meses não estraga a conta.
    ritmo: intervalos.length >= 2 ? intervalos[Math.floor(intervalos.length / 2)] : null,
    desde: dias.length ? diasEntre(dias[dias.length - 1], hoje) : null,
    profissional: maisComum(visitas.map((v) => v.profissionalNome)),
    semana: maisComum(visitas.map((v) => semanaDe(v.dia))),
    hora: maisComum(visitas.map((v) => v.horario.slice(0, 2))),
    meses,
  };
}

function fraseRitmo(ritmo: number | null, desde: number | null, marcado: boolean) {
  if (desde === null) return "Ainda não veio nenhuma vez";
  const ultima = desde === 0 ? "Veio hoje" : desde === 1 ? "Veio ontem" : `Veio há ${desde} dias`;
  if (!ritmo) return ultima;
  if (marcado || desde <= ritmo * 1.3) return `${ultima}. Costuma voltar a cada ${ritmo} dias`;
  return `Costuma voltar a cada ${ritmo} dias e já faz ${desde}`;
}

export function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="cartao flex flex-col items-center justify-center px-4 py-6 text-center">
      <p className="cartao-apoio text-[15px]">{rotulo}</p>
      <p className="mt-1 max-w-full truncate text-[30px] leading-[1.15] tracking-[-0.045em] tabular-nums">{valor}</p>
    </div>
  );
}

export function Costume({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="cartao-apoio shrink-0 text-[15px]">{rotulo}</dt>
      <dd className="min-w-0 text-right text-[15px] font-medium">{children}</dd>
    </div>
  );
}

const SITUACAO: Record<string, string> = {
  COMPARECEU: "bg-[var(--suave)] text-foreground",
  AGUARDANDO: "bg-[var(--pop)] text-[#1d1d1f]",
  CONFIRMADO: "bg-[var(--trilho)] text-foreground",
  FALTOU: "bg-[color-mix(in_srgb,#dc2626_12%,var(--surface))] text-[color-mix(in_srgb,#dc2626_75%,var(--foreground))]",
  CANCELADO: "bg-[var(--trilho)] text-aco",
};

export function Historico({ itens }: { itens: ClienteHistoricoItem[] }) {
  const [quantos, setQuantos] = useState(POR_VEZ);
  const grupos: { mes: string; itens: ClienteHistoricoItem[] }[] = [];
  for (const i of itens.slice(0, quantos)) {
    const mes = `${MES_LONGO[Number(i.dia.slice(5, 7)) - 1]} de ${i.dia.slice(0, 4)}`;
    if (grupos.at(-1)?.mes === mes) grupos.at(-1)!.itens.push(i);
    else grupos.push({ mes, itens: [i] });
  }
  return (
    <section className="cartao p-5 sm:p-7" aria-label="Histórico">
      <h2 className="text-[17px] font-medium tracking-[-0.015em]">Histórico</h2>
      {itens.length === 0 ? <p className="cartao-apoio py-10 text-center text-[15px]">Nenhum horário por aqui ainda.</p> : null}
      {grupos.map((g) => (
        <div key={g.mes} className="mt-5">
          <h3 className="cartao-apoio text-[15px]">{g.mes}</h3>
          <ul className="mt-1">
            {g.itens.map((i) => (
              <li key={i.id} className="linha-folha -mx-3 flex items-center gap-4 rounded-2xl px-3 py-2.5">
                <span className="cartao-icone grid size-12 shrink-0 place-items-center rounded-2xl text-center leading-none">
                  <span>
                    <span className="block text-[17px] tabular-nums">{Number(i.dia.slice(8))}</span>
                    <span className="cartao-apoio mt-1 block text-xs">{SEMANA[semanaDe(i.dia)].slice(0, 3)}</span>
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{i.servicoNome}</span>
                  <span className="cartao-apoio block truncate text-sm tabular-nums">
                    {i.horario} com {i.profissionalNome}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {i.status === "COMPARECEU" ? (
                    <span className="block text-[15px] tabular-nums">{i.cobertoPlano ? "Clube" : formatarMoeda(i.precoCobrado)}</span>
                  ) : (
                    <span className={`inline-block rounded-full px-3 py-1 text-sm ${SITUACAO[i.status] ?? ""}`}>{i.statusLabel}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {itens.length > quantos ? (
        <div className="mt-5 text-center">
          <button type="button" className="btn-suave" onClick={() => setQuantos((q) => q + 24)}>
            Ver mais {Math.min(24, itens.length - quantos)}
          </button>
        </div>
      ) : null}
    </section>
  );
}

export type Ritmo = ReturnType<typeof lerHistorico>;

/** O cartão escuro: a frase do ritmo e as visitas dos últimos 12 meses. */
export function VisitasMes({ r }: { r: Ritmo }) {
  const maior = Math.max(1, ...r.meses.map((m) => m.n));
  return (
    <section data-tom="noite" className="cartao flex flex-col p-6 sm:p-8" aria-label="Visitas mês a mês">
      <p className="text-balance text-center text-[clamp(1.25rem,1rem+1vw,1.625rem)] leading-snug tracking-[-0.03em]">{fraseRitmo(r.ritmo, r.desde, Boolean(r.proximo))}</p>
      <ol className="mt-8 grid flex-1 grid-cols-12 items-end gap-1.5 sm:gap-3">
        {r.meses.map((m, i) => (
          <li key={m.chave} className="flex h-full min-h-36 flex-col items-center justify-end gap-2" aria-label={`${m.nome}: ${m.n} ${m.n === 1 ? "visita" : "visitas"}`}>
            <span className="text-sm tabular-nums" aria-hidden>{m.n || ""}</span>
            <span
              aria-hidden
              className="w-full max-w-9 rounded-full"
              style={{ height: m.n ? `${Math.max(22, (m.n / maior) * 96)}px` : 8, background: m.n ? (i === 11 ? "var(--pop)" : "var(--dado)") : "var(--trilho)" }}
            />
            <span className="cartao-apoio text-xs sm:text-sm" aria-hidden>{m.nome}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function ProximoHorario({ proximo, hoje }: { proximo: Ritmo["proximo"]; hoje: string }) {
  return (
    <section className="cartao col-span-2 flex items-center gap-4 p-5" aria-label="Próximo horário">
      {proximo ? (
        <>
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[var(--pop)] text-center leading-none text-[#1d1d1f]">
            <span>
              <span className="block text-xl tabular-nums">{Number(proximo.dia.slice(8))}</span>
              <span className="mt-1 block text-xs">{MES[Number(proximo.dia.slice(5, 7)) - 1]}</span>
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-medium tracking-[-0.015em]">
              {proximo.dia === hoje ? "Hoje" : SEMANA[semanaDe(proximo.dia)].replace(/^./, (c) => c.toUpperCase())} às {proximo.horario}
            </span>
            <span className="cartao-apoio block truncate text-[15px]">
              {proximo.servicoNome} com {proximo.profissionalNome}
            </span>
          </span>
        </>
      ) : (
        <p className="cartao-apoio w-full py-3 text-center text-[15px]">Nenhum horário marcado</p>
      )}
    </section>
  );
}
