"use client";

import {
  buscarDadosExtratoIR,
  type ExtratoIRDados,
} from "@/actions/tenant/extrato-ir";
import styles from "@/components/tenant/financeiro.module.css";
import { Button } from "@/components/ui/button";
import {
  PremiumPagination,
  usePremiumPagination,
} from "@/components/ui/premium-pagination";
import {
  CATEGORIA_FISCAL_LABELS,
  CATEGORIAS_FISCAIS_FILTRO,
  filtroIncluiCategoria,
} from "@/lib/fiscal-categorias";
import { formatarCpfCnpjExibicao } from "@/lib/document-mask";
import { formatarMoeda } from "@/lib/format";
import { getTenantAppPath } from "@/lib/tenant-app-path";
import { cn } from "@/lib/cn";
import { KpiFaixa } from "@/components/ui/kpi-faixa";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { FileDown } from "lucide-react";
import { useCallback, useState, useTransition } from "react";

type ExtratoIRViewProps = {
  tenantSlug: string;
  dadosIniciais: ExtratoIRDados;
  anosDisponiveis: number[];
};

export function ExtratoIRView({
  tenantSlug,
  dadosIniciais,
  anosDisponiveis,
}: ExtratoIRViewProps) {
  const [dados, setDados] = useState(dadosIniciais);
  const [ano, setAno] = useState(dadosIniciais.periodo.ano);
  const [mes, setMes] = useState<number | "">(dadosIniciais.periodo.mes ?? "");
  const [filtroCategoria, setFiltroCategoria] = useState("TODAS");
  const [itensPorPagina, setItensPorPagina] = useState(10);
  const [loading, startLoading] = useTransition();

  const loadDados = useCallback(
    (novoAno: number, novoMes: number | "") => {
      startLoading(async () => {
        const result = await buscarDadosExtratoIR(
          tenantSlug,
          novoAno,
          novoMes === "" ? null : novoMes,
        );
        setDados(result);
      });
    },
    [tenantSlug],
  );

  const movimentosFiltrados = dados.movimentos.filter((item) =>
    filtroIncluiCategoria(filtroCategoria, item.categoriaFiscal),
  );

  const paginacao = usePremiumPagination(movimentosFiltrados, itensPorPagina);

  function handleFiltroCategoriaChange(value: string) {
    setFiltroCategoria(value);
    paginacao.setPage(1);
  }

  const documentoNegocio =
    dados.negocio.cnpj ?? dados.negocio.cpf ?? dados.negocio.cpfProprietario;

  function handleExportarPdf() {
    const params = new URLSearchParams({ ano: String(ano) });
    if (mes !== "") {
      params.set("mes", String(mes));
    }
    const url = `${getTenantAppPath(tenantSlug, "/financeiro/extrato-ir/print")}?${params.toString()}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className={styles.financeiroRoot}>
      <PageHeader
        voltar={{ href: getTenantAppPath(tenantSlug, "/financeiro"), label: "Voltar ao financeiro" }}
        title="Extrato para IR"
        actions={
          <Button type="button" variant="secondary" onClick={handleExportarPdf} className="gap-2">
            <FileDown className="h-4 w-4" />
            Exportar PDF
          </Button>
        }
      />

      <Panel className="mb-6">
        <div className="flex flex-wrap gap-3">
          <div className="space-y-2">
            <label htmlFor="ano" className="block text-sm font-medium text-concreto">
              Ano
            </label>
            <select
              id="ano"
              value={ano}
              onChange={(event) => {
                const novoAno = Number(event.target.value);
                setAno(novoAno);
                loadDados(novoAno, mes);
              }}
              className="rounded-xl border border-concreto/12 bg-surface px-4 py-3 text-base text-foreground outline-none focus:border-luz-servico/50"
            >
              {anosDisponiveis.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="mes" className="block text-sm font-medium text-concreto">
              Período
            </label>
            <select
              id="mes"
              value={mes}
              onChange={(event) => {
                const value = event.target.value;
                const novoMes = value === "" ? "" : Number(value);
                setMes(novoMes);
                loadDados(ano, novoMes);
              }}
              className="rounded-xl border border-concreto/12 bg-surface px-4 py-3 text-base text-foreground outline-none focus:border-luz-servico/50"
            >
              <option value="">Ano completo</option>
              {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => (
                <option key={item} value={item}>
                  {String(item).padStart(2, "0")}/{ano}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Panel>

      {loading ? (
        <Panel>
          <p className="py-6 text-center text-sm text-aco">Carregando extrato...</p>
        </Panel>
      ) : (
        <div className="space-y-6">
          <KpiFaixa
            itens={[
              { rotulo: "Receita bruta", valor: moedaOuTraco(dados.resumo.receitaBruta) },
              { rotulo: "Dedutíveis", valor: moedaOuTraco(dados.resumo.despesasDedutiveis) },
              { rotulo: "Não dedutíveis", valor: moedaOuTraco(dados.resumo.despesasNaoDedutiveis) },
              { rotulo: "Base de cálculo", valor: moedaOuTraco(dados.resumo.baseCalculoEstimada) },
              {
                rotulo: "DAS estimado",
                valor: moedaOuTraco(dados.resumo.dasEstimado),
                apoio:
                  dados.resumo.dasEstimado === null && dados.resumo.estimativaDisponivel === false
                    ? "Configure seus parâmetros fiscais."
                    : "Valores estimados. Consulte seu contador.",
              },
            ]}
          />

          <Panel title="Movimentos" padded={false}>
          <div className="flex flex-wrap gap-2 border-b border-border px-5 py-4">
            {CATEGORIAS_FISCAIS_FILTRO.map((item) => (
              <button
                key={item.value}
                type="button"
                className={cn(
                  styles.filterPill,
                  filtroCategoria === item.value && styles.filterPillActive,
                )}
                onClick={() => handleFiltroCategoriaChange(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-concreto/[0.03] text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">NF</th>
                  <th className="px-4 py-3">CNPJ/CPF</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3">Dedutível</th>
                </tr>
              </thead>
              <tbody>
                {movimentosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-aco">
                      Nenhum movimento neste filtro.
                    </td>
                  </tr>
                ) : (
                  paginacao.paginatedItems.map((item) => (
                    <tr key={item.id} className="border-t border-border">
                      <td className="px-4 py-3 text-foreground">{item.data}</td>
                      <td className="px-4 py-3 text-foreground">{item.descricao}</td>
                      <td className="px-4 py-3 text-aco">
                        {CATEGORIA_FISCAL_LABELS[item.categoriaFiscal]}
                      </td>
                      <td className="px-4 py-3 text-aco">{item.numeroNF ?? "—"}</td>
                      <td className="px-4 py-3 text-aco">
                        {formatarCpfCnpjExibicao(
                          item.cnpjFornecedor ?? item.cpfPrestador,
                        )}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-medium",
                          item.tipo === "RECEITA" ? "text-[var(--fin-receita)]" : "text-[var(--fin-despesa)]",
                        )}
                      >
                        {item.tipo === "DESPESA" ? "−" : ""}
                        {formatarMoeda(item.valor)}
                      </td>
                      <td className="px-4 py-3 text-aco">
                        {item.dedutivel ? "Sim" : "Não"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {movimentosFiltrados.length > 0 ? (
            <div className="flex flex-col gap-4 border-t border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="itens-por-pagina"
                  className="text-sm text-muted"
                >
                  Itens por página
                </label>
                <select
                  id="itens-por-pagina"
                  value={itensPorPagina}
                  onChange={(event) =>
                    setItensPorPagina(Number(event.target.value))
                  }
                  className="rounded-xl border border-concreto/12 bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-luz-servico/50"
                >
                  {[10, 20, 50, 100].map((opcao) => (
                    <option key={opcao} value={opcao}>
                      {opcao}
                    </option>
                  ))}
                </select>
              </div>
              <PremiumPagination
                page={paginacao.page}
                totalPages={paginacao.totalPages}
                totalItems={paginacao.totalItems}
                onPrevious={paginacao.goToPrevious}
                onNext={paginacao.goToNext}
              />
            </div>
          ) : null}

          <p className="border-t border-border px-5 py-3 text-xs text-muted">
            {dados.negocio.nome}
            {documentoNegocio
              ? ` — ${formatarCpfCnpjExibicao(documentoNegocio)}`
              : ""}{" "}
            · Período: {dados.periodo.label}
          </p>
          </Panel>
        </div>
      )}
    </div>
  );
}

/** Valor em reais ou "—" quando não há estimativa. */
function moedaOuTraco(valor: number | null) {
  return valor === null ? "—" : formatarMoeda(valor);
}
