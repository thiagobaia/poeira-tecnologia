"use client";

import { Panel } from "@/components/ui/panel";

import { ClienteAvatar } from "@/components/tenant/cliente-avatar";
import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import { resolveTenantHref } from "@/lib/tenant-href";
import { ClienteRecorrenciaBadge } from "@/components/tenant/cliente-recorrencia-badge";
import { TenantFilterPill } from "@/components/tenant/tenant-filter-pill";
import { Badge } from "@/components/ui/badge";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { PremiumCard } from "@/components/ui/premium-card";
import { PremiumPagination } from "@/components/ui/premium-pagination";
import {
  PremiumEmptyState,
  PremiumTableShell,
  PREMIUM_TABLE_ACTIONS_COL,
} from "@/components/ui/premium-table";
import { resolverClienteRecorrenciaStatus } from "@/lib/cliente-recorrencia-status";
import { CLIENTES_CONFIG, mensagemClienteSumido } from "@/lib/clientes-config";
import type { ClienteListItem } from "@/lib/clientes-listagem-shared";
import { buildClientesListagemUrl } from "@/lib/clientes-listagem-shared";
import {
  CLIENTE_SEGMENTO_LABELS,
  ORIGEM_CADASTRO_LABELS,
  type ClienteSegmento,
} from "@/lib/clientes-segmentacao";
import { isNichoEstetica } from "@/lib/nicho";
import { formatarData } from "@/lib/format";
import { formatarTelefoneExibicao } from "@/lib/phone-mask";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";

type ClientesViewProps = {
  tenantSlug: string;
  basePath: string;
  clientesPath: string;
  segmento: ClienteSegmento;
  busca: string;
  page: number;
  totalPages: number;
  totalItems: number;
  clientes: ClienteListItem[];
  nicho?: string | null;
  /** Limite de "sumido" do nicho (padroes-nicho). */
  diasSumido: number;
};

