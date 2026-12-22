"use client";

import {
  confirmarPrecos,
  marcarLinkCompartilhado,
  salvarComissoes,
  salvarHorarioSimples,
} from "@/actions/tenant/negocio-pronto";
import { FolhaCurta } from "@/components/tenant/agendamento-acoes";
import { AgendamentoGaveta } from "@/components/tenant/agendamento-gaveta";
import { ContasFixasFolha } from "@/components/tenant/contas-fixas-editor";
import type { DiaSemana } from "@/generated/prisma/client";
import { cn } from "@/lib/cn";
import type { NegocioPronto, NegocioProntoItemId } from "@/lib/negocio-pronto";
import { Check, ChevronRight } from "lucide-react";
import { resolveTenantHrefFromBrowser } from "@/lib/tenant-href";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";

const DIAS: Array<{ id: DiaSemana; rotulo: string }> = [
  { id: "SEG", rotulo: "Seg" },
  { id: "TER", rotulo: "Ter" },
  { id: "QUA", rotulo: "Qua" },
  { id: "QUI", rotulo: "Qui" },
  { id: "SEX", rotulo: "Sex" },
  { id: "SAB", rotulo: "Sáb" },
  { id: "DOM", rotulo: "Dom" },
];

const campo =
  "w-full rounded-xl border border-concreto/12 bg-surface px-3 py-2 text-base text-foreground outline-none focus:border-accent/50";

/**
 * "Seu negócio está X% pronto" no topo do Dashboard (some com 100%; em
 * Configurações aparece sempre). Cada item abre o ajuste numa folha por cima,
 * já preenchida pelo nicho: o dono só confirma ou corrige.
 */
