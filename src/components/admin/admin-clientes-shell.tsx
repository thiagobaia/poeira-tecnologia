"use client";

import {
  ETAPA_ATIVACAO_LABEL,
  type EtapaAtivacao,
} from "@/lib/admin/ativacao-etapas";
import { ClientesDividido } from "@/components/admin/clientes-dividido";
import { cn } from "@/lib/cn";
import type { ValorMensalConta } from "@/lib/conta-valor";
import type {
  AccountStatus,
  Nicho,
  OrigemPacote,
} from "@/generated/prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type PlanoItem = {
  id: string;
  nome: string;
  preco: string;
};

type PacoteOpcao = {
  id: string;
  nome: string;
  tipo: string;
  preco: string;
};

type AccountPacoteItem = {
  id: string;
  pacoteId: string;
  origem: OrigemPacote;
  ativo: boolean;
  suspensoPorPlano: boolean;
  quantidade: number;
  pacote: { id: string; nome: string; tipo: string; preco: string };
};

type AccountItem = {
  id: string;
  nome: string;
  email: string;
  nicho: Nicho;
  status: AccountStatus;
  subdominio: string;
  createdAt: string;
  origem: {
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
    referrer: string | null;
    gclid: string | null;
    ttclid: string | null;
  };
  unidades: { id: string }[];
  _count: {
    profissionais: number;
    servicos: number;
    clientesBarbearia: number;
  };
  valorMensal: ValorMensalConta;
  ativacao: {
    servicosComPreco: number;
    profissionais: number;
    horariosConfigurados: boolean;
    agendamentos: number;
    onboardingConcluido: boolean;
    ultimoAcessoEm: string | null;
    etapa: EtapaAtivacao;
  } | null;
  subscriptions: {
    id: string;
    precoPagoNoMomento: string;
    proximaCobranca: string | null;
    cortesiaAte: string | null;
    plan: { id: string; nome: string; preco: string };
  }[];
  accountPacotes: AccountPacoteItem[];
};

type PacoteResumo = {
  accountPacoteId: string;
  pacoteId: string;
  nome: string;
  tipo: string;
  preco: number;
};

type AdminClientesShellProps = {
  accounts: AccountItem[];
  planos: PlanoItem[];
  pacotesDisponiveis: PacoteOpcao[];
  filtroStatus?: string;
  filtroBusca?: string;
  /** Lista e ficha lado a lado (admin de quem compra). */
  dividido?: boolean;
};

type ModalTipo =
  | "plano"
  | "trial"
  | "cortesia"
  | "excluir"
  | "detalhes"
  | "pacotes"
  | "cancelar"
  | null;

type PlanoModalModo = "trocar" | "converter" | "reativar";

const ORIGEM_LABELS: Record<OrigemPacote, string> = {
  INCLUSO_PLANO: "Incluso no plano",
  COMPRADO: "Comprado",
  MANUAL: "Manual",
};

const STATUS_LABELS: Record<string, string> = {
  TRIAL: "Trial",
  ATIVO: "Ativo",
  VENCIDO: "Vencido",
  CANCELADO: "Cancelado",
};

const STATUS_CORES: Record<string, string> = {
  TRIAL:
    "bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-accent)]",
  ATIVO: "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] text-[var(--color-success)]",
  VENCIDO:
    "bg-[color-mix(in_srgb,var(--color-warn,#b86b00)_14%,transparent)] text-[var(--color-warn,#b86b00)]",
  CANCELADO:
    "bg-[color-mix(in_srgb,var(--color-destructive)_12%,transparent)] text-[var(--color-destructive)]",
};

const DIA_MS = 24 * 60 * 60 * 1000;

function diasDesde(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DIA_MS);
}

function textoUltimoAcesso(iso: string | null) {
  if (!iso) return "nunca";
  const dias = diasDesde(iso);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "há 1 dia";
  return `há ${dias} dias`;
}