export function ClientesView({
  tenantSlug,
  basePath,
  clientesPath,
  segmento,
  busca,
  page,
  totalPages,
  totalItems,
  clientes,
  nicho,
  diasSumido,
}: ClientesViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const mostraNotificar =
    segmento === "sumidos" || segmento === "nao-voltaram";
  const [buscaLocal, setBuscaLocal] = useState(busca);

  // Busca mudou pela URL: o campo acompanha.
  const [buscaVista, setBuscaVista] = useState(busca);
  if (busca !== buscaVista) {
    setBuscaVista(busca);
    setBuscaLocal(busca);
  }

  const navigate = useCallback(
    (params: { aba?: ClienteSegmento; q?: string; page?: number }) => {
      const href = buildClientesListagemUrl(clientesPath, {
        aba: params.aba ?? segmento,
        q: params.q ?? busca,
        page: params.page ?? 1,
      });

      startTransition(() => {
        router.push(href);
      });
    },
    [busca, clientesPath, router, segmento],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (buscaLocal.trim() === busca.trim()) {
        return;
      }

      navigate({ q: buscaLocal, page: 1 });
    }, 300);

    return () => clearTimeout(timer);
  }, [busca, buscaLocal, navigate]);

  const visitasPeriodoLabel = `nos últimos ${CLIENTES_CONFIG.MESES_MELHORES_CLIENTES} meses`;

  const { abrir, abrindo } = useAbrirConversa(tenantSlug);
  const ficha = (id: string) => resolveTenantHref(basePath, `/clientes/${id}`);
  const chamarDeVolta = (cliente: ClienteListItem) => (
    <button
      type="button"
      disabled={abrindo}
      onClick={(event) => {
        event.stopPropagation();
        void abrir({ clienteId: cliente.id }, mensagemClienteSumido(nicho, cliente.nome));
      }}
      className="btn-suave inline-flex items-center gap-2 whitespace-nowrap"
    >
      <MessageCircle className="size-4" aria-hidden />
      Chamar de volta
    </button>
  );

  function renderClienteIdentidade(cliente: ClienteListItem) {
    return (
      <div className="flex min-w-0 items-center gap-3">
        <ClienteAvatar nome={cliente.nome} size="sm" />
        <div className="min-w-0">
          <Link href={ficha(cliente.id)} onClick={(e) => e.stopPropagation()} className="block truncate font-medium text-foreground">
            {cliente.nome}
          </Link>
          <p className="mt-0.5 truncate text-sm tabular-nums text-muted">
            {formatarTelefoneExibicao(cliente.telefone)}
          </p>
        </div>
      </div>
    );
  }

  function renderClienteCard(cliente: ClienteListItem) {
    const status = resolverClienteRecorrenciaStatus(cliente, segmento, diasSumido);

    return (
      <PremiumCard
        key={cliente.id}
        context="clientes"
        padding="sm"
        interactive
        hoverable
        onClick={() => router.push(ficha(cliente.id))}
      >
        <div className="flex items-start gap-3">
          <ClienteAvatar nome={cliente.nome} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold text-foreground">{cliente.nome}</p>
              <ClienteRecorrenciaBadge status={status} />
            </div>
            <p className="mt-1 text-sm tabular-nums text-muted">
              {formatarTelefoneExibicao(cliente.telefone)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-lg tabular-nums text-foreground">
                {cliente.totalVisitas}
                <span className="ml-1 text-sm font-medium text-muted">visitas</span>
              </span>
              {segmento === "melhores" ? (
                <span
                  className="text-sm font-semibold tabular-nums"
                  style={{ color: "var(--accent-clientes)" }}
                >
                  {cliente.visitasNoPeriodo ?? 0} {visitasPeriodoLabel}
                </span>
              ) : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>
                Última:{" "}
                {cliente.ultimaVisita
                  ? formatarData(new Date(cliente.ultimaVisita))
                  : "—"}
              </span>
              <Badge variant="neutral">
                {ORIGEM_CADASTRO_LABELS[cliente.criadoPor]}
              </Badge>
            </div>
          </div>
        </div>
        {mostraNotificar ? (
          <div className="mt-3 border-t border-border pt-3">
            {chamarDeVolta(cliente)}
          </div>
        ) : null}
      </PremiumCard>
    );
  }

  return (
    <>
      <Panel padded={false}>
      <div className="flex flex-col gap-4 border-b border-border px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CLIENTE_SEGMENTO_LABELS) as ClienteSegmento[]).map(
            (key) => (
              <TenantFilterPill
                key={key}
                active={segmento === key}
                onClick={() => navigate({ aba: key, page: 1 })}
              >
                {CLIENTE_SEGMENTO_LABELS[key]}
              </TenantFilterPill>
            ),
          )}
        </div>

        <div className="w-full max-w-sm">
          <label
            htmlFor="buscaCliente"
            className="sr-only"
          >
            Buscar cliente
          </label>
          <input
            id="buscaCliente"
            type="search"
            value={buscaLocal}
            onChange={(event) => setBuscaLocal(event.target.value)}
            placeholder="Buscar por nome ou telefone..."
            className={PANEL_INPUT_CLASS}
          />
        </div>
      </div>

      {isPending ? (
        <PremiumEmptyState>
          <p className="text-muted">Carregando clientes...</p>
        </PremiumEmptyState>
      ) : clientes.length === 0 ? (
        <PremiumEmptyState>
          <p className="text-muted">
            {isNichoEstetica(nicho)
              ? "Nenhuma cliente encontrada."
              : "Nenhum cliente encontrado."}
          </p>
        </PremiumEmptyState>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {clientes.map((cliente) => renderClienteCard(cliente))}
          </div>

          <div className="hidden md:block">
            <PremiumTableShell context="clientes">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th className="text-right">Visitas</th>
                  <th>Status</th>
                  {segmento === "melhores" ? (
                    <th>
                      Últimos {CLIENTES_CONFIG.MESES_MELHORES_CLIENTES} meses
                    </th>
                  ) : null}
                  <th>Última visita</th>
                  <th>Origem</th>
                  {mostraNotificar ? (
                    <th className={PREMIUM_TABLE_ACTIONS_COL}>Ações</th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {clientes.map((cliente) => {
                  const status = resolverClienteRecorrenciaStatus(
                    cliente,
                    segmento,
                    diasSumido,
                  );

                  return (
                    <tr
                      key={cliente.id}
                      className="cursor-pointer "
                      onClick={() => router.push(ficha(cliente.id))}
                    >
                      <td>{renderClienteIdentidade(cliente)}</td>
                      <td className="text-right">
                        <span className="text-lg tabular-nums text-foreground">
                          {cliente.totalVisitas}
                        </span>
                      </td>
                      <td>
                        <ClienteRecorrenciaBadge status={status} />
                      </td>
                      {segmento === "melhores" ? (
                        <td
                          className="font-semibold tabular-nums"
                          style={{ color: "var(--accent-clientes)" }}
                        >
                          {cliente.visitasNoPeriodo ?? 0}
                        </td>
                      ) : null}
                      <td className="whitespace-nowrap text-muted">
                        {cliente.ultimaVisita
                          ? formatarData(new Date(cliente.ultimaVisita))
                          : "—"}
                      </td>
                      <td>
                        <Badge variant="neutral">
                          {ORIGEM_CADASTRO_LABELS[cliente.criadoPor]}
                        </Badge>
                      </td>
                      {mostraNotificar ? (
                        <td className={PREMIUM_TABLE_ACTIONS_COL}>
                          {chamarDeVolta(cliente)}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </PremiumTableShell>
          </div>

          <PremiumPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            onPrevious={() => navigate({ page: Math.max(1, page - 1) })}
            onNext={() => navigate({ page: Math.min(totalPages, page + 1) })}
          />
        </>
      )}

      </Panel>

    </>
  );
}