export function NegocioProntoCard({
  tenantSlug,
  dados,
  siteUrl,
  sempre = false,
}: {
  tenantSlug: string;
  dados: NegocioPronto;
  siteUrl: string;
  /** Configurações: mostra mesmo com 100%. */
  sempre?: boolean;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState<NegocioProntoItemId | null>(null);
  const [pendente, start] = useTransition();

  if (dados.percentual >= 100 && !sempre) return null;

  const h = dados.horario;
  function confirmarHorarioPadrao() {
    start(async () => {
      const r = await salvarHorarioSimples(tenantSlug, { dias: h.dias, inicio: h.inicio, fim: h.fim });
      if (r.success) toast.success(r.message);
      else toast.error(r.message);
      router.refresh();
    });
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(siteUrl);
      toast.success("Link copiado. Cole na bio do Instagram e no status do WhatsApp.");
    } catch {
      toast.error("Não deu pra copiar. Segure o link e copie.");
      return;
    }
    await marcarLinkCompartilhado(tenantSlug);
    router.refresh();
  }

  const acaoDo = (id: NegocioProntoItemId): ReactNode => {
    if (id === "horario") {
      return (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pendente} onClick={confirmarHorarioPadrao} className="plataforma-btn-coral h-9 px-4 text-sm">
            Sim, é isso
          </button>
          <button type="button" onClick={() => setAberto("horario")} className="h-9 rounded-full border border-border px-4 text-sm font-semibold">
            Ajustar
          </button>
        </div>
      );
    }
    if (id === "link") {
      return (
        <button type="button" onClick={copiarLink} className="h-9 rounded-full border border-border px-4 text-sm font-semibold">
          Copiar link
        </button>
      );
    }
    const rotulos: Record<string, string> = {
      servicos: "Confirmar preços",
      contas: "Cadastrar contas",
      meta: "Criar meta",
      comissao: "Definir comissões",
      agendamento: "Marcar agora",
    };
    return (
      <button
        type="button"
        onClick={() => (id === "meta" ? router.push(resolveTenantHrefFromBrowser("/metas/nova")) : setAberto(id))}
        className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-4 text-sm font-semibold"
      >
        {rotulos[id]}
        <ChevronRight className="size-4" aria-hidden />
      </button>
    );
  };

  // No Início a meta tem cartão próprio e o que já foi feito não ocupa espaço.
  const itens = sempre ? dados.itens : dados.itens.filter((i) => i.id !== "meta");
  const linhas = itens
    .filter((i) => sempre || !i.feito)
    .map((i) => ({ ...i, acao: acaoDo(i.id) }));
  const feitos = itens.filter((i) => i.feito).length;
  if (linhas.length === 0) return null;

  return (
    <section
      aria-label="Seu negócio está pronto?"
      data-negocio-pronto
      className={sempre ? "cartao p-5 sm:p-7" : "cartao-folha p-5 sm:p-6"}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight text-foreground">
          {feitos === itens.length ? "Tudo configurado" : "Falta pouco pra ficar redondo"}
        </h2>
        <span className="shrink-0 text-sm tabular-nums text-aco">
          {feitos} de {itens.length}
        </span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden>
        {itens.map((i, n) => (
          <span key={i.id} className={cn("h-1.5 flex-1 rounded-full", n < feitos ? "bg-foreground" : "bg-foreground/10")} />
        ))}
      </div>
      {sempre ? (
        <>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {linhas
              .filter((l) => !l.feito)
              .map((l) => (
                <li key={l.id} data-item={l.id} className="flex flex-col items-start rounded-[22px] bg-[var(--trilho)] p-5">
                  <p className="text-[17px] font-medium tracking-[-0.015em]">{l.titulo}</p>
                  <p className="mb-4 mt-1 text-sm text-aco">{l.descricao}</p>
                  <div className="mt-auto [&_button]:bg-surface">{l.acao}</div>
                </li>
              ))}
          </ul>
          {feitos > 0 && feitos < itens.length ? (
            <p className="mt-4 text-sm text-aco">
              Pronto: {itens.filter((i) => i.feito).map((i, n) => (n === 0 ? i.titulo : i.titulo.toLowerCase())).join(", ")}.
            </p>
          ) : null}
        </>
      ) : (
      <ul className="mt-3 divide-y divide-border">
        {linhas.map((l) => (
          <li key={l.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between" data-item={l.id}>
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
                  l.feito ? "border-accent bg-accent text-white" : "border-concreto/25",
                )}
              >
                {l.feito ? <Check className="size-3.5" strokeWidth={3} /> : null}
              </span>
              <div className="min-w-0">
                <p className={cn("font-semibold", l.feito ? "text-aco line-through" : "text-foreground")}>{l.titulo}</p>
                {!l.feito ? <p className="text-sm text-aco">{l.descricao}</p> : null}
              </div>
            </div>
            {!l.feito ? <div className="shrink-0 pl-8 sm:pl-0">{l.acao}</div> : null}
          </li>
        ))}
      </ul>
      )}

      {aberto === "horario" ? (
        <HorarioFolha tenantSlug={tenantSlug} dados={dados} onClose={() => setAberto(null)} />
      ) : null}
      {aberto === "servicos" ? (
        <PrecosFolha tenantSlug={tenantSlug} dados={dados} onClose={() => setAberto(null)} />
      ) : null}
      {aberto === "comissao" ? (
        <ComissoesFolha tenantSlug={tenantSlug} dados={dados} onClose={() => setAberto(null)} />
      ) : null}
      {aberto === "contas" ? <ContasFixasFolha tenantSlug={tenantSlug} onClose={() => setAberto(null)} /> : null}
      {aberto === "agendamento" ? (
        <AgendamentoGaveta tenantSlug={tenantSlug} modo="novo" onClose={() => setAberto(null)} />
      ) : null}
    </section>
  );
}

