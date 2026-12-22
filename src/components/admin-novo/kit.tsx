"use client";

import { cn } from "@/lib/cn";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

/* Peças do admin novo: bloco cinza com cartões brancos dentro, números grandes
 * com centavos apagados, barras com o mês em destaque, rosca e avatares. */

const BRL = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** R$ 1.380,00 com os centavos mais claros. */
export function Dinheiro({ valor, className, centavos = true }: { valor: number; className?: string; centavos?: boolean }) {
  const [int, dec] = BRL.format(valor).split(",");
  return (
    <span className={cn("tabular-nums tracking-tight", className)}>
      <span className="mr-1 text-[0.55em] font-semibold opacity-60">R$</span>
      {int}
      {centavos ? <span className="opacity-40">,{dec}</span> : null}
    </span>
  );
}

export function Variacao({ pct, sufixo, claro }: { pct: number | null; sufixo?: string; claro?: boolean }) {
  if (pct === null || !Number.isFinite(pct)) return <span className={cn("text-xs", claro ? "text-white/70" : "text-muted")}>{sufixo ?? "sem comparação"}</span>;
  const sobe = pct >= 0;
  const Seta = sobe ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", claro ? "text-white/85" : sobe ? "text-emerald-600" : "text-red-600")}>
      <Seta className="size-3.5" aria-hidden />
      {sobe ? "+" : ""}
      {pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
      {sufixo ? <span className={claro ? "text-white/60" : "text-muted"}>&nbsp;{sufixo}</span> : null}
    </span>
  );
}

