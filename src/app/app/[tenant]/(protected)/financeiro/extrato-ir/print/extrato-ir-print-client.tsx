"use client";

import type { ExtratoIRDados } from "@/actions/tenant/extrato-ir";
import { CATEGORIA_FISCAL_LABELS } from "@/lib/fiscal-categorias";
import { labelRegime } from "@/lib/fiscal/regimes";
import { formatarCpfCnpjExibicao } from "@/lib/document-mask";
import { formatarData, formatarMoeda } from "@/lib/format";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type ExtratoIRPrintClientProps = {
  data: ExtratoIRDados;
};

type LinhaResumo = {
  indicador: string;
  valor: string;
  observacao?: string;
  destaque?: boolean;
};

type LinhaMeta = {
  label: string;
  value: string;
};

const COLORS = {
  text: "#0f172a",
  muted: "#475569",
  soft: "#64748b",
  line: "#e2e8f0",
  zebra: "#f8fafc",
  head: "#f1f5f9",
  expense: "#b91c1c",
};

export function ExtratoIRPrintClient({ data }: ExtratoIRPrintClientProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timer = window.setTimeout(() => window.print(), 400);
    return () => window.clearTimeout(timer);
  }, []);

  if (!mounted) {
    return null;
  }

  const hoje = formatarData(new Date());
  const contribuinteNome = data.negocio.nomeProprietario ?? data.negocio.nome;

  const documentoCnpj = data.negocio.cnpj;
  const documentoCpf = data.negocio.cpf ?? data.negocio.cpfProprietario;
  const documentoValor = documentoCnpj ?? documentoCpf;
  const documentoLabel = documentoCnpj ? "CPF/CNPJ" : documentoCpf ? "CPF/CNPJ" : null;

  const linhasMeta: LinhaMeta[] = [
    ...(documentoLabel && documentoValor
      ? [{ label: documentoLabel, value: formatarCpfCnpjExibicao(documentoValor) }]
      : []),
    { label: "Contribuinte", value: contribuinteNome },
    { label: "Regime", value: labelRegime(data.negocio.regimeTributario) },
    { label: "Período", value: data.periodo.label },
    { label: "Emitido em", value: hoje },
  ];

  const linhasResumo: LinhaResumo[] = [
    {
      indicador: "Receita bruta total",
      valor: formatarMoeda(data.resumo.receitaBruta),
    },
    {
      indicador: "Despesas dedutíveis",
      valor: formatarMoeda(data.resumo.despesasDedutiveis),
    },
    {
      indicador: "Despesas não dedutíveis",
      valor: formatarMoeda(data.resumo.despesasNaoDedutiveis),
    },
    {
      indicador: "Base de cálculo estimada",
      valor: formatarMoeda(data.resumo.baseCalculoEstimada),
    },
    data.resumo.estimativaDisponivel
      ? {
          indicador: "Imposto/DAS estimado",
          valor:
            data.resumo.dasEstimado === null
              ? "—"
              : formatarMoeda(data.resumo.dasEstimado),
          observacao: data.resumo.formulaDasEstimado ?? "",
          destaque: true,
        }
      : {
          indicador: "Imposto/DAS estimado",
          valor: "Indisponível",
          observacao: "Configure os parâmetros fiscais",
          destaque: true,
        },
  ];

  const content = (
    <div
      id="print-root"
      style={{
        background: "#ffffff",
        color: COLORS.text,
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        width: "210mm",
        minHeight: "297mm",
        position: "relative",
        overflow: "hidden",
        margin: "0 auto",
        padding: "20mm 20mm 22mm",
        boxSizing: "border-box",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "20px",
          paddingBottom: "10px",
          borderBottom: `1px solid ${COLORS.line}`,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {data.negocio.logo ? (
              <img
                src={data.negocio.logo}
                alt={`Logo da unidade ${data.negocio.nome}`}
                style={{
                  width: "40px",
                  height: "40px",
                  objectFit: "contain",
                  flex: "0 0 auto",
                }}
              />
            ) : null}

            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: "9px",
                  lineHeight: 1.4,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  fontWeight: 700,
                  color: COLORS.soft,
                }}
              >
                Demonstrativo fiscal
              </p>
              <h1
                style={{
                  margin: "4px 0 0",
                  fontSize: "14px",
                  lineHeight: 1.25,
                  fontWeight: 800,
                  color: COLORS.text,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                }}
              >
                {data.negocio.nome}
              </h1>
            </div>
          </div>
        </div>

        <dl
          style={{
            flex: "0 0 280px",
            width: "280px",
            margin: 0,
            display: "grid",
            gridTemplateColumns: "auto 1fr",
            columnGap: "12px",
            rowGap: "4px",
            alignItems: "baseline",
          }}
        >
          {linhasMeta.map((item) => (
            <MetaRow key={item.label} label={item.label} value={item.value} />
          ))}
        </dl>
      </header>

      <section style={{ marginTop: "12px" }}>
        <p
          style={{
            margin: 0,
            fontSize: "15px",
            lineHeight: 1.3,
            fontWeight: 800,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: COLORS.text,
          }}
        >
          Extrato para IR
        </p>
        <p
          style={{
            margin: "4px 0 0",
            fontSize: "11px",
            lineHeight: 1.5,
            color: COLORS.soft,
          }}
        >
          Demonstrativo fiscal do período para fins contábeis
        </p>
      </section>

      <section style={{ marginTop: "14px" }}>
        <SectionTitle>Resumo fiscal</SectionTitle>
        <table
          className="resumo-table"
          style={{
            width: "100%",
            borderCollapse: "collapse",
            tableLayout: "fixed",
            fontSize: "9px",
          }}
        >
          <thead>
            <tr>
              <SummaryHeaderCell>Indicador</SummaryHeaderCell>
              <SummaryHeaderCell align="right">Valor</SummaryHeaderCell>
              <SummaryHeaderCell>Observação</SummaryHeaderCell>
            </tr>
          </thead>
          <tbody>
            {linhasResumo.map((linha) => (
              <tr
                key={linha.indicador}
                style={{ background: linha.destaque ? COLORS.zebra : "#ffffff" }}
              >
                <SummaryBodyCell>{linha.indicador}</SummaryBodyCell>
                <SummaryBodyCell align="right" value>
                  {linha.valor}
                </SummaryBodyCell>
                <SummaryBodyCell muted>{linha.observacao || ""}</SummaryBodyCell>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={{ marginTop: "14px" }}>
        <SectionTitle>Movimentos</SectionTitle>
        <table
          className="movimentos-table"
          style={{
            width: "100%",
            borderCollapse: "collapse",
            tableLayout: "fixed",
            fontSize: "9px",
          }}
        >
          <colgroup>
            <col style={{ width: "10%" }} />
            <col style={{ width: "33%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "5%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "9%" }} />
          </colgroup>
          <thead>
            <tr>
              <MovementHeaderCell>Data</MovementHeaderCell>
              <MovementHeaderCell>Descrição</MovementHeaderCell>
              <MovementHeaderCell>Tipo</MovementHeaderCell>
              <MovementHeaderCell>NF</MovementHeaderCell>
              <MovementHeaderCell>CNPJ/CPF</MovementHeaderCell>
              <MovementHeaderCell align="right">Valor</MovementHeaderCell>
              <MovementHeaderCell>Dedutível</MovementHeaderCell>
            </tr>
          </thead>
          <tbody>
            {data.movimentos.length === 0 ? (
              <tr>
                <MovementBodyCell colSpan={7} align="center" muted>
                  Nenhum movimento no período selecionado.
                </MovementBodyCell>
              </tr>
            ) : (
              data.movimentos.map((item, idx) => {
                const isDespesa = item.tipo === "DESPESA";
                const documentoMovimento = item.cnpjFornecedor ?? item.cpfPrestador;
                const valorTexto = formatarMoeda(item.valor);
                const valorFormatado = isDespesa ? `-${valorTexto}` : valorTexto;

                return (
                  <tr
                    key={item.id}
                    style={{ background: idx % 2 === 1 ? COLORS.zebra : "#ffffff" }}
                  >
                    <MovementBodyCell dataColumn className="mov-date">
                      {item.data}
                    </MovementBodyCell>
                    <MovementBodyCell wrapText>{item.descricao}</MovementBodyCell>
                    <MovementBodyCell>
                      {CATEGORIA_FISCAL_LABELS[item.categoriaFiscal]}
                    </MovementBodyCell>
                    <MovementBodyCell>{item.numeroNF ?? "—"}</MovementBodyCell>
                    <MovementBodyCell>
                      {documentoMovimento
                        ? formatarCpfCnpjExibicao(documentoMovimento)
                        : "—"}
                    </MovementBodyCell>
                    <MovementBodyCell
                      align="right"
                      noWrap
                      style={{
                        fontWeight: 600,
                        color: isDespesa ? COLORS.expense : COLORS.text,
                      }}
                    >
                      {valorFormatado}
                    </MovementBodyCell>
                    <MovementBodyCell noWrap>{item.dedutivel ? "Sim" : "Não"}</MovementBodyCell>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      <footer
        style={{
          marginTop: "14px",
          paddingTop: "8px",
          borderTop: `1px solid ${COLORS.line}`,
          fontSize: "10px",
          lineHeight: 1.5,
          color: COLORS.soft,
        }}
      >
        <p style={{ margin: 0 }}>
          Documento gerado pelo sistema para fins contábeis. Valores estimados —
          consulte seu contador.
        </p>
      </footer>
    </div>
  );

  return createPortal(
    <>
      <style>{`
        @media print {
          #print-root {
            width: 210mm !important;
            min-height: auto !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #print-root * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #print-root table thead {
            display: table-header-group !important;
          }
          #print-root table.movimentos-table,
          #print-root table.resumo-table {
            font-size: 9px !important;
          }
          #print-root table.movimentos-table th,
          #print-root table.resumo-table th {
            font-size: 8.5px !important;
          }
          #print-root tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          #print-root td.mov-date {
            white-space: nowrap !important;
          }
        }
        @media screen {
          body {
            background: #e5e7eb !important;
          }
          #print-root {
            box-shadow: 0 4px 24px rgba(0, 0, 0, 0.18), 0 1px 4px rgba(0, 0, 0, 0.1);
          }
        }
      `}</style>
      {content}
    </>,
    document.body,
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p
      style={{
        margin: "0 0 5px",
        fontSize: "10px",
        lineHeight: 1.25,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        color: COLORS.muted,
        fontWeight: 700,
      }}
    >
      {children}
    </p>
  );
}

function MetaRow({ label, value }: LinhaMeta) {
  return (
    <>
      <dt
        style={{
          margin: 0,
          fontSize: "9px",
          lineHeight: 1.35,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          color: COLORS.soft,
          fontWeight: 700,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </dt>
      <dd
        style={{
          margin: 0,
          fontSize: "11px",
          lineHeight: 1.45,
          color: COLORS.text,
          fontWeight: 600,
          textAlign: "right",
          wordBreak: "break-word",
        }}
      >
        {value}
      </dd>
    </>
  );
}

function SummaryHeaderCell({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      style={{
        padding: "5px 8px",
        borderBottom: `1px solid ${COLORS.line}`,
        borderTop: `1px solid ${COLORS.line}`,
        textAlign: align,
        background: "#ffffff",
        color: COLORS.muted,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        fontSize: "8.5px",
        fontWeight: 700,
        lineHeight: 1.25,
        verticalAlign: "top",
      }}
    >
      {children}
    </th>
  );
}

function SummaryBodyCell({
  children,
  align = "left",
  value = false,
  muted = false,
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
  value?: boolean;
  muted?: boolean;
}) {
  return (
    <td
      style={{
        padding: "5px 8px",
        borderBottom: `1px solid ${COLORS.line}`,
        textAlign: align,
        color: muted ? COLORS.soft : COLORS.text,
        fontWeight: value ? 600 : 500,
        lineHeight: 1.25,
        verticalAlign: "top",
        whiteSpace: align === "right" ? "nowrap" : "normal",
        overflowWrap: align === "right" ? undefined : "break-word",
      }}
    >
      {children}
    </td>
  );
}

function MovementHeaderCell({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      style={{
        padding: "5px 8px",
        borderBottom: `1px solid ${COLORS.line}`,
        textAlign: align,
        background: COLORS.head,
        color: COLORS.muted,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        fontSize: "8.5px",
        fontWeight: 700,
        lineHeight: 1.25,
        verticalAlign: "top",
      }}
    >
      {children}
    </th>
  );
}

function MovementBodyCell({
  children,
  align = "left",
  noWrap = false,
  dataColumn = false,
  wrapText = false,
  muted = false,
  colSpan,
  className,
  style,
}: {
  children: React.ReactNode;
  align?: "left" | "right" | "center";
  noWrap?: boolean;
  dataColumn?: boolean;
  wrapText?: boolean;
  muted?: boolean;
  colSpan?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <td
      colSpan={colSpan}
      className={className}
      style={{
        padding: "5px 8px",
        borderBottom: `1px solid ${COLORS.line}`,
        textAlign: align,
        color: muted ? COLORS.soft : COLORS.text,
        verticalAlign: "top",
        whiteSpace: dataColumn || noWrap ? "nowrap" : "normal",
        overflowWrap: wrapText ? "break-word" : undefined,
        lineHeight: 1.25,
        fontSize: "9px",
        ...style,
      }}
    >
      {children}
    </td>
  );
}
