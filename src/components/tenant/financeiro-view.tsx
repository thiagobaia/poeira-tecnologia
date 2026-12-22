"use client";

import {
  buscarDadosFinanceiros,
  type MovimentoFinanceiroItem,
} from "@/actions/tenant/financeiro";
import { FinanceiroMeiAlerta } from "@/components/tenant/financeiro-mei-alerta";
import { FinanceiroChart } from "@/components/tenant/financeiro-chart";
import { FinanceiroChartDespesas } from "@/components/tenant/financeiro-chart-despesas";
import { FinanceiroContasRecorrentes } from "@/components/tenant/financeiro-contas-recorrentes";
import { FinanceiroLancamentoModal } from "@/components/tenant/financeiro-lancamento-modal";
import { FinanceiroMovimentosTable } from "@/components/tenant/financeiro-movimentos-table";
import { FinanceiroRankingTable } from "@/components/tenant/financeiro-ranking-table";
import { FinanceiroSobrou } from "@/components/tenant/financeiro-sobrou";
import { FinanceiroUltimas } from "@/components/tenant/financeiro-ultimas";
import { FinanceiroOrigem } from "@/components/tenant/financeiro-resumo-cards";
import { FinanceiroResumoTexto } from "@/components/tenant/financeiro-resumo-texto";
import styles from "@/components/tenant/financeiro.module.css";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { Panel } from "@/components/ui/panel";
import type { FiltroPeriodo, FiltroPeriodoTipo } from "@/lib/financeiro-periodo";
import { resolveTenantHrefFromBrowser } from "@/lib/tenant-href";
import { FileText, Plus } from "lucide-react";
import { useCallback, useEffect, useState, useTransition, type ReactNode } from "react";

export type FinanceiroViewSecao = "resumo" | "movimentacoes" | "todo";

type FinanceiroViewProps = {
  tenantSlug: string;
  profissionais: Array<{ value: string; label: string }>;
  nicho?: string | null;
  /**
   * Divide o conteúdo em seções (usado pelas abas do Financeiro):
   * - "resumo": KPIs, gráficos, ranking (default histórico = "todo")
   * - "movimentacoes": tabela de movimentos + contas recorrentes
   * - "todo": renderiza tudo (comportamento anterior)
   */
  secao?: FinanceiroViewSecao;
  /** Abas do Financeiro, logo abaixo do título. */
  abas?: ReactNode;
};

type DadosFinanceiros = Awaited<ReturnType<typeof buscarDadosFinanceiros>>;

