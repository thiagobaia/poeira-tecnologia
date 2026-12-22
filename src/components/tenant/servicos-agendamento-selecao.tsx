"use client";

import { cn } from "@/lib/cn";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import {
  escolherPacotesParaServicos,
  type PacoteSessoesView,
} from "@/lib/pacotes-sessoes";
import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export type PlanoAtivoCliente = {
  temPlano: boolean;
  planoId?: string;
  planoNome?: string;
  servicosCobertosIds?: string[];
  usosRestantes?: number | null;
  diasRestantes?: number;
  status?: "ATIVA" | "VENCIDA" | "LIMITE_ATINGIDO";
};

export type ServicoOpcao = {
  id: string;
  nome: string;
  duracaoMinutos: number;
  preco: string;
};

export function usePlanoAtivoCliente(
  tenantSlug: string,
  clienteId: string | null,
) {
  const [plano, setPlano] = useState<PlanoAtivoCliente | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!clienteId) {
      setPlano(null);
      return;
    }

    let cancelled = false;
    setLoading(true);

    fetch(
      `/api/tenant/clientes/${clienteId}/plano-ativo?tenant=${encodeURIComponent(tenantSlug)}`,
    )
      .then((res) => res.json())
      .then((data: PlanoAtivoCliente) => {
        if (!cancelled) setPlano(data);
      })
      .catch(() => {
        if (!cancelled) setPlano(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tenantSlug, clienteId]);

  return { plano, loadingPlano: loading };
}

function servicoCobertoPeloPlano(
  servicoId: string,
  plano: PlanoAtivoCliente | null,
): boolean {
  if (!plano?.temPlano || plano.status !== "ATIVA") return false;
  return plano.servicosCobertosIds?.includes(servicoId) ?? false;
}

export function PlanoAtivoBanner({
  plano,
  loading,
}: {
  plano: PlanoAtivoCliente | null;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <p className="text-xs text-muted">Verificando plano do cliente...</p>
    );
  }

  if (!plano?.temPlano || !plano.planoNome) {
    return null;
  }

  if (plano.status !== "ATIVA") {
    const motivo =
      plano.status === "LIMITE_ATINGIDO" ? "esgotado" : "vencido";
    return (
      <div className="rounded-xl border border-[#D4A04E]/30 bg-[#D4A04E]/10 px-4 py-3 text-sm text-concreto">
        O plano &apos;{plano.planoNome}&apos; do cliente está {motivo}. Este
        atendimento será cobrado normalmente.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm text-concreto">
      Cliente possui plano &apos;{plano.planoNome}&apos; ativo
      {plano.usosRestantes != null ? (
        <span className="text-aco">
          {" "}
          · {plano.usosRestantes}{" "}
          {plano.usosRestantes === 1 ? "uso restante" : "usos restantes"}
        </span>
      ) : null}
    </div>
  );
}

export function calcularResumoServicos(
  servicos: ServicoOpcao[],
  selecionados: string[],
  plano: PlanoAtivoCliente | null,
  pacotes?: PacoteSessoesView[] | null,
  usarPacote = false,
  petId?: string | null,
) {
  const itens = servicos.filter((s) => selecionados.includes(s.id));
  const planoAtivo = plano?.temPlano && plano.status === "ATIVA";
  let usosRestantes =
    plano?.usosRestantes == null
      ? Number.POSITIVE_INFINITY
      : plano.usosRestantes;

  const cobertosPacoteIds = new Set<string>();
  if (usarPacote && pacotes && pacotes.length > 0) {
    const matches = escolherPacotesParaServicos(
      pacotes.map((p) => ({
        id: p.id,
        servicoId: p.servicoId,
        petId: p.petId,
        totalSessoes: p.totalSessoes,
        sessoesUsadas: p.sessoesUsadas,
        validade: p.validade ? new Date(p.validade) : null,
        permiteUsarExpirado: p.permiteUsarExpirado,
        status: p.status,
        criadoEm: new Date(p.criadoEm),
      })),
      selecionados,
      petId ?? null,
    );
    for (const servicoId of matches.keys()) cobertosPacoteIds.add(servicoId);
  }

  const cobertos: string[] = [];
  const cobertosPacote: string[] = [];
  const aCobrar: Array<{ nome: string; valor: number }> = [];
  let duracaoTotal = 0;
  let valorCobertoPlano = 0;
  let valorCobertoPacote = 0;

  for (const item of itens) {
    duracaoTotal += item.duracaoMinutos;
    const preco = Number(item.preco);
    if (cobertosPacoteIds.has(item.id)) {
      cobertosPacote.push(item.nome);
      valorCobertoPacote += preco;
      continue;
    }
    const noPlano =
      planoAtivo && plano.servicosCobertosIds?.includes(item.id);

    if (noPlano && usosRestantes > 0) {
      cobertos.push(item.nome);
      valorCobertoPlano += preco;
      if (Number.isFinite(usosRestantes)) usosRestantes--;
    } else {
      aCobrar.push({ nome: item.nome, valor: preco });
    }
  }

  const valorTotal = aCobrar.reduce((acc, s) => acc + s.valor, 0);

  return {
    duracaoTotal,
    cobertos,
    cobertosPacote,
    aCobrar,
    valorTotal,
    valorCobertoPlano,
    valorCobertoPacote,
    quantidade: itens.length,
  };
}

export function excedeDuracaoMaxima(
  duracaoTotal: number,
  duracaoMaximaMinutos: number,
): boolean {
  return duracaoMaximaMinutos > 0 && duracaoTotal > duracaoMaximaMinutos;
}

