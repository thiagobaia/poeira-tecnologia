"use client";

import { Arte, ColunaDoDia, type NichoPainel } from "@/components/tenant/inicio/arte";
import { Cartao, Destaque } from "@/components/tenant/inicio/cartao";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import type { PainelDinheiroData } from "@/lib/painel-dinheiro";
import { getUserInitials } from "@/lib/user-display";
import { ChevronRight, Package, Repeat, UserRoundX, Wallet } from "lucide-react";
import Link from "next/link";
import { useState, type KeyboardEvent, type PointerEvent } from "react";

export type SumidosResumo = {
  total: number;
  dias: number;
  href: string;
  rotulo: string;
  /** Quem sumiu há menos tempo: os mais fáceis de trazer de volta. */
  pessoas: { id: string; nome: string; dias: number }[];
};

const reaisCurto = (v: number) => `R$ ${Math.round(v).toLocaleString("pt-BR")}`;

function dia(dateKey: string, opcoes: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...opcoes }).format(new Date(`${dateKey}T12:00:00Z`));
}

/** 30 dias no desenho do negócio: pente, bolhas ou flores. */
export function MovimentoCartao({ data, href, nicho, className }: { data: PainelDinheiroData; href: string; nicho: NichoPainel; className?: string }) {
  const dias = data.receitaDias;
  const ultimo = dias.length - 1;
  const [foco, setFoco] = useState<number | null>(null);
  const total = dias.reduce((soma, d) => soma + d.valor, 0);
  const abertos = dias.filter((d) => d.valor > 0).length;
  const media = abertos ? total / abertos : 0;
  const max = Math.max(1, ...dias.map((d) => d.valor));
  const atual = foco === null ? null : dias[foco];
  const lido = dias[foco ?? ultimo];

  function mover(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setFoco(Math.max(0, Math.min(ultimo, Math.floor(((e.clientX - r.left) / r.width) * dias.length))));
  }
  function teclar(e: KeyboardEvent<HTMLDivElement>) {
    const passo = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!passo) return;
    e.preventDefault();
    setFoco((f) => Math.max(0, Math.min(ultimo, (f ?? ultimo) + passo)));
  }

  return (
    <Cartao icone={Wallet} titulo="Últimos 30 dias" href={href} hrefRotulo="Abrir o financeiro" className={className}>
      <Destaque
        valor={atual ? formatarMoeda(atual.valor).replace(/,00$/, "") : reaisCurto(total)}
        apoio={
          atual
            ? dia(atual.dia, { weekday: "long", day: "numeric", month: "short" }).replace(".", "")
            : media > 0
              ? `média de ${reaisCurto(media)} por dia aberto`
              : "ainda sem movimento"
        }
      />
      <div
        role="slider"
        tabIndex={0}
        aria-label="Dia"
        aria-valuemin={0}
        aria-valuemax={ultimo}
        aria-valuenow={foco ?? ultimo}
        aria-valuetext={`${dia(lido.dia, { day: "numeric", month: "long" })}: ${formatarMoeda(lido.valor)}`}
        onPointerMove={mover}
        onPointerDown={mover}
        onPointerLeave={() => setFoco(null)}
        onBlur={() => setFoco(null)}
        onKeyDown={teclar}
        className={cn("mt-auto cursor-default touch-pan-y pt-6", nicho === "PETSHOP" ? "h-[132px] sm:h-[212px]" : "h-[180px] sm:h-[212px]")}
      >
        <div className="flex h-full" aria-hidden>
          {dias.map((d, i) => (
            <span key={d.dia} className="flex h-full min-w-0 flex-1 items-end justify-center">
              <ColunaDoDia nicho={nicho} parte={d.valor / max} foco={i === (foco ?? ultimo)} />
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3 flex justify-between text-[13px] text-aco" aria-hidden>
        {[0, 10, 20].map((i) => (
          <span key={i}>{dia(dias[i].dia, { day: "numeric", month: "short" }).replace(".", "")}</span>
        ))}
        <span>Hoje</span>
      </div>
    </Cartao>
  );
}

/** Quem não voltou, com nome e há quantos dias. */
export function SumidosCartao({ sumidos, nicho, className }: { sumidos: SumidosResumo; nicho: NichoPainel; className?: string }) {
  if (sumidos.total === 0) {
    return (
      <Cartao icone={UserRoundX} titulo="Chame de volta" className={className}>
        <div className="grid flex-1 place-content-center justify-items-center py-6 text-center">
          <Arte nicho={nicho} peca="sumidos" className="size-24" />
          <p className="mt-4 text-[17px] font-medium">Todo mundo voltando</p>
          <p className="cartao-apoio mt-1 text-[15px]">Ninguém passou de {sumidos.dias} dias.</p>
        </div>
      </Cartao>
    );
  }
  return (
    <Cartao icone={UserRoundX} titulo="Chame de volta" href={sumidos.href} hrefRotulo="Ver todos e chamar no WhatsApp" className={className}>
      <Destaque valor={sumidos.total} apoio={`sem voltar há mais de ${sumidos.dias} dias`} />
      <ul className="-mx-2 mt-4 flex flex-1 flex-col justify-between">
        {sumidos.pessoas.slice(0, 4).map((p) => (
          <li key={p.id}>
            <Link href={sumidos.href} className="linha-folha flex items-center gap-3 rounded-2xl px-2 py-1.5">
              <span className="cartao-icone grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-medium" aria-hidden>
                {getUserInitials(p.nome)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{p.nome}</span>
              <span className="shrink-0 rounded-full bg-[var(--trilho)] px-2.5 py-1 text-[13px] tabular-nums">{p.dias} dias</span>
            </Link>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

/** Pendências que pedem ação (o que já está na lista do dia não repete aqui). */
export function AvisosDoInicio({
  planosSolicitados,
  estoqueBaixo,
  clubeHref,
  produtosHref,
}: {
  planosSolicitados: number;
  estoqueBaixo: number;
  clubeHref: string;
  produtosHref: string;
}) {
  const avisos = [
    planosSolicitados > 0 && {
      icone: Repeat,
      texto: `${planosSolicitados} ${planosSolicitados === 1 ? "cliente pediu" : "clientes pediram"} plano`,
      href: clubeHref,
    },
    estoqueBaixo > 0 && {
      icone: Package,
      texto: `${estoqueBaixo} ${estoqueBaixo === 1 ? "produto acabando" : "produtos acabando"}`,
      href: produtosHref,
    },
  ].filter((a): a is { icone: typeof Package; texto: string; href: string } => Boolean(a));
  if (avisos.length === 0) return null;
  return (
    <ul aria-label="Pendências" className="-mx-2 mb-3">
      {avisos.map(({ icone: Icone, texto, href }) => (
        <li key={href}>
          <Link href={href} className="linha-folha flex min-h-12 items-center gap-3 rounded-2xl px-2 py-1 text-[15px] font-medium text-foreground">
            <span className="cartao-icone grid size-10 shrink-0 place-items-center rounded-full" aria-hidden>
              <Icone className="size-[18px]" strokeWidth={1.6} />
            </span>
            <span className="min-w-0 flex-1">{texto}</span>
            <ChevronRight className="size-4 shrink-0 text-aco" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