export function FinanceiroView({
  tenantSlug,
  profissionais,
  nicho,
  secao = "todo",
  abas,
}: FinanceiroViewProps) {
  const [filtroTipo, setFiltroTipo] = useState<FiltroPeriodoTipo>("mes-atual");
  const [customInicio, setCustomInicio] = useState("");
  const [customFim, setCustomFim] = useState("");
  const [dados, setDados] = useState<DadosFinanceiros | null>(null);
  const [modalAberto, setModalAberto] = useState(false);
  const [tipoNovo, setTipoNovo] = useState<"RECEITA" | "DESPESA" | undefined>();
  const [movimentoEdicao, setMovimentoEdicao] =
    useState<MovimentoFinanceiroItem | null>(null);
  const [loading, startLoading] = useTransition();

  const buildFiltro = useCallback((): FiltroPeriodo => {
    if (filtroTipo === "custom") {
      return { tipo: "custom", inicio: customInicio, fim: customFim };
    }

    return { tipo: filtroTipo };
  }, [filtroTipo, customInicio, customFim]);

  const loadDados = useCallback(() => {
    const filtro = buildFiltro();

    if (filtro.tipo === "custom" && (!filtro.inicio || !filtro.fim)) {
      return;
    }

    startLoading(async () => {
      const result = await buscarDadosFinanceiros(tenantSlug, filtro);
      setDados(result);
    });
  }, [tenantSlug, buildFiltro]);

  useEffect(() => {
    loadDados();
  }, [loadDados]);

  function handleEditar(movimento: MovimentoFinanceiroItem) {
    setMovimentoEdicao(movimento);
    setModalAberto(true);
  }

  function handleNovo(tipo?: "RECEITA" | "DESPESA") {
    setMovimentoEdicao(null);
    setTipoNovo(tipo);
    setModalAberto(true);
  }

  return (
    <div className={styles.financeiroRoot}>
      <header>
        <PageHeader
          title="Financeiro"
          actions={
            <>
              <Button
                type="button"
                variant="secondary"
                href={resolveTenantHrefFromBrowser("/financeiro/extrato-ir")}
                className="shrink-0 gap-2"
              >
                <FileText className="h-4 w-4" />
                Extrato para IR
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleNovo("DESPESA")}
                className="shrink-0 gap-2"
              >
                <Plus className="h-4 w-4" />
                Lançar despesa
              </Button>
              <Button type="button" onClick={() => handleNovo()} className="shrink-0 gap-2">
                <Plus className="h-4 w-4" />
                Novo lançamento
              </Button>
            </>
          }
          tabs={
            <div className="flex flex-wrap items-center justify-between gap-3">
              {abas}
        <div role="group" aria-label="Período" className="painel-abas flex max-w-full overflow-x-auto [scrollbar-width:none]">
          {(
            [
              ["mes-atual", "Este mês"],
              ["mes-anterior", "Mês passado"],
              ["custom", "Escolher datas"],
            ] as Array<[FiltroPeriodoTipo, string]>
          ).map(([tipo, label]) => (
            <button
              key={tipo}
              type="button"
              aria-pressed={filtroTipo === tipo}
              className="painel-aba whitespace-nowrap"
              onClick={() => setFiltroTipo(tipo)}
            >
              {label}
            </button>
          ))}
        </div>
            </div>
          }
        />

      </header>

      {filtroTipo === "custom" ? (
        <div className="mb-4 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <FormDate
            id="customInicio"
            label="De"
            value={customInicio}
            onChange={setCustomInicio}
          />
          <FormDate
            id="customFim"
            label="Até"
            value={customFim}
            onChange={setCustomFim}
          />
          <div className="flex items-end">
            <Button
              type="button"
              variant="secondary"
              className="rounded-xl"
              onClick={loadDados}
              disabled={!customInicio || !customFim}
            >
              Aplicar
            </Button>
          </div>
        </div>
      ) : null}

      {loading || !dados ? (
        <div className="grid animate-pulse gap-4" aria-busy="true" aria-label="Carregando">
          <div className="cartao h-96" />
          <div className="cartao h-56" />
        </div>
      ) : (
        <div className="grid gap-4">
          {secao !== "movimentacoes" ? (
            <>
              <FinanceiroSobrou
                tenantSlug={tenantSlug}
                rotuloPeriodo={dados.periodo.label}
                mesAtual={filtroTipo === "mes-atual"}
                receita={dados.resumo.receita}
                comissoes={dados.resumo.totalComissoes}
                despesas={dados.resumo.despesa}
                comparacao={dados.resumo.comparacaoLucroLiquido.texto}
                contasFixasAtivas={dados.contasRecorrentes.filter((c) => c.ativo).length}
                atendimentos={dados.resumo.clientesAtendidos}
                ticketMedio={dados.resumo.ticketMedio}
                movimentos={dados.movimentos}
                onAtualizar={loadDados}
              />
              <FinanceiroMeiAlerta alerta={dados.alertaMEI} />
              <div className="grid gap-4 lg:grid-cols-12">
                <FinanceiroChart dados={dados.grafico} className="lg:col-span-7" />
                <FinanceiroUltimas movimentos={dados.movimentos} href={resolveTenantHrefFromBrowser("/financeiro?tab=movimentacoes")} className="lg:col-span-5" />
              </div>
              <div className="grid gap-4 lg:grid-cols-12">
                <FinanceiroRankingTable ranking={dados.ranking} nicho={nicho} className="lg:col-span-7" />
                <FinanceiroOrigem
                  servicos={dados.resumo.receitaServicos}
                  produtos={dados.resumo.receitaProdutos}
                  planos={dados.resumo.receitaPlanos}
                  className="lg:col-span-5"
                />
              </div>
              <div className={dados.despesasPorGrupo.length > 0 ? "grid gap-4 lg:grid-cols-2" : "grid"}>
                <FinanceiroChartDespesas dados={dados.despesasPorGrupo} />
                <FinanceiroResumoTexto texto={dados.resumoTexto} />
              </div>
            </>
          ) : null}

          {secao !== "resumo" ? (
            <>
              <Panel title={`Movimentos de ${dados.periodo.label}`}>
                <FinanceiroMovimentosTable
                  tenantSlug={tenantSlug}
                  movimentos={dados.movimentos}
                  onEditar={handleEditar}
                />
              </Panel>

              <FinanceiroContasRecorrentes
                tenantSlug={tenantSlug}
                contas={dados.contasRecorrentes}
                onSaved={loadDados}
              />
            </>
          ) : null}

        </div>
      )}

      {modalAberto ? (
        <FinanceiroLancamentoModal
          tenantSlug={tenantSlug}
          profissionais={profissionais}
          movimento={movimentoEdicao ?? undefined}
          tipoInicial={tipoNovo}
          onClose={() => {
            setModalAberto(false);
            setMovimentoEdicao(null);
          }}
          onSaved={loadDados}
        />
      ) : null}
    </div>
  );
}

function FormDate({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="block text-base font-medium tracking-wide text-concreto"
      >
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={PANEL_INPUT_CLASS}
      />
    </div>
  );
}
