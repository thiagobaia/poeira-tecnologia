"use client";

import { AssinaturaCard } from "@/components/tenant/planos/assinatura-card";
import { AssinaturaForm } from "@/components/tenant/planos/assinatura-form";
import { PlanoCard } from "@/components/tenant/planos/plano-card";
import styles from "@/components/tenant/planos/planos.module.css";
import type {
  AssinaturaItem,
  GatilhoAssinaturaFiltro,
  PlanoItem,
  PlanoUsoItem,
  PlanosResumo,
  PlanosTab,
} from "@/components/tenant/planos/types";
import { formatarDataHora, formatarMoeda } from "@/lib/format";
import { planosApiUrl } from "@/lib/planos-api";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  Clock,
  CreditCard,
  History,
  Inbox,
  Plus,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { plural } from "@/lib/plural";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const POLL_INTERVAL_MS = 30_000;

const TABS: Array<{ id: PlanosTab; label: string; icon: typeof CreditCard }> = [
  { id: "planos", label: "Planos", icon: CreditCard },
  { id: "assinantes", label: "Assinantes", icon: Users },
  { id: "pendentes", label: "Pendentes", icon: Clock },
  { id: "historico", label: "Histórico", icon: History },
];

type PlanosPageProps = {
  tenantSlug: string;
  basePath: string;
};

function matchesGatilho(a: AssinaturaItem, filtro: GatilhoAssinaturaFiltro): boolean {
  if (!filtro) return true;
  if (filtro === "vencidas") return a.status === "VENCIDA";
  if (filtro === "vence_7d") {
    return a.status === "ATIVA" && a.diasRestantes != null && a.diasRestantes >= 0 && a.diasRestantes <= 7;
  }
  if (filtro === "limite_80") {
    return (
      a.status === "ATIVA" &&
      a.percentualUso != null &&
      a.percentualUso >= 80
    );
  }
  return true;
}