/** Sem acesso há mais de 3 dias e ainda não pagou. */
function ativacaoEmAlerta(acc: AccountItem) {
  const a = acc.ativacao;
  if (!a || a.etapa === "pagou") return false;
  return diasDesde(a.ultimoAcessoEm ?? acc.createdAt) > 3;
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
function formatBRL(valor: number) {
  return BRL.format(valor);
}

const NICHO_LABEL: Record<string, string> = { BARBEARIA: "Barbearia", PETSHOP: "Pet shop", ESTETICA: "Estética", ACADEMIA: "Academia" };

function statusPacoteLabel(ap: AccountPacoteItem) {
  if (ap.ativo) return "Ativo";
  if (ap.suspensoPorPlano) return "Suspenso";
  return "Inativo";
}

function labelPacoteComQtd(ap: AccountPacoteItem) {
  const qtd = Math.max(1, ap.quantidade ?? 1);
  const base = ap.pacote.nome;
  if (qtd <= 1) return base;
  if (ap.pacote.tipo === "UNIDADES") return `${base} ×${qtd}`;
  if (ap.pacote.tipo === "DOMINIO") return `${base} ×${qtd}`;
  return `${base} ×${qtd}`;
}

export function AdminClientesShell({
  accounts,
  planos,
  pacotesDisponiveis,
  filtroStatus,
  filtroBusca,
  dividido = false,
}: AdminClientesShellProps) {
  const router = useRouter();
  const [busca, setBusca] = useState(filtroBusca ?? "");
  const [clienteSelecionado, setClienteSelecionado] = useState<AccountItem | null>(
    null,
  );
  const [modalTipo, setModalTipo] = useState<ModalTipo>(null);
  const [planoModalModo, setPlanoModalModo] = useState<PlanoModalModo>("trocar");
  const [processando, setProcessando] = useState(false);
  const [resumoReconciliacao, setResumoReconciliacao] = useState<{
    accountId: string;
    suspensos: PacoteResumo[];
    mantidos: PacoteResumo[];
  } | null>(null);

  function clienteAtual(id: string) {
    return accounts.find((a) => a.id === id) ?? null;
  }

  function abrirModal(
    cliente: AccountItem,
    tipo: ModalTipo,
    modoPlano?: PlanoModalModo,
  ) {
    setClienteSelecionado(cliente);
    setModalTipo(tipo);
    if (modoPlano) setPlanoModalModo(modoPlano);
  }

  function fecharModal() {
    setClienteSelecionado(null);
    setModalTipo(null);
  }

  async function executarAcao(
    endpoint: string,
    body: Record<string, unknown>,
    options?: { fechar?: boolean; silentSuccess?: boolean },
  ) {
    setProcessando(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        suspensos?: PacoteResumo[];
        mantidos?: PacoteResumo[];
      };
      if (!res.ok) {
        toast.error(data.error ?? "Erro.");
        return null;
      }
      if (!options?.silentSuccess) {
        toast.success(data.message ?? "Ação realizada com sucesso!");
      }
      router.refresh();
      if (options?.fechar !== false) fecharModal();
      return data;
    } catch {
      toast.error("Erro de conexão.");
      return null;
    } finally {
      setProcessando(false);
    }
  }

  async function handleTrocarPlano(planId: string) {
    if (!clienteSelecionado) return;
    const data = await executarAcao(
      "/api/admin/clientes/trocar-plano",
      { accountId: clienteSelecionado.id, planId },
      { silentSuccess: true },
    );
    if (!data) return;

    const suspensos = data.suspensos ?? [];
    const mantidos = data.mantidos ?? [];
    setResumoReconciliacao({
      accountId: clienteSelecionado.id,
      suspensos,
      mantidos,
    });

    if (suspensos.length > 0) {
      toast.success(
        `Plano atualizado. ${suspensos.length} pacote(s) suspenso(s) — agora incluso no plano.`,
      );
    } else {
      toast.success(data.message ?? "Plano atualizado com sucesso!");
    }
  }

  return (
    <div className="space-y-6">
      {dividido && accounts.length > 0 ? (
        <ClientesDividido
          contas={accounts}
          filtroStatus={filtroStatus}
          aoFiltrar={(st, b) => router.push(`/admin/contas?status=${st}&busca=${encodeURIComponent(b)}`)}
          onAcao={(conta, acao) => {
            const acc = clienteAtual(conta.id);
            if (!acc) return;
            if (acao === "plano-trocar") abrirModal(acc, "plano", "trocar");
            else if (acao === "plano-converter") abrirModal(acc, "plano", "converter");
            else if (acao === "plano-reativar") abrirModal(acc, "plano", "reativar");
            else abrirModal(acc, acao);
          }}
        />
      ) : (
      <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              router.push(
                `/admin/contas?busca=${encodeURIComponent(busca)}&status=${filtroStatus ?? ""}`,
              );
            }
          }}
          placeholder="Buscar por nome ou e-mail"
          className="h-10 w-full min-w-0 rounded-xl sm:min-w-[220px] sm:flex-1 border border-border bg-surface px-3 text-sm outline-none focus:border-accent/40"
        />
        <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1">
        {["todos", "TRIAL", "ATIVO", "VENCIDO", "CANCELADO"].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() =>
              router.push(
                `/admin/contas?status=${s}&busca=${encodeURIComponent(busca)}`,
              )
            }
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              filtroStatus === s || (!filtroStatus && s === "todos")
                ? "bg-accent text-white shadow-sm"
                : "text-muted hover:text-foreground",
            )}
          >
            {s === "todos" ? "Todos" : STATUS_LABELS[s]}
          </button>
        ))}
        </div>
      </div>

      <div className={cn("admin-card admin-card--static overflow-hidden", accounts.length === 0 && "hidden")}>
        {accounts.map((acc) => {
          const resumo =
            resumoReconciliacao?.accountId === acc.id
              ? resumoReconciliacao
              : null;

          return (
            <div
              key={acc.id}
              className="border-t border-[var(--color-border-subtle,var(--border))] px-4 py-3.5 first:border-t-0 sm:px-5"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1F5C3F]/10 text-sm font-bold text-[#1F5C3F]">
                    {acc.nome.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {acc.nome}
                    </p>
                    <p className="truncate text-sm text-muted">{acc.email}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-xs text-muted">
                        {NICHO_LABEL[acc.nicho] ?? acc.nicho}
                      </span>
                      <span className="text-xs text-muted">·</span>
                      <span className="text-xs text-muted">
                        {acc.subscriptions[0]?.plan.nome ??
                          (acc.status === "TRIAL"
                            ? "Trial"
                            : "Sem assinatura ativa")}
                      </span>
                      <span className="text-xs text-muted">·</span>
                      <span className="text-xs font-medium text-foreground">
                        {formatBRL(acc.valorMensal.total)}/mês
                      </span>
                      {acc.unidades.length > 1 ? (
                        <>
                          <span className="text-xs text-muted">·</span>
                          <span className="text-xs text-muted">{acc.unidades.length} unidades</span>
                        </>
                      ) : null}
                      {acc.origem.utmSource ? (
                        <>
                          <span className="text-xs text-muted">·</span>
                          <span className="text-xs text-muted">Veio de {acc.origem.utmSource}</span>
                        </>
                      ) : null}
                    </div>
                    {acc.ativacao && acc.ativacao.etapa !== "pagou" && acc.status !== "CANCELADO" ? (
                      <p
                        className={cn(
                          "mt-1.5 text-xs",
                          ativacaoEmAlerta(acc)
                            ? "font-medium text-[var(--color-warn,#b86b00)]"
                            : "text-muted",
                        )}
                      >
                        Parou em: {ETAPA_ATIVACAO_LABEL[acc.ativacao.etapa]} · Último
                        acesso: {textoUltimoAcesso(acc.ativacao.ultimoAcessoEm)}
                      </p>
                    ) : null}
                    {acc.accountPacotes.length > 0 ? (
                      <p className="mt-1.5 text-xs text-muted">
                        Pacotes:{" "}
                        {acc.accountPacotes
                          .map(
                            (ap) =>
                              `${labelPacoteComQtd(ap)} (${statusPacoteLabel(ap).toLowerCase()})`,
                          )
                          .join(", ")}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-semibold",
                      STATUS_CORES[acc.status],
                    )}
                  >
                    {STATUS_LABELS[acc.status]}
                  </span>
                  <AcoesPorStatus
                    status={acc.status}
                    onVer={() => abrirModal(acc, "detalhes")}
                    onEstenderTrial={() => abrirModal(acc, "trial")}
                    onCortesia={() => abrirModal(acc, "cortesia")}
                    onConverterPlano={() =>
                      abrirModal(acc, "plano", "converter")
                    }
                    onTrocarPlano={() => abrirModal(acc, "plano", "trocar")}
                    onGerenciarPacotes={() => abrirModal(acc, "pacotes")}
                    onCancelar={() => abrirModal(acc, "cancelar")}
                    onReativar={() => abrirModal(acc, "plano", "reativar")}
                    onExcluir={() => abrirModal(acc, "excluir")}
                  />
                </div>
              </div>

              {resumo && resumo.suspensos.length > 0 ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm dark:border-amber-800 dark:bg-amber-950">
                  <p className="font-medium text-amber-900 dark:text-amber-200">
                    Reconciliação após troca de plano
                  </p>
                  <ul className="mt-1 space-y-0.5 text-xs text-amber-900 dark:text-amber-200">
                    {resumo.suspensos.map((p) => (
                      <li key={p.accountPacoteId}>
                        Pacote {p.nome} suspenso — agora incluso no plano
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div>
        {accounts.length === 0 && (
          <div className="admin-card admin-card--static p-10 text-center">
            {filtroBusca || (filtroStatus && filtroStatus !== "todos") ? (
              <p className="text-sm text-muted">Nenhuma conta com esse filtro. Limpe a busca ou escolha Todos.</p>
            ) : (
              <>
                <p className="font-semibold text-foreground">Nenhum cliente ainda.</p>
                <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                  Quando alguém criar a conta pelo seu site, ela aparece aqui com o plano, o status e o andamento.
                </p>
                <a href="/" target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-foreground/[0.04]">
                  Ver o seu site
                </a>
              </>
            )}
          </div>
        )}
      </div>
      </>
      )}

      {modalTipo === "plano" && clienteSelecionado && (
        <ModalTrocarPlano
          cliente={clienteAtual(clienteSelecionado.id) ?? clienteSelecionado}
          planos={planos}
          modo={planoModalModo}
          onConfirmar={handleTrocarPlano}
          onFechar={fecharModal}
          processando={processando}
        />
      )}

      {modalTipo === "trial" && clienteSelecionado && (
        <ModalEstenderTrial
          cliente={clienteSelecionado}
          onConfirmar={(dias) =>
            executarAcao("/api/admin/clientes/estender-trial", {
              accountId: clienteSelecionado.id,
              dias,
            })
          }
          onFechar={fecharModal}
          processando={processando}
        />
      )}

      {modalTipo === "cortesia" && clienteSelecionado && (
        <ModalCortesia
          cliente={clienteAtual(clienteSelecionado.id) ?? clienteSelecionado}
          onConfirmar={(meses, motivo) =>
            executarAcao("/api/admin/clientes/aplicar-cortesia", {
              subscriptionId: clienteSelecionado.subscriptions[0]?.id,
              meses,
              motivo,
            })
          }
          onFechar={fecharModal}
          processando={processando}
        />
      )}

      {modalTipo === "cancelar" && clienteSelecionado && (
        <ModalCancelar
          nome={clienteSelecionado.nome}
          onConfirmar={() =>
            executarAcao("/api/admin/clientes/trocar-status", {
              accountId: clienteSelecionado.id,
              status: "CANCELADO",
            })
          }
          onFechar={fecharModal}
          processando={processando}
        />
      )}

      {modalTipo === "excluir" && clienteSelecionado && (
        <ModalExcluir
          nome={clienteSelecionado.nome}
          onConfirmar={() =>
            executarAcao("/api/admin/clientes/excluir", {
              accountId: clienteSelecionado.id,
            })
          }
          onFechar={fecharModal}
          processando={processando}
        />
      )}

      {modalTipo === "detalhes" && clienteSelecionado && (
        <ModalDetalhes
          cliente={clienteAtual(clienteSelecionado.id) ?? clienteSelecionado}
          onFechar={fecharModal}
          onGerenciarPacotes={() => {
            setModalTipo("pacotes");
          }}
        />
      )}

      {modalTipo === "pacotes" && clienteSelecionado && (
        <ModalPacotes
          cliente={clienteAtual(clienteSelecionado.id) ?? clienteSelecionado}
          pacotesDisponiveis={pacotesDisponiveis}
          processando={processando}
          onVincular={async (pacoteId, quantidade) => {
            await executarAcao(
              "/api/admin/clientes/vincular-pacote",
              { accountId: clienteSelecionado.id, pacoteId, quantidade },
              { fechar: false },
            );
          }}
          onDesvincular={async (pacoteId) => {
            await executarAcao(
              "/api/admin/clientes/desvincular-pacote",
              { accountId: clienteSelecionado.id, pacoteId },
              { fechar: false },
            );
          }}
          onFechar={fecharModal}
        />
      )}
    </div>
  );
}

function AcoesPorStatus({
  status,
  onVer,
  onEstenderTrial,
  onCortesia,
  onConverterPlano,
  onTrocarPlano,
  onGerenciarPacotes,
  onCancelar,
  onReativar,
  onExcluir,
}: {
  status: AccountStatus;
  onVer: () => void;
  onEstenderTrial: () => void;
  onCortesia: () => void;
  onConverterPlano: () => void;
  onTrocarPlano: () => void;
  onGerenciarPacotes: () => void;
  onCancelar: () => void;
  onReativar: () => void;
  onExcluir: () => void;
}) {
  const [aberto, setAberto] = useState(false);

  type Item = {
    label: string;
    onClick: () => void;
    tone?: "default" | "warn" | "danger";
  };

  const itens: Item[] = [
    { label: "Ver detalhes", onClick: onVer },
    ...(status === "TRIAL"
      ? [
          { label: "Estender teste", onClick: onEstenderTrial },
          { label: "Converter em plano", onClick: onConverterPlano },
        ]
      : []),
    ...(status === "ATIVO"
      ? [
          { label: "Dar cortesia", onClick: onCortesia },
          { label: "Trocar plano", onClick: onTrocarPlano },
          { label: "Gerenciar pacotes", onClick: onGerenciarPacotes },
          { label: "Cancelar conta", onClick: onCancelar, tone: "warn" as const },
        ]
      : []),
    ...(status === "VENCIDO" || status === "CANCELADO"
      ? [{ label: "Reativar", onClick: onReativar }]
      : []),
    { label: "Excluir", onClick: onExcluir, tone: "danger" as const },
  ];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-haspopup="menu"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border-subtle)] text-muted transition hover:text-foreground"
      >
        <span className="text-lg leading-none" aria-hidden>
          ···
        </span>
        <span className="sr-only">Ações</span>
      </button>
      {aberto ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Fechar menu"
            onClick={() => setAberto(false)}
          />
          <div
            role="menu"
            className="absolute right-0 z-50 mt-1 min-w-[11rem] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-card-elevated)] p-1 shadow-lg"
          >
            {itens.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setAberto(false);
                  item.onClick();
                }}
                className={cn(
                  "block w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[color-mix(in_srgb,var(--muted)_8%,transparent)]",
                  item.tone === "danger" && "text-[var(--color-destructive)]",
                  item.tone === "warn" && "text-[var(--color-warn,#b86b00)]",
                  !item.tone && "text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function ModalBase({
  titulo,
  onFechar,
  children,
  wide,
}: {
  titulo: string;
  onFechar: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div
        className={cn(
          "max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl",
          wide ? "max-w-lg" : "max-w-md",
        )}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-foreground">{titulo}</h3>
          <button
            type="button"
            onClick={onFechar}
            className="text-xl text-muted hover:text-foreground"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ModalTrocarPlano({
  cliente,
  planos,
  modo,
  onConfirmar,
  onFechar,
  processando,
}: {
  cliente: AccountItem;
  planos: PlanoItem[];
  modo: PlanoModalModo;
  onConfirmar: (planId: string) => void;
  onFechar: () => void;
  processando: boolean;
}) {
  const [planId, setPlanId] = useState(
    cliente.subscriptions[0]?.plan?.id ?? planos[0]?.id ?? "",
  );

  const titulos: Record<PlanoModalModo, string> = {
    trocar: `Trocar plano — ${cliente.nome}`,
    converter: `Converter em plano — ${cliente.nome}`,
    reativar: `Reativar — ${cliente.nome}`,
  };

  const confirmLabel: Record<PlanoModalModo, string> = {
    trocar: "Confirmar troca",
    converter: "Converter",
    reativar: "Reativar com este plano",
  };

  return (
    <ModalBase titulo={titulos[modo]} onFechar={onFechar}>
      {modo === "reativar" ? (
        <p className="mb-3 text-sm text-muted">
          Escolha o plano para reativar a conta como ativa.
        </p>
      ) : null}
      <select
        value={planId}
        onChange={(e) => setPlanId(e.target.value)}
        className="mb-4 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
      >
        {planos.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome} — {formatBRL(Number(p.preco))}
          </option>
        ))}
      </select>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => onConfirmar(planId)}
          disabled={processando || !planId}
          className="flex-1 rounded-lg bg-[#1F5C3F] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {processando ? "Salvando..." : confirmLabel[modo]}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="flex-1 rounded-lg border border-border py-2.5 text-sm text-muted"
        >
          Voltar
        </button>
      </div>
    </ModalBase>
  );
}

function ModalCortesia({
  cliente,
  onConfirmar,
  onFechar,
  processando,
}: {
  cliente: AccountItem;
  onConfirmar: (meses: number, motivo: string) => void;
  onFechar: () => void;
  processando: boolean;
}) {
  const [meses, setMeses] = useState(1);
  const [motivo, setMotivo] = useState("");
  const sub = cliente.subscriptions[0];

  return (
    <ModalBase titulo={`Dar cortesia — ${cliente.nome}`} onFechar={onFechar}>
      {!sub ? (
        <p className="text-[15px] text-muted">Sem assinatura ativa.</p>
      ) : (
        <>
          <p className="mb-3 text-[15px] text-muted">
            {sub.plan.nome}
            {sub.proximaCobranca
              ? ` · próxima cobrança ${new Date(sub.proximaCobranca).toLocaleDateString("pt-BR")}`
              : ""}
          </p>
          <div className="mb-4 flex gap-2">
            {[1, 2, 3, 6].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMeses(m)}
                className={cn(
                  "flex-1 rounded-lg border py-2 text-[15px] font-medium",
                  meses === m
                    ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                    : "border-border text-muted",
                )}
              >
                {m} {m === 1 ? "mês" : "meses"}
              </button>
            ))}
          </div>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Motivo (opcional)"
            className="mb-4 w-full rounded-lg border border-border bg-background px-3 py-3 text-[15px] outline-none"
          />
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onConfirmar(meses, motivo)}
              disabled={processando}
              className="flex-1 rounded-lg bg-[#1F5C3F] py-2.5 text-[15px] font-semibold text-white disabled:opacity-60"
            >
              {processando ? "Aplicando..." : "Aplicar cortesia"}
            </button>
            <button
              type="button"
              onClick={onFechar}
              className="flex-1 rounded-lg border border-border py-2.5 text-[15px] text-muted"
            >
              Voltar
            </button>
          </div>
        </>
      )}
    </ModalBase>
  );
}

