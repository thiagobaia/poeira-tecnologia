"use client";

import { arquivarMeta, excluirMeta, reativarMeta } from "@/actions/tenant/metas";
import {
  MetaCelebracao,
  reaisInteiros,
  textoPrevisao,
  useCelebracaoPendente,
} from "@/components/tenant/metas-caixinha";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { RowMenu } from "@/components/ui/row-menu";
import { formatarData } from "@/lib/format";
import { resolveTenantHref } from "@/lib/tenant-href";
import type {
  MetaCaixinhaResumo,
  MetaHistoricoItem,
} from "@/lib/metas-caixinha";
import { Archive, Target, Trophy } from "lucide-react";
import { MetaProgresso, MetaSemana } from "@/components/tenant/meta-progresso";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

function diasDesde(iso: string, ate: string) {
  return Math.max(
    1,
    Math.ceil((Date.parse(ate) - Date.parse(iso)) / 86_400_000),
  );
}

/** Confirmação antes de apagar uma meta de vez. */
function ExcluirMetaModal({
  nome,
  pendente,
  onConfirm,
  onClose,
}: {
  nome: string;
  pendente: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const tituloId = useId();
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className="w-full max-w-sm rounded-3xl border border-concreto/10 bg-surface p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={tituloId} className="text-xl font-medium tracking-[-0.03em]">
          Excluir “{nome}”?
        </h2>
        <p className="mt-2 text-aco">
          Tem certeza? Essa meta será excluída permanentemente.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            disabled={pendente}
            onClick={onConfirm}
            className="h-12 rounded-full bg-red-600 font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {pendente ? "Excluindo…" : "Excluir meta"}
          </button>
          <button
            type="button"
            disabled={pendente}
            onClick={onClose}
            className="h-11 text-sm text-aco hover:text-foreground"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

function MetaHistoricoLista({
  itens,
  ocupado,
  onReativar,
}: {
  itens: MetaHistoricoItem[];
  ocupado: boolean;
  onReativar: (id: string) => void;
}) {
  return (
    <ul className="panel-linhas">
      {itens.map((m) => {
        const conquistada = Boolean(m.conquistadaEm);
        return (
          <li
            key={m.id}
            className={cn(
              "plataforma-meta-historico flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-5",
              conquistada && "plataforma-meta-historico--conquistada",
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground/[0.06] text-foreground" aria-hidden>
              {conquistada ? <Trophy className="size-5" /> : <Archive className="size-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-foreground">{m.nome}</p>
              <p
                className={cn(
                  "text-sm",
                  conquistada ? "plataforma-texto-sucesso" : "text-aco",
                )}
              >
                {conquistada
                  ? `Conquistada em ${m.diasParaConquistar} ${m.diasParaConquistar === 1 ? "dia" : "dias"}`
                  : `Arquivada${m.arquivadaEm ? ` em ${formatarData(m.arquivadaEm)}` : ""}`}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
              <span className="font-bold tabular-nums text-foreground">
                {reaisInteiros(m.valorTotal)}
              </span>
              {conquistada ? null : (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => onReativar(m.id)}
                  className="btn-suave"
                >
                  Reativar
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function MetasView({
  tenantSlug,
  basePath,
  meta,
  historico,
}: {
  tenantSlug: string;
  basePath: string;
  meta: MetaCaixinhaResumo | null;
  historico: MetaHistoricoItem[];
}) {
  const router = useRouter();
  const nova = resolveTenantHref(basePath, "/metas/nova");
  const [excluir, setExcluir] = useState(false);
  const [celebrarManual, setCelebrar] = useState<boolean | null>(null);
  const [ocupado, startAcao] = useTransition();
  const pendente = useCelebracaoPendente(meta);
  const celebrar = celebrarManual ?? Boolean(pendente);

  function rodar(
    acao: () => Promise<{ success: boolean; message: string }>,
    depois?: () => void,
  ) {
    startAcao(async () => {
      const r = await acao();
      if (r.success) {
        toast.success(r.message);
        depois?.();
        router.refresh();
      } else {
        toast.error(r.message);
      }
    });
  }

  const conquistadas = historico.filter((m) => m.conquistadaEm);
  const arquivadas = historico.filter((m) => !m.conquistadaEm);
  const previsao =
    meta && !meta.conquistadaEm ? textoPrevisao(meta.diasRestantes) : null;

  return (
    <main>
      <PageHeader
        title="Metas"
        actions={
          !meta ? (
            <Button href={nova}>
              Criar meta
            </Button>
          ) : meta.conquistadaEm ? (
            <Button type="button" onClick={() => setCelebrar(true)}>
              Criar próxima meta
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4">
        {meta ? (
          <>
            <MetaProgresso
              tenantSlug={tenantSlug}
              meta={meta}
              acoes={
              <RowMenu
                  itens={[
                    { label: "Editar", disabled: ocupado, href: resolveTenantHref(basePath, "/metas/editar") },
                    {
                      label: meta.conquistadaEm ? "Mover pra concluídas" : "Arquivar",
                      disabled: ocupado,
                      onSelect: () => rodar(() => arquivarMeta(tenantSlug, meta.id)),
                    },
                    {
                      label: "Excluir",
                      destrutivo: true,
                      disabled: ocupado,
                      onSelect: () => setExcluir(true),
                    },
                  ]}
                />
              }
            />
            <MetaSemana tenantSlug={tenantSlug} meta={meta} />
            {previsao && meta.tipo !== "FATURAMENTO" ? <p className="text-center text-[15px] text-aco">{previsao}</p> : null}
          </>
        ) : (
          <Panel>
            <EmptyState
              icone={<Target />}
              titulo="Crie sua primeira meta"
              texto="Cadeira nova, máquina, reforma: diga quanto custa e acompanhe cada atendimento te aproximando dela."
              acao={
                <Button href={nova}>
                  Criar meta
                </Button>
              }
            />
          </Panel>
        )}

        {conquistadas.length > 0 ? (
          <Panel title="Metas concluídas" padded={false}>
            <MetaHistoricoLista
              itens={conquistadas}
              ocupado={ocupado}
              onReativar={(id) => rodar(() => reativarMeta(tenantSlug, id))}
            />
          </Panel>
        ) : null}

        {arquivadas.length > 0 ? (
          <Panel title="Metas arquivadas" padded={false}>
            <MetaHistoricoLista
              itens={arquivadas}
              ocupado={ocupado}
              onReativar={(id) => rodar(() => reativarMeta(tenantSlug, id))}
            />
          </Panel>
        ) : null}
      </div>

      {excluir && meta ? (
        <ExcluirMetaModal
          nome={meta.nome}
          pendente={ocupado}
          onClose={() => setExcluir(false)}
          onConfirm={() =>
            rodar(() => excluirMeta(tenantSlug, meta.id), () => setExcluir(false))
          }
        />
      ) : null}
      {celebrar && meta?.conquistadaEm ? (
        <MetaCelebracao
          tenantSlug={tenantSlug}
          metaId={meta.id}
          nome={meta.nome}
          dias={diasDesde(meta.criadaEm, meta.conquistadaEm)}
          onClose={() => setCelebrar(false)}
          onCriarProxima={() => {
            setCelebrar(false);
            router.push(nova);
          }}
        />
      ) : null}
    </main>
  );
}
