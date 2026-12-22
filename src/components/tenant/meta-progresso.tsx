"use client";

import { marcarMarcoVisto, registrarSeparacao } from "@/actions/tenant/metas";
import { reaisInteiros } from "@/components/tenant/metas-caixinha";
import { formatarMoeda } from "@/lib/format";
import type { MetaCaixinhaResumo } from "@/lib/metas-caixinha";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

function lerValor(texto: string): number {
  const n = Number(texto.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** A meta em destaque: quanto já tem, quanto falta e o que isso quer dizer. */
export function MetaProgresso({
  tenantSlug,
  meta,
  acoes,
}: {
  tenantSlug: string;
  meta: MetaCaixinhaResumo;
  /** Menu no canto do cartão. */
  acoes?: ReactNode;
}) {
  const [marcoFechado, setMarcoFechado] = useState(false);
  const clientes = meta.medida === "clientes";
  const fmt = (v: number) => (clientes ? `${Math.round(v)}` : reaisInteiros(v));

  function fecharMarco() {
    if (!meta.marcoPendente) return;
    setMarcoFechado(true);
    void marcarMarcoVisto(tenantSlug, meta.id, meta.marcoPendente);
  }

  const marco = meta.marcoPendente && !marcoFechado ? meta.marcoPendente : null;

  return (
    <section aria-label={`Meta: ${meta.nome}`} data-meta-progresso data-tom="noite" className="cartao relative p-7 text-center sm:p-10">
      {acoes ? <span className="absolute right-5 top-5">{acoes}</span> : null}
      {marco ? (
        <button type="button" role="status" onClick={fecharMarco} className="btn-pop mb-6">
          Você chegou a {marco}%!
        </button>
      ) : null}

      <p className="cartao-apoio px-10 text-[17px]">{meta.nome}</p>
      <p className="mt-3 text-[clamp(3.25rem,2.25rem+4vw,5.5rem)] leading-none tracking-[-0.065em] tabular-nums">{fmt(Math.min(meta.acumulado, meta.valorTotal))}</p>
      <p className="cartao-apoio mt-3 text-[15px] tabular-nums">
        de {fmt(meta.valorTotal)}
        {clientes ? " clientes" : ""}
        {meta.tipo === "FATURAMENTO" ? " neste mês" : ""}
      </p>

      <div className="mx-auto mt-8 flex max-w-2xl items-center gap-4">
        <div className="h-5 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div className="h-full rounded-full bg-[var(--pop)]" style={{ width: `${Math.max(3, meta.percentual)}%` }} />
        </div>
        <span className="text-[19px] tabular-nums tracking-[-0.03em]">{Math.floor(meta.percentual)}%</span>
      </div>
      {meta.traducao ? <p className="cartao-apoio mx-auto mt-5 max-w-xl text-pretty text-[15px]">{meta.traducao.charAt(0).toUpperCase() + meta.traducao.slice(1)}.</p> : null}
    </section>
  );
}

/** Quanto separar esta semana. O painel não guarda dinheiro: só anota. */
export function MetaSemana({ tenantSlug, meta }: { tenantSlug: string; meta: MetaCaixinhaResumo }) {
  const router = useRouter();
  const [pendente, start] = useTransition();
  const [separar, setSeparar] = useState(() => (meta.semana && meta.semana.sugerido > 0 ? String(meta.semana.sugerido).replace(".", ",") : ""));

  function registrar() {
    const valor = lerValor(separar);
    start(async () => {
      const r = await registrarSeparacao(tenantSlug, meta.id, valor);
      if (!r.success) return void toast.error(r.message);
      toast.success(`Anotado: ${formatarMoeda(valor)} separados pra ${meta.nome}.`);
      router.refresh();
    });
  }

  if (!meta.semana) {
    return meta.tipo === "CAIXINHA" && meta.regras.length === 0 ? (
      <p className="text-center text-[15px] text-aco">Edite a meta e diga de onde sai o dinheiro pra saber quanto separar por semana.</p>
    ) : null;
  }

  return (
    <section className="cartao p-6 text-center sm:p-8" data-separar>
      <h2 className="text-xl font-medium tracking-[-0.03em]">Esta semana</h2>
      {meta.semana.sugerido > 0 ? (
        <>
          <p className="mt-4 text-[15px] text-aco">Separe</p>
          <p className="mt-1 text-[46px] leading-none tracking-[-0.06em] tabular-nums">{formatarMoeda(meta.semana.sugerido)}</p>
          <p className="mt-3 text-[15px] text-aco">{meta.semana.partes.map((p) => `${p.rotulo}: ${formatarMoeda(p.valor)}`).join(", ")}</p>
          <div className="mt-6 flex justify-center gap-2">
            <label className="btn-suave flex w-40 items-center gap-2">
              <span className="text-aco">R$</span>
              <input inputMode="decimal" aria-label="Quanto você separou" value={separar} onChange={(e) => setSeparar(e.target.value)} className="busca-lisa w-full min-w-0 bg-transparent text-right tabular-nums outline-none" />
            </label>
            <button type="button" disabled={pendente || lerValor(separar) <= 0} onClick={registrar} className="btn-tinta">
              Separei
            </button>
          </div>
        </>
      ) : (
        <p className="mt-4 text-[17px]">{meta.semana.separado > 0 ? `Você já separou ${formatarMoeda(meta.semana.separado)}.` : "Nada pra separar ainda. Entra conforme o dinheiro entra."}</p>
      )}
    </section>
  );
}
