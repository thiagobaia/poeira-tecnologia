"use client";

import { alternarStatusPlano, excluirPlano } from "@/actions/admin/planos";
import { Dinheiro } from "@/components/admin-novo/kit";
import { cn } from "@/lib/cn";
import { formatarMaxUnidades, parsePlanoFeatures } from "@/lib/plan-features";
import { Check, EyeOff, Pencil, Power, Sparkles, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export type PlanoGrade = {
  id: string;
  nome: string;
  preco: number;
  descricao: string;
  maxUnidades: number;
  temDominioCustom: boolean;
  temCrmWhatsapp: boolean;
  destaque: boolean;
  features: string;
  ativo: boolean;
  oculto: boolean;
  assinantes: number;
  receita: number;
};

/** Planos como na página de preços, com quem assina e quanto rende cada um. */
export function PlanosGrade({ planos }: { planos: PlanoGrade[] }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [apagando, setApagando] = useState<string | null>(null);
  const totalAssinantes = planos.reduce((a, p) => a + p.assinantes, 0);

  function rodar(fn: () => Promise<{ success: boolean; message: string }>) {
    iniciar(async () => {
      const r = await fn();
      if (r.success) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.message);
    });
  }

  if (planos.length === 0) {
    return (
      <div className="admin-cartao grid place-items-center rounded-[28px] px-6 py-16 text-center">
        <Sparkles className="size-6 text-muted" aria-hidden />
        <p className="mt-3 font-semibold text-foreground">Nenhum plano ainda</p>
        <p className="mt-1 max-w-sm text-sm text-muted">Crie o primeiro: ele aparece na sua página de preços e no cadastro.</p>
        <Link href="/admin/planos/novo" className="mt-5 inline-flex h-10 items-center rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-white">Criar plano</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {planos.map((p) => {
        const destaque = p.destaque && p.ativo;
        const vistos = new Set<string>();
        const itens = [
          formatarMaxUnidades(p.maxUnidades),
          ...(p.temCrmWhatsapp ? ["WhatsApp com IA e CRM"] : []),
          ...(p.temDominioCustom ? ["Domínio próprio"] : []),
          ...parsePlanoFeatures(p.features),
        ].filter((t) => {
          const k = t.trim().toLowerCase();
          if (vistos.has(k)) return false;
          vistos.add(k);
          return true;
        });
        const parte = totalAssinantes ? (p.assinantes / totalAssinantes) * 100 : 0;
        return (
          <article
            key={p.id}
            className={cn(
              "relative flex flex-col rounded-[28px] p-6",
              destaque ? "admin-cartao-escuro" : "admin-cartao",
              !p.ativo && "opacity-70",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold tracking-tight">{p.nome}</h2>
                  {destaque ? <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-semibold text-white">Mais escolhido</span> : null}
                  {!p.ativo ? <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted">Desativado</span> : null}
                  {p.oculto ? <span className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-medium text-muted"><EyeOff className="size-3" aria-hidden /> Oculto</span> : null}
                </div>
                <p className={cn("mt-1 line-clamp-2 text-sm", destaque ? "text-white/65" : "text-muted")}>{p.descricao}</p>
              </div>
            </div>

            <p className="mt-6 font-display text-[42px] font-bold leading-none">
              <Dinheiro valor={p.preco} />
              <span className={cn("ml-1 text-sm font-medium", destaque ? "text-white/60" : "text-muted")}>/mês</span>
            </p>

            {/* Quem assina */}
            <div className={cn("mt-5 rounded-[18px] p-3.5", destaque ? "bg-white/[0.07]" : "bg-[var(--rebaixo,#f4f6f9)]")}>
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 font-medium"><Users className="size-4 opacity-60" aria-hidden /> {p.assinantes} assinante{p.assinantes === 1 ? "" : "s"}</span>
                <span className="font-semibold"><Dinheiro valor={p.receita} /> <span className={cn("text-xs font-normal", destaque ? "text-white/60" : "text-muted")}>/mês</span></span>
              </div>
              <div className={cn("mt-2.5 h-1.5 overflow-hidden rounded-full", destaque ? "bg-white/10" : "bg-foreground/[0.08]")}>
                <div className="admin-barra-ativa h-full rounded-full" style={{ width: `${parte}%` }} />
              </div>
            </div>

            <ul className="mt-5 flex-1 space-y-2.5">
              {itens.map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-sm">
                  <span className={cn("mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full", destaque ? "bg-white/15" : "bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[var(--accent)]")}>
                    <Check className="size-3" aria-hidden />
                  </span>
                  {t}
                </li>
              ))}
            </ul>

            {apagando === p.id ? (
              <div className="mt-6 flex items-center gap-2 rounded-full bg-red-500/10 p-1.5 pl-4 text-sm">
                <span className="flex-1">Excluir {p.nome}?</span>
                <button type="button" onClick={() => setApagando(null)} className="rounded-full px-3 py-1.5 text-sm">Não</button>
                <button type="button" disabled={pendente} onClick={() => rodar(() => excluirPlano(p.id))} className="rounded-full bg-red-600 px-3.5 py-1.5 text-sm font-semibold text-white">Excluir</button>
              </div>
            ) : (
              <div className="mt-6 flex items-center gap-2">
                <Link href={`/admin/planos/${p.id}`} className={cn("inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full text-sm font-semibold", destaque ? "bg-white text-[#0d1424]" : "bg-foreground text-background")}>
                  <Pencil className="size-4" aria-hidden /> Editar
                </Link>
                <button type="button" disabled={pendente} onClick={() => rodar(() => alternarStatusPlano(p.id))} title={p.ativo ? "Desativar" : "Ativar"} aria-label={p.ativo ? "Desativar plano" : "Ativar plano"}
                  className={cn("grid size-10 place-items-center rounded-full border", destaque ? "border-white/20 hover:bg-white/10" : "border-border hover:bg-foreground/[0.04]")}>
                  <Power className="size-4" aria-hidden />
                </button>
                <button type="button" onClick={() => setApagando(p.id)} title="Excluir" aria-label="Excluir plano"
                  className={cn("grid size-10 place-items-center rounded-full border text-red-500", destaque ? "border-white/20 hover:bg-white/10" : "border-border hover:bg-red-500/10")}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