function ModalEstenderTrial({
  cliente,
  onConfirmar,
  onFechar,
  processando,
}: {
  cliente: AccountItem;
  onConfirmar: (dias: number) => void;
  onFechar: () => void;
  processando: boolean;
}) {
  const [dias, setDias] = useState(7);

  return (
    <ModalBase titulo={`Estender teste — ${cliente.nome}`} onFechar={onFechar}>
      <p className="mb-3 text-sm text-muted">Adicionar quantos dias ao trial?</p>
      <div className="mb-4 flex gap-2">
        {[3, 7, 14, 30].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDias(d)}
            className={cn(
              "flex-1 rounded-lg border py-2 text-sm font-medium",
              dias === d
                ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                : "border-border text-muted",
            )}
          >
            +{d}d
          </button>
        ))}
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => onConfirmar(dias)}
          disabled={processando}
          className="flex-1 rounded-lg bg-[#1F5C3F] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {processando ? "Salvando..." : `Adicionar ${dias} dias`}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="flex-1 rounded-lg border border-border py-2.5 text-sm text-muted"
        >
          Voltar
        </button>
      </div>
    </ModalBase>
  );
}

function ModalCancelar({
  nome,
  onConfirmar,
  onFechar,
  processando,
}: {
  nome: string;
  onConfirmar: () => void;
  onFechar: () => void;
  processando: boolean;
}) {
  return (
    <ModalBase titulo={`Cancelar conta — ${nome}`} onFechar={onFechar}>
      <p className="mb-4 text-sm text-muted">
        A conta será marcada como <strong>CANCELADO</strong>. Pacotes e dados
        permanecem; o cliente perde acesso ativo.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onConfirmar}
          disabled={processando}
          className="flex-1 rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {processando ? "Cancelando..." : "Confirmar cancelamento"}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="flex-1 rounded-lg border border-border py-2.5 text-sm text-muted"
        >
          Voltar
        </button>
      </div>
    </ModalBase>
  );
}

