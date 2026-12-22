"use client";

import { emMinutos } from "@/components/tenant/inicio/hora-agora";
import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { cn } from "@/lib/cn";
import type { PainelDinheiroItem } from "@/lib/painel-dinheiro";
import { getUserInitials } from "@/lib/user-display";
import { useEffect, useRef } from "react";

const DURACAO_PADRAO = 30;
const MINIMO_HORAS = 8;
/** Meia hora precisa caber com o nome escrito. */
const LARGURA_HORA = 108;
const ALTURA = 56;
const VAO = 6;

type Bloco = { item: PainelDinheiroItem; inicio: number; fim: number; faixa: number };
type Linha = { id: string; nome: string; blocos: Bloco[]; faixas: number };

/** Uma linha por profissional; encaixe por cima de outro horário desce uma faixa. */
function porProfissional(itens: PainelDinheiroItem[]): Linha[] {
  const grupos = new Map<string, PainelDinheiroItem[]>();
  for (const item of itens) grupos.set(item.profissional.id, [...(grupos.get(item.profissional.id) ?? []), item]);
  return [...grupos.values()]
    .map((lista) => {
      const fins: number[] = [];
      const blocos = lista
        .map((item) => {
          const inicio = emMinutos(item.hora);
          return { item, inicio, fim: Math.min(24 * 60, inicio + Math.max(15, item.minutos ?? DURACAO_PADRAO)) };
        })
        .sort((a, b) => a.inicio - b.inicio)
        .map((b) => {
          const livre = fins.findIndex((fim) => fim <= b.inicio);
          const faixa = livre === -1 ? fins.length : livre;
          fins[faixa] = b.fim;
          return { ...b, faixa };
        });
      return { ...lista[0].profissional, blocos, faixas: Math.max(1, fins.length) };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function situacaoDo(item: PainelDinheiroItem, proximoId: string | null): "atendido" | "proximo" | "marcado" | "faltou" {
  if (item.status === "COMPARECEU") return "atendido";
  if (item.status === "FALTOU") return "faltou";
  return item.id === proximoId ? "proximo" : "marcado";
}

/**
 * O dia inteiro, uma linha por profissional: cada atendimento no horário e no
 * tamanho que ele tem de verdade, e um traço marcando agora. Tocar abre.
 */
export function ReguaDoDia({
  itens,
  agora,
  proximoId,
  onAbrir,
}: {
  itens: PainelDinheiroItem[];
  agora: string | null;
  proximoId: string | null;
  onAbrir: (id: string) => void;
}) {
  const rolagem = useRef<HTMLDivElement>(null);
  const linhas = porProfissional(itens);
  const blocos = linhas.flatMap((l) => l.blocos);
  const min = agora ? emMinutos(agora) : null;

  let de = Math.floor(Math.min(...blocos.map((b) => b.inicio)) / 60);
  let ate = Math.ceil(Math.max(...blocos.map((b) => b.fim)) / 60);
  while (ate - de < MINIMO_HORAS) {
    if (ate < 20) ate += 1;
    else de -= 1;
  }
  const horas = ate - de;
  const pos = (m: number) => ((m - de * 60) / (horas * 60)) * 100;
  const noExpediente = min !== null && min >= de * 60 && min <= ate * 60;

  // Quando a régua rola, abre mostrando o horário de agora.
  const centro = noExpediente ? pos(min) / 100 : null;
  const jaRolou = useRef(false);
  useEffect(() => {
    const el = rolagem.current;
    if (!el || centro === null || jaRolou.current) return;
    jaRolou.current = true;
    el.scrollLeft = centro * el.scrollWidth - el.clientWidth / 2;
  }, [centro]);

  return (
    <div ref={rolagem} className="regua overflow-x-auto pt-1">
      <div className="flex w-max min-w-full">
        <div className="regua-equipe sticky left-0 z-20 w-14 shrink-0 pt-8 sm:w-36">
          {linhas.map((l) => (
            <div key={l.id} className="flex items-center gap-2.5" style={{ height: l.faixas * (ALTURA + VAO) }} title={l.nome}>
              <span className="cartao-icone grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-medium" aria-hidden>
                {getUserInitials(l.nome)}
              </span>
              <span className="min-w-0 max-sm:sr-only">
                <span className="block truncate text-[15px] font-medium leading-tight">{l.nome.split(" ")[0]}</span>
                <span className="block text-[13px] text-aco">{l.blocos.length} {l.blocos.length === 1 ? "horário" : "horários"}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="relative flex-1" style={{ minWidth: horas * LARGURA_HORA }}>
          <div className="relative h-8 text-[13px] tabular-nums text-aco" aria-hidden>
            {Array.from({ length: horas }, (_, i) => (
              <span
                key={i}
                className={cn("absolute top-0", noExpediente && Math.abs(min - (de + i) * 60) < 25 && "invisible")}
                style={{ left: `${(i / horas) * 100}%` }}
              >
                {de + i}h
              </span>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 top-7" aria-hidden>
            {Array.from({ length: horas + 1 }, (_, i) => (
              <span key={i} className="absolute inset-y-0 border-l border-dashed border-foreground/15" style={{ left: `${(i / horas) * 100}%` }} />
            ))}
          </div>
          {noExpediente ? (
            <span aria-hidden className="pointer-events-none absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-foreground" style={{ left: `${pos(min)}%` }}>
              <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-2.5 py-1 text-[13px] font-medium leading-none tabular-nums text-background">
                {agora}
              </span>
            </span>
          ) : null}
          {linhas.map((l) => (
            <ul key={l.id} className="relative" aria-label={`Horários de ${l.nome}`} style={{ height: l.faixas * (ALTURA + VAO) }}>
              {l.blocos.map(({ item, inicio, fim, faixa }) => {
                const nome = item.petNome ?? item.clienteNome;
                const situacao = situacaoDo(item, proximoId);
                return (
                  <li
                    key={item.id}
                    className="absolute px-[1.5px]"
                    style={{ left: `${pos(inicio)}%`, width: `${pos(fim) - pos(inicio)}%`, top: VAO / 2 + faixa * (ALTURA + VAO), height: ALTURA }}
                  >
                    <button
                      type="button"
                      onClick={() => onAbrir(item.id)}
                      data-situacao={situacao}
                      title={`${item.hora} ${nome}, ${item.servico}`}
                      aria-label={`${item.hora}, ${nome}, ${item.servico}, ${situacao === "proximo" ? "próximo" : situacao}`}
                      className="regua-bloco h-full w-full overflow-hidden rounded-2xl text-left"
                    >
                      <span className="regua-dentro flex h-full items-center gap-2">
                        {item.petNome ? (
                          <PetAvatar nome={item.petNome} fotoUrl={item.petFoto} size="sm" className="regua-foto ring-0" />
                        ) : null}
                        <span className="regua-nome min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium leading-tight">{nome.split(" ")[0]}</span>
                          <span className="block truncate text-xs leading-tight opacity-75">{item.servico}</span>
                        </span>
                        <span className="regua-iniciais w-full text-center text-xs font-medium">{getUserInitials(nome)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