export function PlanosPage({
  tenantSlug,
  basePath,
}: PlanosPageProps) {
  const router = useRouter();
  const novoPacoteHref = resolveTenantHref(basePath, "/catalogo/pacotes/novo");
  const [tab, setTab] = useState<PlanosTab>("planos");
  const [planos, setPlanos] = useState<PlanoItem[]>([]);
  const [resumo, setResumo] = useState<PlanosResumo>({
    totalPlanosAtivos: 0,
    totalAssinantes: 0,
    receitaMensalTotal: 0,
  });
  const [assinaturas, setAssinaturas] = useState<AssinaturaItem[]>([]);
  const [pendentes, setPendentes] = useState<AssinaturaItem[]>([]);
  const [pendentesCount, setPendentesCount] = useState(0);
  const [usos, setUsos] = useState<PlanoUsoItem[]>([]);
  const [carregando, setCarregando] = useState(true);

  const [busca, setBusca] = useState("");
  const [filtroPlano, setFiltroPlano] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("");
  const [gatilhoFiltro, setGatilhoFiltro] = useState<GatilhoAssinaturaFiltro>(null);
  const [filtroUsosAssinatura, setFiltroUsosAssinatura] = useState<string | null>(null);

  const [modalAssinaturaAberto, setModalAssinaturaAberto] = useState(false);
  const [planoPreSelecionado, setPlanoPreSelecionado] = useState<string | undefined>();

  const carregarPlanos = useCallback(async () => {
    try {
      const res = await fetch(planosApiUrl(tenantSlug, "?incluirInativos=true"));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPlanos(data.planos);
      setResumo(data.resumo);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar planos.");
    }
  }, [tenantSlug]);

  const carregarAssinaturas = useCallback(async () => {
    try {
      const res = await fetch(planosApiUrl(tenantSlug, "/assinaturas"));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAssinaturas(data.assinaturas);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar assinaturas.");
    }
  }, [tenantSlug]);

  const carregarPendentes = useCallback(async () => {
    try {
      const res = await fetch(planosApiUrl(tenantSlug, "/assinaturas/pendentes"));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPendentes(data.assinaturas);
      setPendentesCount(data.pendentes);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar pendentes.");
    }
  }, [tenantSlug]);

  const carregarUsos = useCallback(async (assinaturaId?: string) => {
    try {
      const qs = assinaturaId ? `?assinaturaId=${assinaturaId}` : "";
      const res = await fetch(planosApiUrl(tenantSlug, `/usos${qs}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setUsos(data.usos);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao carregar histórico.");
    }
  }, [tenantSlug]);

  const recarregarTudo = useCallback(async () => {
    setCarregando(true);
    await Promise.all([
      carregarPlanos(),
      carregarAssinaturas(),
      carregarPendentes(),
      carregarUsos(),
    ]);
    setCarregando(false);
  }, [carregarPlanos, carregarAssinaturas, carregarPendentes, carregarUsos]);

  useEffect(() => {
    // Primeira carga: "carregando" já nasce true. Cada carga espera o fetch
    // antes de mudar estado (a regra não enxerga o await dentro delas).
    let vivo = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void Promise.all([carregarPlanos(), carregarAssinaturas(), carregarPendentes(), carregarUsos()]).then(() => {
      if (vivo) setCarregando(false);
    });
    return () => {
      vivo = false;
    };
  }, [carregarPlanos, carregarAssinaturas, carregarPendentes, carregarUsos]);

  useEffect(() => {
    const interval = setInterval(() => {
      carregarPendentes();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [carregarPendentes]);


  const assinaturasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return assinaturas.filter((a) => {
      if (a.status === "PENDENTE") return false;
      if (filtroPlano && a.plano.id !== filtroPlano) return false;
      if (filtroStatus && a.status !== filtroStatus) return false;
      if (!matchesGatilho(a, gatilhoFiltro)) return false;
      if (q && !a.cliente.nome.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [assinaturas, busca, filtroPlano, filtroStatus, gatilhoFiltro]);

  const gatilhos = useMemo(() => {
    const ativasOuVencidas = assinaturas.filter((a) => a.status !== "PENDENTE" && a.status !== "CANCELADA");
    const vencidas = ativasOuVencidas.filter((a) => a.status === "VENCIDA").length;
    const vence7d = ativasOuVencidas.filter(
      (a) => a.status === "ATIVA" && a.diasRestantes != null && a.diasRestantes >= 0 && a.diasRestantes <= 7,
    ).length;
    const limite80 = ativasOuVencidas.filter(
      (a) => a.status === "ATIVA" && a.percentualUso != null && a.percentualUso >= 80,
    ).length;
    return { vencidas, vence7d, limite80 };
  }, [assinaturas]);

  async function acaoAssinatura(id: string, acao: "aprovar" | "cancelar" | "renovar") {
    try {
      const res = await fetch(planosApiUrl(tenantSlug, `/assinaturas/${id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao atualizar.");
      const msgs = {
        aprovar: "Solicitação aprovada.",
        cancelar: "Assinatura cancelada.",
        renovar: "Assinatura renovada.",
      };
      toast.success(msgs[acao]);
      recarregarTudo();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar.");
    }
  }

  function verAssinantesPlano(planoId: string) {
    setFiltroPlano(planoId);
    setTab("assinantes");
  }

  async function alternarAtivoPlano(p: PlanoItem) {
    const acao = p.ativo ? "desativar" : "reativar";
    if (!confirm(`${acao === "desativar" ? "Desativar" : "Reativar"} "${p.nome}"?`)) return;
    try {
      const res = await fetch(planosApiUrl(tenantSlug, `/${p.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ativo: !p.ativo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Erro ao ${acao}.`);
      toast.success(p.ativo ? "Plano desativado." : "Plano reativado.");
      recarregarTudo();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Erro ao ${acao}.`);
    }
  }

  async function excluirPlano(p: PlanoItem) {
    if (!confirm(`Excluir "${p.nome}" permanentemente? Esta ação não pode ser desfeita.`)) return;
    try {
      const res = await fetch(planosApiUrl(tenantSlug, `/${p.id}`), {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao excluir.");
      toast.success("Plano excluído.");
      await recarregarTudo();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    }
  }

  function verUsosAssinatura(assinaturaId: string) {
    setFiltroUsosAssinatura(assinaturaId);
    carregarUsos(assinaturaId);
    setTab("historico");
  }

  const modals = (
    <>
      {modalAssinaturaAberto ? (
        <AssinaturaForm
          tenantSlug={tenantSlug}
          planos={planos}
          planoPreSelecionado={planoPreSelecionado}
          onClose={() => setModalAssinaturaAberto(false)}
          onSaved={recarregarTudo}
        />
      ) : null}
    </>
  );

  return (
    <div className={styles.wrapper}>
      <PageHeader
        title="Clube"
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setPlanoPreSelecionado(undefined);
                setModalAssinaturaAberto(true);
              }}
              className="gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Vincular cliente
            </Button>
            <Button href={novoPacoteHref} className="gap-2">
              <Plus className="h-4 w-4" />
              Novo plano do clube
            </Button>
          </>
        }
        tabs={
          <nav role="tablist" aria-label="Abas do clube" className="painel-abas max-w-full overflow-x-auto [scrollbar-width:none]">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className="painel-aba"
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                  {t.id === "pendentes" && pendentesCount > 0 ? (
                    <span className="rounded-full bg-[var(--planos-warning)] px-2 py-0.5 text-xs font-bold text-[var(--background)]">
                      {pendentesCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        }
      />

      {tab === "planos" ? (
        carregando ? (
          <div className="grid animate-pulse gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Carregando">
            <div className="cartao h-96" />
            <div className="cartao h-96" />
          </div>
        ) : planos.length === 0 ? (
          <section className="cartao">
            <EmptyState
              titulo="Seu clube começa com um plano"
              texto="Um valor fixo por mês e os serviços que ele cobre. O cliente assina e volta sempre."
              acao={<Button href={novoPacoteHref}>Criar plano</Button>}
            />
          </section>
        ) : (
          <div className="grid gap-4">
            <section data-tom="noite" className="cartao grid grid-cols-2 items-center gap-6 p-7 text-center sm:grid-cols-[1fr_auto_1fr] sm:p-9" aria-label="O clube hoje">
              <p>
                <span className="block text-[32px] leading-none tracking-[-0.045em] tabular-nums">{resumo.totalAssinantes}</span>
                <span className="cartao-apoio mt-2 block text-[15px]">{plural(resumo.totalAssinantes, "assinante", "assinantes")}</span>
              </p>
              <p className="max-sm:order-first max-sm:col-span-2">
                <span className="cartao-apoio block text-[15px]">Entra todo mês</span>
                <span className="mt-2 block text-[clamp(2.75rem,2rem+3vw,4.5rem)] leading-none tracking-[-0.06em] tabular-nums">{formatarMoeda(resumo.receitaMensalTotal).replace(/,00$/, "")}</span>
              </p>
              <p>
                <span className="block text-[32px] leading-none tracking-[-0.045em] tabular-nums">{resumo.totalPlanosAtivos}</span>
                <span className="cartao-apoio mt-2 block text-[15px]">{plural(resumo.totalPlanosAtivos, "plano no ar", "planos no ar")}</span>
              </p>
            </section>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {planos.map((p) => (
                <PlanoCard
                  key={p.id}
                  plano={p}
                  onEditar={() => router.push(resolveTenantHref(basePath, `/catalogo/pacotes/${p.id}/editar`))}
                  onVerAssinantes={() => verAssinantesPlano(p.id)}
                  onAlternarAtivo={() => alternarAtivoPlano(p)}
                  onExcluir={() => excluirPlano(p)}
                />
              ))}
            </ul>
          </div>
        )
      ) : null}

      {tab === "assinantes" ? (
        <section className="cartao p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                [null, "Todos", assinaturas.filter((a) => a.status !== "PENDENTE").length],
                ["vencidas", "Venceram", gatilhos.vencidas],
                ["vence_7d", "Vencem em 7 dias", gatilhos.vence7d],
                ["limite_80", "Quase no limite", gatilhos.limite80],
              ] as [GatilhoAssinaturaFiltro, string, number][]
            ).map(([id, nome, n]) =>
              id === null || n > 0 ? (
                <button key={nome} type="button" aria-pressed={gatilhoFiltro === id} onClick={() => setGatilhoFiltro(id)} className="escolha">
                  {nome}
                  <span className="tabular-nums opacity-60">{n}</span>
                </button>
              ) : null,
            )}
            <span className="flex flex-1 flex-wrap justify-end gap-2">
              <label className="btn-suave flex w-40 items-center gap-2 max-sm:flex-1">
                <Search className="size-4 shrink-0 text-aco" aria-hidden />
                <input className="busca-lisa w-full min-w-0 bg-transparent outline-none" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar assinante" />
              </label>
              {planos.length > 1 ? (
                <select className="btn-suave seletor-suave max-w-48" aria-label="Plano" value={filtroPlano} onChange={(e) => setFiltroPlano(e.target.value)}>
                  <option value="">Plano</option>
                  {planos
                    .filter((p) => p.ativo)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                </select>
              ) : null}
              <select className="btn-suave seletor-suave" aria-label="Situação" value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
                <option value="">Situação</option>
                <option value="ATIVA">Ativa</option>
                <option value="VENCIDA">Vencida</option>
                <option value="CANCELADA">Cancelada</option>
              </select>
            </span>
          </div>
          {assinaturasFiltradas.length === 0 ? (
            <p className="py-16 text-center text-[15px] text-aco">{carregando ? "Carregando…" : assinaturas.length === 0 ? "Ninguém assinou ainda." : "Ninguém com esses filtros."}</p>
          ) : (
            <ul className="-mx-3 mt-5">
              {assinaturasFiltradas.map((a) => (
                <AssinaturaCard
                  key={a.id}
                  assinatura={a}
                  onRenovar={() => acaoAssinatura(a.id, "renovar")}
                  onCancelar={() => {
                    if (confirm(`Cancelar assinatura de ${a.cliente.nome}?`)) {
                      acaoAssinatura(a.id, "cancelar");
                    }
                  }}
                  onVerUsos={() => verUsosAssinatura(a.id)}
                />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "pendentes" ? (
        pendentes.length === 0 ? (
          <section className="cartao">
            <EmptyState icone={<Inbox />} titulo="Ninguém esperando" texto="Quem pedir pra assinar pelo site aparece aqui." />
          </section>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pendentes.map((a) => (
              <li key={a.id} className="cartao flex flex-col p-6 text-center">
                <AvatarIniciais nome={a.cliente.nome} className="mx-auto !size-16 !text-xl" />
                <p className="mt-3 text-[17px] font-medium tracking-[-0.015em]">{a.cliente.nome}</p>
                <p className="mt-0.5 text-[15px] text-aco">pediu em {formatarDataHora(new Date(a.criadoEm))}</p>
                <p className="mt-5 text-[28px] leading-none tracking-[-0.045em] tabular-nums">{formatarMoeda(a.plano.preco)}</p>
                <p className="mt-2 text-[15px] text-aco">{a.plano.nome}</p>
                {a.observacao ? <p className="mt-4 rounded-[18px] bg-[var(--trilho)] px-4 py-3 text-[15px]">{a.observacao}</p> : null}
                <div className="mt-auto grid grid-cols-2 gap-2 pt-6">
                  <button type="button" onClick={() => acaoAssinatura(a.id, "cancelar")} className="btn-suave">
                    Recusar
                  </button>
                  <button type="button" onClick={() => acaoAssinatura(a.id, "aprovar")} className="btn-tinta justify-center">
                    Aprovar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {tab === "historico" ? (
        <section className="cartao p-5 sm:p-6">
          {filtroUsosAssinatura ? (
            <button
              type="button"
              onClick={() => {
                setFiltroUsosAssinatura(null);
                carregarUsos();
              }}
              className="btn-suave mb-4"
            >
              Ver todo mundo
            </button>
          ) : null}
          {usos.length === 0 ? (
            <p className="py-16 text-center text-[15px] text-aco">Quando um assinante usar o plano, aparece aqui.</p>
          ) : (
            <ul className="-mx-3">
              {usos.map((u) => (
                <li key={u.id} className="linha-folha flex items-center gap-3 rounded-2xl px-3 py-2.5">
                  <AvatarIniciais nome={u.cliente.nome} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{u.cliente.nome}</span>
                    <span className="block truncate text-sm text-aco">
                      {u.servico ? `${u.servico.nome}, ` : ""}
                      {u.plano.nome}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[15px] text-aco">{formatarDataHora(new Date(u.agendamento?.dataHoraInicio ?? u.consumidoEm))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {modals}
    </div>
  );
}