function ModalExcluir({
  nome,
  onConfirmar,
  onFechar,
  processando,
}: {
  nome: string;
  onConfirmar: () => void;
  onFechar: () => void;
  processando: boolean;
}) {
  const [confirmacao, setConfirmacao] = useState("");

  return (
    <ModalBase titulo="Excluir conta" onFechar={onFechar}>
      <p className="mb-3 text-sm text-muted">
        Esta ação é <strong className="text-red-500">irreversível</strong>.
        Digite <strong>{nome}</strong> para confirmar.
      </p>
      <input
        value={confirmacao}
        onChange={(e) => setConfirmacao(e.target.value)}
        placeholder={nome}
        className="mb-4 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-red-500"
      />
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onConfirmar}
          disabled={confirmacao !== nome || processando}
          className="flex-1 rounded-lg bg-red-500 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {processando ? "Excluindo..." : "Excluir permanentemente"}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="flex-1 rounded-lg border border-border py-2.5 text-sm text-muted"
        >
          Voltar
        </button>
      </div>
    </ModalBase>
  );
}

function ValorMensalBloco({ valor }: { valor: ValorMensalConta }) {
  return (
    <div className="space-y-2 text-sm">
      <div className="flex justify-between">
        <span className="text-muted">Plano</span>
        <span className="text-foreground">{formatBRL(valor.precoPlano)}</span>
      </div>
      {valor.pacotes.map((p, i) => (
        <div key={`${p.nome}-${i}`} className="flex justify-between">
          <span className="text-muted">
            {p.nome}
            {p.quantidade > 1 ? ` ×${p.quantidade}` : ""}
          </span>
          <span className="text-foreground">{formatBRL(p.preco)}</span>
        </div>
      ))}
      <div className="flex justify-between border-t border-border pt-2 font-semibold">
        <span className="text-foreground">Total</span>
        <span className="text-foreground">{formatBRL(valor.total)}</span>
      </div>
    </div>
  );
}