export function ServicosMultiSelecao({
  servicos,
  selecionados,
  onChange,
  plano,
}: {
  servicos: ServicoOpcao[];
  selecionados: string[];
  onChange: (ids: string[]) => void;
  plano: PlanoAtivoCliente | null;
}) {
  const [busca, setBusca] = useState("");
  const [dropdownAberto, setDropdownAberto] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const servicosSelecionados = servicos.filter((s) =>
    selecionados.includes(s.id),
  );

  const servicosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return servicos.filter((item) => {
      if (selecionados.includes(item.id)) return false;
      if (!termo) return true;
      return item.nome.toLowerCase().includes(termo);
    });
  }, [servicos, selecionados, busca]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownAberto(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function adicionar(id: string) {
    if (selecionados.includes(id)) return;
    onChange([...selecionados, id]);
    setBusca("");
    setDropdownAberto(false);
  }

  function remover(id: string) {
    onChange(selecionados.filter((s) => s !== id));
  }

  const planoAtivo = plano?.temPlano && plano.status === "ATIVA";

  return (
    <div ref={containerRef} className="space-y-2">
      {servicosSelecionados.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {servicosSelecionados.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-concreto/15 bg-concreto/[0.04] px-2.5 py-1 text-sm text-concreto"
            >
              {item.nome}
              <button
                type="button"
                onClick={() => remover(item.id)}
                className="rounded p-0.5 text-aco transition-colors hover:bg-concreto/10 hover:text-concreto"
                aria-label={`Remover ${item.nome}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="relative">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-aco" />
          <input
            type="text"
            value={busca}
            onChange={(event) => {
              setBusca(event.target.value);
              setDropdownAberto(true);
            }}
            onFocus={() => setDropdownAberto(true)}
            placeholder="Buscar serviço..."
            className="w-full rounded-xl border border-concreto/12 bg-surface py-2.5 pl-9 pr-3 text-sm text-concreto outline-none focus:border-accent/40 focus:ring-2 focus:ring-accent/10"
          />
        </div>

        {dropdownAberto && servicosFiltrados.length > 0 ? (
          <div className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-concreto/10 bg-surface shadow-lg">
            {servicosFiltrados.map((item) => {
              const coberto = servicoCobertoPeloPlano(item.id, plano);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => adicionar(item.id)}
                  className="flex w-full items-start justify-between gap-3 border-b border-concreto/5 px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-concreto/[0.04]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-concreto">
                      {item.nome}
                    </p>
                    <p className="mt-0.5 text-xs text-aco">
                      {formatarDuracao(item.duracaoMinutos)}
                      {" · "}
                      {planoAtivo && coberto ? (
                        <>
                          <span className="line-through">
                            {formatarMoeda(item.preco)}
                          </span>
                          <span className="ml-1 font-medium text-concreto">
                            {formatarMoeda(0)}
                          </span>
                        </>
                      ) : (
                        formatarMoeda(item.preco)
                      )}
                    </p>
                  </div>
                  {planoAtivo && coberto ? (
                    <span className="shrink-0 rounded-md bg-[color-mix(in_srgb,var(--accent)_15%,transparent)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                      ✓ Plano cobre
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {dropdownAberto && busca.trim() && servicosFiltrados.length === 0 ? (
          <p className="absolute z-20 mt-1 w-full rounded-xl border border-concreto/10 bg-surface px-3 py-2 text-xs text-aco shadow-lg">
            Nenhum serviço encontrado.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function ResumoFinanceiroServicos({
  servicos,
  selecionados,
  plano,
  pacotes,
  usarPacote = false,
  petId,
  duracaoMaximaMinutos = 0,
  bloquearSeExceder = false,
}: {
  servicos: ServicoOpcao[];
  selecionados: string[];
  plano: PlanoAtivoCliente | null;
  pacotes?: PacoteSessoesView[] | null;
  usarPacote?: boolean;
  petId?: string | null;
  duracaoMaximaMinutos?: number;
  bloquearSeExceder?: boolean;
}) {
  const resumo = useMemo(
    () =>
      calcularResumoServicos(
        servicos,
        selecionados,
        plano,
        pacotes,
        usarPacote,
        petId,
      ),
    [servicos, selecionados, plano, pacotes, usarPacote, petId],
  );

  if (selecionados.length === 0) return null;

  const excede = excedeDuracaoMaxima(
    resumo.duracaoTotal,
    duracaoMaximaMinutos,
  );

  const labelServicos =
    resumo.quantidade === 1 ? "1 serviço" : `${resumo.quantidade} serviços`;

  let linhaResumo = `${labelServicos} · ${formatarDuracao(resumo.duracaoTotal)} no total · ${formatarMoeda(resumo.valorTotal)}`;

  if (resumo.valorCobertoPacote > 0) {
    linhaResumo += ` (${formatarMoeda(resumo.valorCobertoPacote)} coberto pelo pacote)`;
  }
  if (resumo.valorCobertoPlano > 0) {
    linhaResumo += ` (${formatarMoeda(resumo.valorCobertoPlano)} coberto pelo plano)`;
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-concreto">{linhaResumo}</p>
      {excede ? (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-xs",
            bloquearSeExceder
              ? "bg-[#D4A04E]/15 text-[#B8860B]"
              : "bg-[#D4A04E]/15 text-[#B8860B]",
          )}
        >
          {bloquearSeExceder
            ? `Atenção: total de ${formatarDuracao(resumo.duracaoTotal)} excede o limite de ${formatarDuracao(duracaoMaximaMinutos)} configurado.`
            : `Este atendimento excede o limite configurado de ${formatarDuracao(duracaoMaximaMinutos)}.`}
        </p>
      ) : null}
    </div>
  );
}

export function calcularDuracaoSelecionados(
  servicos: ServicoOpcao[],
  selecionados: string[],
): number {
  return servicos
    .filter((s) => selecionados.includes(s.id))
    .reduce((acc, s) => acc + s.duracaoMinutos, 0);
}