/** Bloco cinza (o "grupo") com título; os cartões brancos vão dentro. */
export function Bloco({ titulo, sub, acoes, children, className }: { titulo?: string; sub?: string; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("admin-bloco min-w-0 rounded-[28px] p-4 sm:p-5", className)}>
      {titulo ? (
        <header className="mb-4 flex items-start justify-between gap-3 px-1">
          <div>
            <h2 className="text-[17px] font-semibold tracking-tight text-foreground">{titulo}</h2>
            {sub ? <p className="mt-0.5 text-[13px] text-muted">{sub}</p> : null}
          </div>
          {acoes ? <div className="flex shrink-0 items-center gap-2">{acoes}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Cartao({ children, className, escuro, href }: { children: ReactNode; className?: string; escuro?: boolean; href?: string }) {
  const cls = cn(
    "admin-cartao block rounded-[22px] p-5",
    escuro && "admin-cartao-escuro",
    href && "transition-transform hover:-translate-y-0.5",
    className,
  );
  return href ? <Link href={href} className={cls}>{children}</Link> : <div className={cls}>{children}</div>;
}

export function IconeRedondo({ children, escuro }: { children: ReactNode; escuro?: boolean }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", escuro ? "bg-white/10 text-white" : "bg-foreground/[0.05] text-foreground")}>
      {children}
    </span>
  );
}

export function BotaoRedondo({ href, rotulo, children }: { href: string; rotulo: string; children: ReactNode }) {
  return (
    <Link href={href} aria-label={rotulo} title={rotulo} className="admin-pilula grid size-10 place-items-center rounded-full text-foreground hover:text-[var(--accent)]">
      {children}
    </Link>
  );
}

/** Barras finas por mês; o mês escolhido (ou o atual) fica escuro com o balão do valor. */
export function Barras({ pontos, altura = 190 }: { pontos: { rotulo: string; valor: number; detalhe?: string }[]; altura?: number }) {
  const [foco, setFoco] = useState(pontos.length - 1);
  const max = Math.max(1, ...pontos.map((p) => p.valor));
  const p = pontos[foco];
  return (
    <div>
      <div className="relative flex items-end gap-1.5 sm:gap-2.5" style={{ height: altura }} onMouseLeave={() => setFoco(pontos.length - 1)}>
        {pontos.map((pt, i) => {
          const h = Math.max(6, Math.round((pt.valor / max) * (altura - 56)));
          const ativo = i === foco;
          return (
            <button
              key={pt.rotulo + i}
              type="button"
              onMouseEnter={() => setFoco(i)}
              onFocus={() => setFoco(i)}
              aria-label={`${pt.rotulo}: R$ ${BRL.format(pt.valor)}`}
              className="relative flex h-full flex-1 items-end justify-center outline-none"
            >
              {ativo ? (
                <span
                  className={cn(
                    "absolute z-10 -translate-y-2 whitespace-nowrap rounded-xl bg-foreground px-2.5 py-1.5 text-left text-background shadow-lg",
                    i >= pontos.length - 2 ? "right-0" : i <= 1 ? "left-0" : "left-1/2 -translate-x-1/2",
                  )}
                  style={{ bottom: h }}
                >
                  <span className="block text-[13px] font-semibold tabular-nums">R$ {BRL.format(pt.valor)}</span>
                  <span className="block text-[10.5px] opacity-70">{pt.detalhe ?? pt.rotulo}</span>
                </span>
              ) : null}
              <span
                className={cn("w-full max-w-[34px] rounded-full transition-colors", ativo ? "admin-barra-ativa" : "bg-foreground/[0.09] hover:bg-foreground/20")}
                style={{ height: h }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5">
        {pontos.map((pt, i) => (
          <span key={pt.rotulo + i} className={cn("flex-1 text-center text-[11px]", i === foco ? "font-semibold text-foreground" : "text-muted")}>
            {pt.rotulo}
          </span>
        ))}
      </div>
      <span className="sr-only">Mês em foco: {p?.rotulo}</span>
    </div>
  );
}

/** Rosca: fatias com cor própria, total no meio. */
export function Rosca({ fatias, centro, sub }: { fatias: { valor: number; cor: string }[]; centro: string; sub: string }) {
  const total = fatias.reduce((a, f) => a + f.valor, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  const offsets = fatias.map((_, i) => fatias.slice(0, i).reduce((a, f) => a + (f.valor / total) * c, 0));
  return (
    <div className="relative grid size-[150px] shrink-0 place-items-center">
      <svg viewBox="0 0 140 140" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="70" cy="70" r={r} fill="none" stroke="currentColor" strokeOpacity="0.07" strokeWidth="16" />
        {fatias.map((f, i) => {
          const len = (f.valor / total) * c;
          return (
            <circle key={i} cx="70" cy="70" r={r} fill="none" stroke={f.cor} strokeWidth="16" strokeLinecap="butt"
              strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-offsets[i]} />
          );
        })}
      </svg>
      <div className="text-center">
        <p className="font-display text-2xl font-bold tabular-nums text-foreground">{centro}</p>
        <p className="text-[11px] text-muted">{sub}</p>
      </div>
    </div>
  );
}

const TONS = ["#f97316", "#8b5cf6", "#0ea5e9", "#10b981", "#ec4899", "#eab308", "#6366f1"];
export function Avatar({ nome, tamanho = 36, className }: { nome: string; tamanho?: number; className?: string }) {
  const iniciais = nome.split(/\s+/).filter((p) => /^\p{L}/u.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
  const tom = TONS[[...nome].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TONS.length];
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-white", className)}
      style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.36, background: tom }}
      aria-hidden
    >
      {iniciais}
    </span>
  );
}

export function PilhaAvatares({ nomes, extra }: { nomes: string[]; extra?: number }) {
  return (
    <div className="flex items-center">
      {nomes.map((n, i) => (
        <Avatar key={n + i} nome={n} tamanho={30} className={cn("ring-2 ring-[var(--surface)]", i > 0 && "-ml-2")} />
      ))}
      {extra && extra > 0 ? (
        <span className="-ml-2 grid size-[30px] place-items-center rounded-full bg-foreground text-[11px] font-semibold text-background ring-2 ring-[var(--surface)]">+{extra}</span>
      ) : null}
    </div>
  );
}

/** Barra em segmentos (nichos, status). */
export function Segmentos({ partes }: { partes: { rotulo: string; valor: number; cor: string }[] }) {
  const total = partes.reduce((a, p) => a + p.valor, 0);
  return (
    <div>
      <div className="flex h-3 gap-1 overflow-hidden rounded-full">
        {total === 0 ? <span className="flex-1 rounded-full bg-foreground/[0.07]" /> : null}
        {partes.filter((p) => p.valor > 0).map((p) => (
          <span key={p.rotulo} className="rounded-full" style={{ flex: p.valor, background: p.cor }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {partes.map((p) => (
          <li key={p.rotulo} className="inline-flex items-center gap-1.5 text-xs text-muted">
            <span className="size-2 rounded-full" style={{ background: p.cor }} />
            {p.rotulo} <b className="font-semibold text-foreground">{p.valor}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Selo({ tom, children }: { tom: "verde" | "ambar" | "vermelho" | "cinza" | "marca"; children: ReactNode }) {
  const cls = {
    verde: "border-emerald-500/25 text-emerald-700",
    ambar: "border-amber-500/30 text-amber-700",
    vermelho: "border-red-500/25 text-red-600",
    cinza: "border-border text-muted",
    marca: "border-[color-mix(in_srgb,var(--accent)_35%,transparent)] text-[var(--accent)]",
  }[tom];
  const ponto = { verde: "bg-emerald-500", ambar: "bg-amber-500", vermelho: "bg-red-500", cinza: "bg-foreground/30", marca: "bg-[var(--accent)]" }[tom];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-[var(--surface)] px-2.5 py-1 text-xs font-medium", cls)}>
      <span className={cn("size-1.5 rounded-full", ponto)} />
      {children}
    </span>
  );
}

/** Tela vazia que ensina: o que aparece aqui, os passos e o botão pra começar. */
export function Vazio({ icone, titulo, texto, passos, acao, className }: {
  icone: ReactNode;
  titulo: string;
  texto: string;
  passos?: string[];
  acao?: { href: string; rotulo: string };
  className?: string;
}) {
  return (
    <div className={cn("admin-bloco grid gap-6 rounded-[28px] p-6 sm:p-8 lg:grid-cols-[1.1fr_1fr] lg:items-center", className)}>
      <div>
        <span className="grid size-12 place-items-center rounded-2xl bg-[var(--accent)] text-white shadow-sm">{icone}</span>
        <h2 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground">{titulo}</h2>
        <p className="mt-2 max-w-md text-[15px] text-muted">{texto}</p>
        {acao ? (
          <Link href={acao.href} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-semibold text-background hover:opacity-90">
            {acao.rotulo} <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {passos?.length ? (
        <ol className="space-y-2.5">
          {passos.map((p, i) => (
            <li key={p} className="admin-cartao flex items-center gap-3 rounded-[18px] p-3.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/[0.06] text-sm font-bold text-foreground">{i + 1}</span>
              <span className="text-sm text-foreground">{p}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