function ModalDetalhes({
  cliente,
  onFechar,
  onGerenciarPacotes,
}: {
  cliente: AccountItem;
  onFechar: () => void;
  onGerenciarPacotes: () => void;
}) {
  return (
    <ModalBase titulo={cliente.nome} onFechar={onFechar} wide>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">E-mail</span>
          <span className="text-foreground">{cliente.email}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Subdomínio</span>
          <span className="font-mono text-foreground">
            {cliente.subdominio}.poeira.tech
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Profissionais</span>
          <span className="text-foreground">{cliente._count.profissionais}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Serviços</span>
          <span className="text-foreground">{cliente._count.servicos}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Clientes</span>
          <span className="text-foreground">
            {cliente._count.clientesBarbearia}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Unidades</span>
          <span className="text-foreground">{cliente.unidades.length}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">Criado em</span>
          <span className="text-foreground">
            {new Date(cliente.createdAt).toLocaleDateString("pt-BR")}
          </span>
        </div>
      </div>

      <section className="mt-6 border-t border-border pt-5">
        <h4 className="text-sm font-semibold text-foreground">Origem do cadastro</h4>
        <div className="mt-3 space-y-3 text-sm">
          {(
            [
              ["utm_source", cliente.origem.utmSource],
              ["utm_medium", cliente.origem.utmMedium],
              ["utm_campaign", cliente.origem.utmCampaign],
              ["Referrer", cliente.origem.referrer],
              ["gclid", cliente.origem.gclid],
              ["ttclid", cliente.origem.ttclid],
            ] as const
          ).map(([rotulo, valor]) => (
            <div key={rotulo} className="flex justify-between gap-4">
              <span className="text-muted">{rotulo}</span>
              <span className="break-all text-right font-mono text-foreground">
                {valor ?? "—"}
              </span>
            </div>
          ))}
        </div>
      </section>

      {cliente.ativacao ? (
        <section className="mt-6 border-t border-border pt-5">
          <h4 className="text-sm font-semibold text-foreground">Ativação</h4>
          <p className="mt-0.5 text-xs text-muted">
            Parou em: {ETAPA_ATIVACAO_LABEL[cliente.ativacao.etapa]} · Último acesso:{" "}
            {textoUltimoAcesso(cliente.ativacao.ultimoAcessoEm)}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {(
              [
                ["Guia inicial concluído", cliente.ativacao.onboardingConcluido, null],
                [
                  "Serviços com preço",
                  cliente.ativacao.servicosComPreco > 0,
                  cliente.ativacao.servicosComPreco,
                ],
                [
                  "Profissionais",
                  cliente.ativacao.profissionais > 0,
                  cliente.ativacao.profissionais,
                ],
                ["Horário de funcionamento", cliente.ativacao.horariosConfigurados, null],
                [
                  "Agendamentos",
                  cliente.ativacao.agendamentos > 0,
                  cliente.ativacao.agendamentos,
                ],
                ["Pagou", cliente.ativacao.etapa === "pagou", null],
              ] as const
            ).map(([rotulo, ok, qtd]) => (
              <li key={rotulo} className="flex justify-between gap-4">
                <span className="text-muted">{rotulo}</span>
                <span
                  className={cn(
                    "font-medium",
                    ok
                      ? "text-[var(--color-success)]"
                      : "text-[var(--color-destructive)]",
                  )}
                >
                  {ok ? "✓" : "✗"}
                  {qtd !== null ? ` ${qtd}` : ""}
                </span>
              </li>
            ))}
          </ul>
          <form method="post" action="/api/admin/clientes/acessar-como" className="mt-4">
            <input type="hidden" name="accountId" value={cliente.id} />
            <button
              type="submit"
              className="rounded-lg border border-[#1F5C3F]/30 px-3 py-1.5 text-xs font-medium text-[#1F5C3F] hover:bg-[#1F5C3F]/5"
            >
              Acessar como cliente
            </button>
          </form>
        </section>
      ) : null}

      <section className="mt-6 border-t border-border pt-5">
        <h4 className="text-sm font-semibold text-foreground">Valor mensal</h4>
        <p className="mt-0.5 text-xs text-muted">
          Plano + pacotes ativos (lógico, sem cobrança MP).
        </p>
        <div className="mt-3">
          <ValorMensalBloco valor={cliente.valorMensal} />
        </div>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-foreground">
              Pacotes da conta
            </h4>
            <p className="mt-0.5 text-xs text-muted">
              Nome, preço, origem e status.
            </p>
          </div>
          {cliente.status === "ATIVO" ? (
            <button
              type="button"
              onClick={onGerenciarPacotes}
              className="rounded-lg border border-[#1F5C3F]/30 px-3 py-1.5 text-xs font-medium text-[#1F5C3F] hover:bg-[#1F5C3F]/5"
            >
              Gerenciar pacotes
            </button>
          ) : null}
        </div>

        {cliente.accountPacotes.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {cliente.accountPacotes.map((ap) => (
              <li
                key={ap.id}
                className="rounded-xl border border-border bg-background px-3 py-2.5"
              >
                <p className="truncate text-sm font-medium text-foreground">
                  {labelPacoteComQtd(ap)}
                </p>
                <p className="text-xs text-muted">
                  {formatBRL(Number(ap.pacote.preco))}
                  {ap.quantidade > 1 ? ` ×${ap.quantidade}` : ""} ·{" "}
                  {ORIGEM_LABELS[ap.origem]} · {statusPacoteLabel(ap)}
                  {ap.suspensoPorPlano && !ap.ativo
                    ? " (incluso no plano)"
                    : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Nenhum pacote vinculado a esta conta.
          </p>
        )}
      </section>
    </ModalBase>
  );
}

function ModalPacotes({
  cliente,
  pacotesDisponiveis,
  processando,
  onVincular,
  onDesvincular,
  onFechar,
}: {
  cliente: AccountItem;
  pacotesDisponiveis: PacoteOpcao[];
  processando: boolean;
  onVincular: (pacoteId: string, quantidade?: number) => Promise<void>;
  onDesvincular: (pacoteId: string) => Promise<void>;
  onFechar: () => void;
}) {
  const jaVinculadosAtivos = new Set(
    cliente.accountPacotes.filter((ap) => ap.ativo).map((ap) => ap.pacoteId),
  );
  const opcoes = pacotesDisponiveis.filter((p) => !jaVinculadosAtivos.has(p.id));
  const [pacoteSelecionado, setPacoteSelecionado] = useState(
    opcoes[0]?.id ?? "",
  );
  const [quantidade, setQuantidade] = useState(1);
  const pacoteValido = opcoes.some((p) => p.id === pacoteSelecionado)
    ? pacoteSelecionado
    : (opcoes[0]?.id ?? "");
  const pacoteMeta = opcoes.find((p) => p.id === pacoteValido);
  const aceitaQtd =
    pacoteMeta?.tipo === "UNIDADES" || pacoteMeta?.tipo === "DOMINIO";

  return (
    <ModalBase titulo={`Gerenciar pacotes — ${cliente.nome}`} onFechar={onFechar} wide>
      <section className="mb-5">
        <h4 className="text-sm font-semibold text-foreground">Valor mensal</h4>
        <div className="mt-2">
          <ValorMensalBloco valor={cliente.valorMensal} />
        </div>
      </section>

      <section className="border-t border-border pt-5">
        <h4 className="text-sm font-semibold text-foreground">Vincular pacote</h4>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={pacoteValido}
            onChange={(e) => {
              setPacoteSelecionado(e.target.value);
              setQuantidade(1);
            }}
            className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {opcoes.length === 0 ? (
              <option value="">Nenhum pacote disponível</option>
            ) : (
              opcoes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} ({p.tipo}) — {formatBRL(Number(p.preco))}
                </option>
              ))
            )}
          </select>
          {aceitaQtd ? (
            <input
              type="number"
              min={1}
              max={99}
              value={quantidade}
              onChange={(e) =>
                setQuantidade(Math.max(1, Number(e.target.value) || 1))
              }
              className="w-20 rounded-lg border border-border bg-background px-3 py-2 text-sm"
              aria-label="Quantidade"
            />
          ) : null}
          <button
            type="button"
            disabled={processando || !pacoteValido}
            onClick={() =>
              onVincular(pacoteValido, aceitaQtd ? quantidade : 1)
            }
            className="rounded-lg bg-[#1F5C3F] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {processando ? "..." : "Vincular"}
          </button>
        </div>
      </section>

      <section className="mt-6 border-t border-border pt-5">
        <h4 className="text-sm font-semibold text-foreground">
          Pacotes da conta
        </h4>
        {cliente.accountPacotes.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {cliente.accountPacotes.map((ap) => (
              <li
                key={ap.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {labelPacoteComQtd(ap)}
                  </p>
                  <p className="text-xs text-muted">
                    {formatBRL(Number(ap.pacote.preco))}
                    {ap.quantidade > 1 ? ` ×${ap.quantidade}` : ""} ·{" "}
                    {ORIGEM_LABELS[ap.origem]} · {statusPacoteLabel(ap)}
                    {ap.suspensoPorPlano && !ap.ativo
                      ? " (incluso no plano)"
                      : ""}
                  </p>
                </div>
                {ap.ativo ? (
                  <button
                    type="button"
                    disabled={processando}
                    onClick={() => onDesvincular(ap.pacoteId)}
                    className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium text-red-500 hover:text-red-600 disabled:opacity-60"
                  >
                    Desvincular
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Nenhum pacote vinculado a esta conta.
          </p>
        )}
      </section>
    </ModalBase>
  );
}