function HorarioFolha({ tenantSlug, dados, onClose }: { tenantSlug: string; dados: NegocioPronto; onClose: () => void }) {
  const router = useRouter();
  const base = dados.horario.atual ?? dados.horario;
  const [dias, setDias] = useState<DiaSemana[]>(base.dias);
  const [inicio, setInicio] = useState(base.inicio);
  const [fim, setFim] = useState(base.fim);
  const [pendente, start] = useTransition();
  return (
    <FolhaCurta
      titulo="Quando você atende"
      descricao="Já veio com o padrão do seu tipo de negócio. Ajuste o que for diferente."
      onClose={onClose}
      rotulo="horario"
      rodape={
        <button
          type="button"
          disabled={pendente || dias.length === 0}
          onClick={() =>
            start(async () => {
              const r = await salvarHorarioSimples(tenantSlug, { dias, inicio, fim });
              if (!r.success) return void toast.error(r.message);
              toast.success(r.message);
              router.refresh();
              onClose();
            })
          }
          className="plataforma-btn-coral h-12 w-full text-base"
        >
          {pendente ? "Salvando…" : "Salvar horário"}
        </button>
      }
    >
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias">
        {DIAS.map((d) => (
          <button
            key={d.id}
            type="button"
            aria-pressed={dias.includes(d.id)}
            onClick={() => setDias((a) => (a.includes(d.id) ? a.filter((x) => x !== d.id) : [...a, d.id]))}
            className={cn(
              "rounded-xl border py-2 text-sm font-semibold",
              dias.includes(d.id) ? "border-accent bg-accent/15" : "border-concreto/12",
            )}
          >
            {d.rotulo}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm text-aco">
          Abre às
          <input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} className={cn(campo, "mt-1")} />
        </label>
        <label className="text-sm text-aco">
          Fecha às
          <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} className={cn(campo, "mt-1")} />
        </label>
      </div>
    </FolhaCurta>
  );
}

function PrecosFolha({ tenantSlug, dados, onClose }: { tenantSlug: string; dados: NegocioPronto; onClose: () => void }) {
  const router = useRouter();
  const [linhas, setLinhas] = useState(
    dados.servicos.map((s) => ({ id: s.id, nome: s.nome, preco: s.preco ? String(s.preco) : "", duracao: String(s.duracaoMinutos || 30) })),
  );
  const [pendente, start] = useTransition();
  return (
    <FolhaCurta
      titulo="Confirmar preços"
      descricao="Os serviços que vieram do cadastro. Serviço com preço aparece no site e na agenda."
      onClose={onClose}
      rotulo="precos"
      rodape={
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            start(async () => {
              const r = await confirmarPrecos(
                tenantSlug,
                linhas.map((l) => ({ id: l.id, preco: Number(l.preco.replace(",", ".")) || 0, duracaoMinutos: Number(l.duracao) || 30 })),
              );
              if (!r.success) return void toast.error(r.message);
              toast.success(r.message);
              router.refresh();
              onClose();
            })
          }
          className="plataforma-btn-coral h-12 w-full text-base"
        >
          {pendente ? "Salvando…" : "Está certo, confirmar"}
        </button>
      }
    >
      {linhas.length === 0 ? <p className="text-sm text-aco">Nenhum serviço ainda. Cadastre em Serviços.</p> : null}
      {linhas.map((l, i) => (
        <div key={l.id} className="grid grid-cols-[1fr_6rem_5rem] items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">{l.nome}</span>
          <input
            inputMode="decimal"
            aria-label={`Preço de ${l.nome}`}
            placeholder="R$"
            value={l.preco}
            onChange={(e) => setLinhas((a) => a.map((x, j) => (j === i ? { ...x, preco: e.target.value } : x)))}
            className={campo}
          />
          <input
            inputMode="numeric"
            aria-label={`Duração de ${l.nome} em minutos`}
            value={l.duracao}
            onChange={(e) => setLinhas((a) => a.map((x, j) => (j === i ? { ...x, duracao: e.target.value } : x)))}
            className={campo}
          />
        </div>
      ))}
      <p className="text-xs text-aco">Preço em R$ · duração em minutos.</p>
    </FolhaCurta>
  );
}

export function ComissoesFolha({
  tenantSlug,
  dados,
  onClose,
}: {
  tenantSlug: string;
  dados: Pick<NegocioPronto, "profissionais" | "comissaoPadrao">;
  onClose: () => void;
}) {
  const router = useRouter();
  const [linhas, setLinhas] = useState(
    dados.profissionais.map((p) => ({ id: p.id, nome: p.nome, pct: String(p.percentual ?? dados.comissaoPadrao) })),
  );
  const [pendente, start] = useTransition();
  return (
    <FolhaCurta
      titulo="Comissão da equipe"
      descricao={`Sugestão do seu tipo de negócio: ${dados.comissaoPadrao}% por atendimento.`}
      onClose={onClose}
      rotulo="comissao"
      rodape={
        <button
          type="button"
          disabled={pendente}
          onClick={() =>
            start(async () => {
              const r = await salvarComissoes(tenantSlug, linhas.map((l) => ({ id: l.id, percentual: Number(l.pct) || 0 })));
              if (!r.success) return void toast.error(r.message);
              toast.success(r.message);
              router.refresh();
              onClose();
            })
          }
          className="plataforma-btn-coral h-12 w-full text-base"
        >
          {pendente ? "Salvando…" : "Está certo, salvar"}
        </button>
      }
    >
      {linhas.map((l, i) => (
        <label key={l.id} className="flex items-center justify-between gap-3 text-sm font-medium text-foreground">
          {l.nome}
          <span className="flex items-center gap-1">
            <input
              inputMode="numeric"
              aria-label={`Comissão de ${l.nome}`}
              value={l.pct}
              onChange={(e) => setLinhas((a) => a.map((x, j) => (j === i ? { ...x, pct: e.target.value } : x)))}
              className={cn(campo, "w-20 text-right")}
            />
            %
          </span>
        </label>
      ))}
    </FolhaCurta>
  );
}
