"use client";

import type {
  PlanoItem,
  ServicoDisponivelItem,
} from "@/components/tenant/planos/types";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { formatarMoeda } from "@/lib/format";
import { planosApiUrl } from "@/lib/planos-api";
import { cn } from "@/lib/cn";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { buscarClientes } from "@/actions/tenant/agenda";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const DURACAO_ATALHOS = [7, 15, 30, 90, 180, 365];

type PlanoFormProps = {
  tenantSlug: string;
  plano?: PlanoItem | null;
  servicos: ServicoDisponivelItem[];
  cancelHref: string;
};

export function PlanoForm({
  tenantSlug,
  plano,
  servicos,
  cancelHref,
}: PlanoFormProps) {
  const isEdit = Boolean(plano);
  const router = useRouter();
  const [salvando, setSalvando] = useState(false);
  const [criado, setCriado] = useState<{ id: string; nome: string } | null>(null);
  const [nome, setNome] = useState(plano?.nome ?? "");
  const [descricao, setDescricao] = useState(plano?.descricao ?? "");
  const [preco, setPreco] = useState(plano ? String(plano.preco) : "");
  const [duracaoDias, setDuracaoDias] = useState(
    plano ? String(plano.duracaoDias) : "30",
  );
  const [ilimitado, setIlimitado] = useState(
    plano ? plano.limiteUsos == null : true,
  );
  const [limiteUsos, setLimiteUsos] = useState(
    plano?.limiteUsos != null ? String(plano.limiteUsos) : "10",
  );
  const [servicoIds, setServicoIds] = useState<string[]>(
    plano?.servicos.map((s) => s.id) ?? [],
  );

  const selecionados = useMemo(
    () => servicos.filter((s) => servicoIds.includes(s.id)),
    [servicos, servicoIds],
  );

  function toggleServico(id: string) {
    setServicoIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error("Nome é obrigatório.");
      return;
    }
    if (servicoIds.length === 0) {
      toast.error("Selecione ao menos um serviço.");
      return;
    }

    setSalvando(true);
    try {
      const body = {
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        preco: Number(preco),
        duracaoDias: Number(duracaoDias),
        ilimitado,
        limiteUsos: ilimitado ? null : Number(limiteUsos),
        servicoIds,
      };

      const url = isEdit
        ? planosApiUrl(tenantSlug, `/${plano!.id}`)
        : planosApiUrl(tenantSlug);

      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao salvar.");
      toast.success(isEdit ? "Salvo." : "Criado.");
      if (!isEdit && data.plano?.id) {
        // Logo depois de criar: "Vincular um cliente agora?" sem sair da tela.
        setCriado({ id: data.plano.id, nome: data.plano.nome ?? nome.trim() });
        return;
      }
      router.push(cancelHref);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  if (criado) {
    return (
      <VincularDepoisDeCriar
        tenantSlug={tenantSlug}
        plano={criado}
        onFim={() => {
          router.push(cancelHref);
          router.refresh();
        }}
      />
    );
  }

  const usos = ilimitado ? "sem limite" : `${limiteUsos || 0} ${Number(limiteUsos) === 1 ? "uso" : "usos"}`;

  return (
    <form onSubmit={handleSubmit} className="config-corpo grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="grid min-w-0 gap-4">
        <section className="cartao p-6 text-center sm:p-9">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required
            placeholder="Nome do plano"
            aria-label="Nome do plano"
            autoComplete="off"
            className="busca-lisa nome-grande w-full min-w-0 bg-transparent text-center leading-tight tracking-[-0.045em] outline-none placeholder:text-aco/50"
          />
          <label className="mt-8 flex items-baseline justify-center gap-2">
            <span className="text-[28px] text-aco">R$</span>
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
              required
              placeholder="0"
              aria-label="Preço"
              style={{ width: `${Math.max(1, preco.length) + 0.4}ch` }}
              className="busca-lisa numero-grande sem-setas min-w-0 bg-transparent text-left leading-none tracking-[-0.05em] tabular-nums outline-none placeholder:text-aco/50"
            />
          </label>
          <div role="group" aria-label="De quanto em quanto tempo" className="mt-6 flex flex-wrap justify-center gap-2">
            {DURACAO_ATALHOS.map((d) => (
              <button key={d} type="button" aria-pressed={duracaoDias === String(d)} onClick={() => setDuracaoDias(String(d))} className="escolha">
                {d} dias
              </button>
            ))}
            <label className="btn-suave flex items-center gap-2">
              <input type="number" min="1" required value={duracaoDias} onChange={(e) => setDuracaoDias(e.target.value)} aria-label="Outra duração em dias" className="busca-lisa sem-setas w-10 bg-transparent text-center tabular-nums outline-none" />
              <span className="text-aco">dias</span>
            </label>
          </div>
        </section>

        <section className="cartao p-5 sm:p-7">
          <h2 className="text-xl font-medium tracking-[-0.03em]">O que está incluído</h2>
          {servicos.length === 0 ? (
            <p className="py-8 text-center text-[15px] text-aco">Cadastre um serviço primeiro.</p>
          ) : (
            <div role="group" aria-label="Serviços incluídos" className="mt-5 flex flex-wrap gap-2">
              {servicos.map((s) => (
                <button key={s.id} type="button" aria-pressed={servicoIds.includes(s.id)} onClick={() => toggleServico(s.id)} className="escolha">
                  {servicoIds.includes(s.id) ? <Check className="size-4" aria-hidden /> : null}
                  {s.nome}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="cartao p-5 sm:p-7">
          <h2 className="text-xl font-medium tracking-[-0.03em]">Quantas vezes pode usar</h2>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={ilimitado} onClick={() => setIlimitado(true)} className="escolha">
              Sem limite
            </button>
            {["2", "4", "8"].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={!ilimitado && limiteUsos === n}
                onClick={() => {
                  setIlimitado(false);
                  setLimiteUsos(n);
                }}
                className="escolha"
              >
                {n} vezes
              </button>
            ))}
            <label className="btn-suave flex items-center gap-2">
              <input
                type="number"
                min="1"
                value={ilimitado ? "" : limiteUsos}
                onChange={(e) => {
                  setIlimitado(false);
                  setLimiteUsos(e.target.value);
                }}
                placeholder="10"
                aria-label="Outro número de vezes"
                className="busca-lisa sem-setas w-10 bg-transparent text-center tabular-nums outline-none"
              />
              <span className="text-aco">vezes</span>
            </label>
          </div>
          <textarea className={cn(PANEL_INPUT_CLASS, "mt-5")} rows={3} value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Descrição, se quiser" aria-label="Descrição" />
        </section>
      </div>

      <aside data-tom="noite" className="cartao p-7 text-center lg:sticky lg:top-24">
        <p className="text-pretty text-xl font-medium tracking-[-0.03em]">{nome.trim() || "Nome do plano"}</p>
        <p className="mt-5 text-[46px] leading-none tracking-[-0.06em] tabular-nums">{formatarMoeda(Number(preco) || 0).replace(/,00$/, "")}</p>
        <p className="cartao-apoio mt-2.5 text-[15px]">
          a cada {duracaoDias || 0} dias, {usos}
        </p>
        {selecionados.length > 0 ? (
          <ul className="mt-7 grid justify-center gap-2.5 text-left text-[15px]">
            {selecionados.map((s) => (
              <li key={s.id} className="flex items-center gap-2.5">
                <Check className="size-4 shrink-0" strokeWidth={2} aria-hidden />
                {s.nome}
              </li>
            ))}
          </ul>
        ) : null}
        <button type="submit" disabled={salvando} className="btn-pop mt-8 w-full justify-center disabled:opacity-50">
          {salvando ? "Salvando…" : isEdit ? "Salvar" : "Criar"}
        </button>
        <button type="button" onClick={() => router.push(cancelHref)} className="cartao-apoio mt-2 min-h-11 px-4 text-[15px] hover:underline">
          Cancelar
        </button>
      </aside>
    </form>
  );
}

/** Depois de criar o plano: buscar um cliente e vincular ali mesmo. */
function VincularDepoisDeCriar({
  tenantSlug,
  plano,
  onFim,
}: {
  tenantSlug: string;
  plano: { id: string; nome: string };
  onFim: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [lista, setLista] = useState<Array<{ id: string; nome: string; telefone: string }>>([]);
  const [, startBusca] = useTransition();
  const [vinculando, setVinculando] = useState<string | null>(null);

  useEffect(() => {
    if (busca.trim().length < 2) {
      setLista([]);
      return;
    }
    const t = setTimeout(() => {
      startBusca(async () => setLista(await buscarClientes(tenantSlug, busca)));
    }, 250);
    return () => clearTimeout(t);
  }, [busca, tenantSlug]);

  async function vincular(cliente: { id: string; nome: string }) {
    setVinculando(cliente.id);
    try {
      const res = await fetch(
        `/api/tenant/planos/assinaturas?tenant=${encodeURIComponent(tenantSlug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planoId: plano.id, clienteId: cliente.id }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Não foi possível vincular.");
      toast.success(`${cliente.nome} entrou no ${plano.nome}.`);
      onFim();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível vincular.");
    } finally {
      setVinculando(null);
    }
  }

  return (
    <section className="cartao config-corpo mx-auto grid max-w-xl gap-5 p-7" aria-label="Vincular cliente">
      <div>
        <h2 className="text-[26px] leading-tight tracking-[-0.04em]">Colocar um cliente agora?</h2>
        <p className="mt-1 text-sm text-aco">
          {plano.nome} está criado. Busque quem vai entrar nele.
        </p>
      </div>
      <input
        autoFocus
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Nome ou telefone do cliente"
        aria-label="Buscar cliente"
        className={PANEL_INPUT_CLASS}
      />
      {lista.length > 0 ? (
        <ul className="-mx-2">
          {lista.map((c) => (
            <li key={c.id} >
              <button
                type="button"
                disabled={vinculando !== null}
                onClick={() => vincular(c)}
                className="linha-folha flex min-h-14 w-full items-center justify-between rounded-2xl px-3 text-left text-[15px]"
              >
                <span>
                  {c.nome} <span className="text-aco">{c.telefone}</span>
                </span>
                <span className="font-medium">
                  {vinculando === c.id ? "Vinculando…" : "Vincular"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button type="button" variant="secondary" onClick={onFim}>
        Agora não
      </Button>
    </section>
  );
}
