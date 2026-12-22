"use client";

import type { ComercialRelatoriosData } from "@/lib/comercial-relatorios";
import { useEffect, useMemo } from "react";

/**
 * PDF premium do módulo Comercial — HTML A4 com auto `window.print()` +
 * botão "Imprimir/Salvar PDF". Renderizado fora do StaffPanelShell (rota
 * irmã do route group `(painel)`), sem portal — conteúdo sempre visível.
 */

const CORAL = "#C45C3A";
const AZUL = "#1F5C3F";
const INK = "#0F172A";
const TEXT_MUTED = "#475569";
const TEXT_LABEL = "#64748B";
const BORDER = "#E2E8F0";
const BG_SUBTLE = "#F8FAFC";

const CORES_STATUS: Record<string, string> = {
  APROVADA: "#22C55E",
  EM_REVISAO: "#D4A04E",
  RASCUNHO: "#94A3B8",
  REVISAO_SOLICITADA: CORAL,
  CANCELADA: "#EF4444",
};

type Props = {
  data: ComercialRelatoriosData;
  geradoPor: string;
  planosTotalAtivos: number;
  ticketMedio90d: number;
  totalConversoes90d: number;
};

function formatBR(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor);
}

function truncar(s: string, n: number): string {
  if (!s) return "";
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

function KMark({
  x = 0,
  y = 0,
  size = 14,
}: {
  x?: number;
  y?: number;
  size?: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        top: y,
        right: x,
        width: size + 6,
        height: size + 6,
        borderRadius: 999,
        border: `1.5px solid ${CORAL}`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "var(--font-fraunces), serif",
        color: CORAL,
        fontWeight: 600,
        fontSize: size,
        lineHeight: 1,
      }}
      aria-hidden
    >
      {"Poeira Tecnologia".charAt(0)}
    </div>
  );
}

function PageFooter({ pagina, total }: { pagina: number; total: number }) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 12,
        left: "24mm",
        right: "24mm",
        display: "flex",
        justifyContent: "space-between",
        fontSize: 9,
        color: TEXT_LABEL,
        fontFamily: "Inter, sans-serif",
        letterSpacing: 0.4,
      }}
    >
      <span>Poeira Tecnologia · Confidencial</span>
      <span>
        {pagina} / {total}
      </span>
    </div>
  );
}

function DonutSVG({
  items,
  size = 220,
}: {
  items: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (total === 0) {
    return (
      <div style={{ color: TEXT_LABEL, fontSize: 12, padding: 24 }}>
        Sem dados no período.
      </div>
    );
  }
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 12;
  const r = R * 0.62;
  let ang = -Math.PI / 2;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
    >
      {items.map((it, i) => {
        const slice = (it.value / total) * 2 * Math.PI;
        const large = slice > Math.PI ? 1 : 0;
        const x1o = cx + R * Math.cos(ang);
        const y1o = cy + R * Math.sin(ang);
        const x2o = cx + R * Math.cos(ang + slice);
        const y2o = cy + R * Math.sin(ang + slice);
        const x1i = cx + r * Math.cos(ang + slice);
        const y1i = cy + r * Math.sin(ang + slice);
        const x2i = cx + r * Math.cos(ang);
        const y2i = cy + r * Math.sin(ang);
        const d = `M ${x1o} ${y1o} A ${R} ${R} 0 ${large} 1 ${x2o} ${y2o} L ${x1i} ${y1i} A ${r} ${r} 0 ${large} 0 ${x2i} ${y2i} Z`;
        ang += slice;
        return <path key={i} d={d} fill={it.color} />;
      })}
      <text
        x={cx}
        y={cy - 3}
        textAnchor="middle"
        fontSize={22}
        fontWeight={700}
        fill={INK}
        fontFamily="Inter, sans-serif"
      >
        {total}
      </text>
      <text
        x={cx}
        y={cy + 16}
        textAnchor="middle"
        fontSize={9}
        fill={TEXT_LABEL}
        letterSpacing={1.4}
        fontFamily="Inter, sans-serif"
      >
        TOTAL
      </text>
    </svg>
  );
}

function BarChartSVG({
  data,
  width,
  height,
  color = AZUL,
}: {
  data: { label: string; value: number }[];
  width: number;
  height: number;
  color?: string;
}) {
  if (data.length === 0) {
    return (
      <div style={{ color: TEXT_LABEL, fontSize: 12, padding: 24 }}>
        Sem dados no período.
      </div>
    );
  }
  const padL = 130;
  const padR = 40;
  const padTop = 8;
  const barH = 22;
  const gap = 8;
  const max = Math.max(...data.map((d) => d.value), 1);
  const chartW = width - padL - padR;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
    >
      {data.map((d, i) => {
        const y = padTop + i * (barH + gap);
        const w = Math.max((d.value / max) * chartW, 2);
        return (
          <g key={i}>
            <text
              x={padL - 8}
              y={y + barH / 2 + 4}
              textAnchor="end"
              fontSize={10}
              fill={TEXT_MUTED}
              fontFamily="Inter, sans-serif"
            >
              {truncar(d.label, 22)}
            </text>
            <rect
              x={padL}
              y={y}
              width={chartW}
              height={barH}
              rx={4}
              fill={`${color}15`}
            />
            <rect x={padL} y={y} width={w} height={barH} rx={4} fill={color} />
            <text
              x={padL + w + 6}
              y={y + barH / 2 + 4}
              fontSize={10}
              fill={INK}
              fontWeight={600}
              fontFamily="Inter, sans-serif"
            >
              {d.value.toLocaleString("pt-BR")}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function LineChartSVG({
  data,
  width,
  height,
}: {
  data: { data: string; criadas: number; aprovadas: number }[];
  width: number;
  height: number;
}) {
  if (data.length === 0) {
    return (
      <div style={{ color: TEXT_LABEL, fontSize: 12, padding: 24 }}>
        Sem dados no período.
      </div>
    );
  }
  const padL = 28;
  const padR = 12;
  const padT = 12;
  const padB = 28;
  const w = width - padL - padR;
  const h = height - padT - padB;
  const maxY = Math.max(
    1,
    ...data.map((d) => Math.max(d.criadas, d.aprovadas)),
  );
  const stepX = data.length > 1 ? w / (data.length - 1) : w;

  function pathFor(key: "criadas" | "aprovadas") {
    return data
      .map((d, i) => {
        const x = padL + i * stepX;
        const y = padT + h - (d[key] / maxY) * h;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  }

  // Y ticks
  const ticks = 4;
  const yLines: number[] = [];
  for (let i = 0; i <= ticks; i++) yLines.push(padT + (h * i) / ticks);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
    >
      {yLines.map((y, i) => (
        <line
          key={i}
          x1={padL}
          x2={padL + w}
          y1={y}
          y2={y}
          stroke={BORDER}
          strokeDasharray="2 4"
        />
      ))}

      {/* X labels — sample max 10 */}
      {data.map((d, i) => {
        if (data.length > 10 && i % Math.ceil(data.length / 10) !== 0) return null;
        const x = padL + i * stepX;
        return (
          <text
            key={i}
            x={x}
            y={height - 10}
            textAnchor="middle"
            fontSize={9}
            fill={TEXT_LABEL}
            fontFamily="Inter, sans-serif"
          >
            {d.data}
          </text>
        );
      })}

      <path
        d={pathFor("criadas")}
        stroke={CORAL}
        strokeWidth={2}
        fill="none"
        strokeLinejoin="round"
      />
      <path
        d={pathFor("aprovadas")}
        stroke={AZUL}
        strokeWidth={2}
        fill="none"
        strokeLinejoin="round"
      />

      <g fontFamily="Inter, sans-serif" fontSize={10}>
        <rect x={padL} y={padT - 6} width={9} height={9} rx={1} fill={CORAL} />
        <text x={padL + 14} y={padT + 2} fill={TEXT_MUTED}>
          Criadas
        </text>
        <rect
          x={padL + 74}
          y={padT - 6}
          width={9}
          height={9}
          rx={1}
          fill={AZUL}
        />
        <text x={padL + 88} y={padT + 2} fill={TEXT_MUTED}>
          Aprovadas
        </text>
      </g>
    </svg>
  );
}

export function RelatoriosComercialPrintClient({
  data,
  geradoPor,
  planosTotalAtivos,
  ticketMedio90d,
  totalConversoes90d,
}: Props) {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 1200);
    return () => clearTimeout(t);
  }, []);

  const agora = new Date();
  const dataGeracao = agora.toLocaleDateString("pt-BR");
  const horaGeracao = agora.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const donutData = useMemo(
    () =>
      data.porStatus
        .filter((s) => s.valor > 0)
        .map((s) => ({
          label: s.nome,
          value: s.valor,
          color: CORES_STATUS[s.status] ?? "#94A3B8",
        })),
    [data.porStatus],
  );

  const topPlanosData = useMemo(
    () =>
      data.topPlanos
        .slice(0, 8)
        .map((p) => ({ label: p.nome, value: p.total })),
    [data.topPlanos],
  );

  const descontosData = useMemo(
    () =>
      data.descontos.slice(0, 8).map((d) => ({
        label: d.nome,
        value: d.assinaturas,
      })),
    [data.descontos],
  );

  const totalConcedidos = data.descontos.reduce(
    (s, d) => s + d.assinaturas,
    0,
  );

  // Highlights sumário executivo
  const highlights: string[] = [];
  highlights.push(
    `${data.kpis.total} ${data.kpis.total === 1 ? "campanha registrada" : "campanhas registradas"} no período.`,
  );
  if (data.kpis.aprovadas > 0) {
    highlights.push(
      `${data.kpis.aprovadas} ${data.kpis.aprovadas === 1 ? "foi aprovada" : "foram aprovadas"} pelo Admin — ${data.kpis.emRevisao} ainda ${data.kpis.emRevisao === 1 ? "aguarda revisão" : "aguardam revisão"}.`,
    );
  }
  if (data.kpis.assinaturasComCampanha > 0) {
    highlights.push(
      `${data.kpis.assinaturasComCampanha} ${data.kpis.assinaturasComCampanha === 1 ? "assinatura converteu" : "assinaturas converteram"} usando campanha ativa.`,
    );
  }
  if (totalConversoes90d > 0) {
    highlights.push(
      `Ticket médio das conversões via campanha nos últimos 90 dias: ${formatMoeda(ticketMedio90d)}.`,
    );
  }
  if (data.kpis.rascunhos > 0) {
    highlights.push(
      `${data.kpis.rascunhos} ${data.kpis.rascunhos === 1 ? "rascunho aguarda envio" : "rascunhos aguardam envio"} para aprovação.`,
    );
  }

  const totalPaginas = 4;

  return (
    <div id="print-root">
      <style>{`
        @page {
          size: A4;
          margin: 0;
        }
        @media print {
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            font-family: Inter, sans-serif;
          }
          #print-root * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #print-root .no-print {
            display: none !important;
          }
          #print-root .screen-wrapper {
            padding: 0 !important;
            background: white !important;
            gap: 0 !important;
            min-height: auto !important;
          }
          #print-root .page {
            width: 210mm !important;
            min-height: 0 !important;
            height: 297mm !important;
            overflow: hidden !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          #print-root table {
            page-break-inside: avoid !important;
          }
          #print-root tr {
            page-break-inside: avoid !important;
          }
        }
        #print-root {
          font-family: Inter, sans-serif;
          color: ${INK};
        }
        @media screen {
          #print-root .page {
            box-shadow:
              0 4px 24px rgba(0, 0, 0, 0.18),
              0 1px 4px rgba(0, 0, 0, 0.1);
            border-radius: 2px;
          }
        }
        #print-root .page {
          width: 210mm;
          min-height: 297mm;
          position: relative;
          overflow: hidden;
          background: white;
          page-break-after: always;
        }
        #print-root .page:last-child {
          page-break-after: auto;
        }
      `}</style>

      <button
        type="button"
        className="no-print"
        onClick={() => window.print()}
        style={{
          position: "fixed",
          top: 16,
          right: 16,
          zIndex: 9999,
          padding: "10px 20px",
          background: CORAL,
          color: "#FFFFFF",
          border: "none",
          borderRadius: 8,
          fontFamily: "Inter, sans-serif",
          fontSize: 14,
          fontWeight: 600,
          cursor: "pointer",
          boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        }}
      >
        Imprimir / Salvar PDF
      </button>

      <div
        className="screen-wrapper"
        style={{
          background: "#e5e7eb",
          minHeight: "100vh",
          padding: "32px 0",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "24px",
        }}
      >
        {/* PÁGINA 1 — CAPA */}
        <div
          className="page"
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "24mm",
            background: "#0B0D10",
            color: "#FFFFFF",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-fraunces), serif",
                fontSize: 26,
                fontWeight: 600,
                letterSpacing: -0.4,
              }}
            >
              Poeira Tecnologia
            </div>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 999,
                border: `2px solid ${CORAL}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "var(--font-fraunces), serif",
                color: CORAL,
                fontWeight: 600,
                fontSize: 22,
              }}
            >
              {"Poeira Tecnologia".charAt(0)}
            </div>
          </div>

          <div style={{ flex: 1, display: "flex", alignItems: "center" }}>
            <div>
              <p
                style={{
                  fontSize: 12,
                  letterSpacing: 4,
                  color: "#94A3B8",
                  textTransform: "uppercase",
                  marginBottom: 24,
                }}
              >
                Painel Comercial
              </p>
              <h1
                style={{
                  fontFamily: "var(--font-fraunces), serif",
                  fontSize: 56,
                  fontWeight: 600,
                  lineHeight: 1.05,
                  letterSpacing: -1,
                  marginBottom: 24,
                }}
              >
                Relatório de
                <br />
                Campanhas
              </h1>
              <div
                style={{
                  width: 60,
                  height: 3,
                  background: CORAL,
                  marginBottom: 32,
                }}
              />
              <p style={{ fontSize: 16, color: "#CBD5E1", lineHeight: 1.7 }}>
                Período: <strong>{data.periodoLabel}</strong>
                <br />
                {formatBR(data.inicio)} a {formatBR(data.fim)}
              </p>
            </div>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.1)",
              paddingTop: 16,
              fontSize: 11,
              color: "#94A3B8",
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>
              Gerado por <strong style={{ color: "#FFFFFF" }}>{geradoPor}</strong>{" "}
              em {dataGeracao} às {horaGeracao}
            </span>
            <span>poeira.tech</span>
          </div>
        </div>

        {/* PÁGINA 2 — Sumário executivo + KPIs */}
        <div
          className="page"
          style={{ padding: "24mm", paddingBottom: "36mm" }}
        >
          <KMark x={24} y={24} size={14} />
          <p
            style={{
              fontSize: 11,
              letterSpacing: 3,
              color: TEXT_LABEL,
              textTransform: "uppercase",
              marginBottom: 6,
            }}
          >
            Sumário executivo
          </p>
          <h2
            style={{
              fontFamily: "var(--font-fraunces), serif",
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: -0.5,
              marginBottom: 20,
            }}
          >
            O que aconteceu neste período
          </h2>

          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              marginBottom: 32,
            }}
          >
            {highlights.map((h, i) => (
              <li
                key={i}
                style={{
                  display: "flex",
                  gap: 12,
                  fontSize: 13,
                  color: TEXT_MUTED,
                  lineHeight: 1.55,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 999,
                    background: CORAL,
                    marginTop: 8,
                    flexShrink: 0,
                  }}
                />
                <span>{h}</span>
              </li>
            ))}
          </ul>

          <p
            style={{
              fontSize: 11,
              letterSpacing: 3,
              color: TEXT_LABEL,
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            Indicadores principais
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 12,
              marginBottom: 24,
            }}
          >
            {[
              { label: "Total de campanhas", value: data.kpis.total },
              { label: "Aprovadas", value: data.kpis.aprovadas },
              { label: "Em revisão", value: data.kpis.emRevisao },
              { label: "Rascunhos", value: data.kpis.rascunhos },
              { label: "Canceladas", value: data.kpis.canceladas },
              {
                label: "Assinaturas c/ campanha",
                value: data.kpis.assinaturasComCampanha,
              },
            ].map((k) => (
              <div
                key={k.label}
                style={{
                  border: `1px solid ${BORDER}`,
                  borderRadius: 10,
                  padding: "14px 16px",
                  background: BG_SUBTLE,
                }}
              >
                <p
                  style={{
                    fontSize: 10,
                    color: TEXT_LABEL,
                    letterSpacing: 1.4,
                    textTransform: "uppercase",
                    marginBottom: 6,
                  }}
                >
                  {k.label}
                </p>
                <p
                  style={{
                    fontFamily: "var(--font-fraunces), serif",
                    fontSize: 26,
                    fontWeight: 600,
                    lineHeight: 1,
                    color: INK,
                  }}
                >
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: 20,
              alignItems: "center",
              border: `1px solid ${BORDER}`,
              borderRadius: 10,
              padding: 16,
              background: BG_SUBTLE,
            }}
          >
            <DonutSVG items={donutData} size={200} />
            <div style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.8 }}>
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: INK,
                  marginBottom: 6,
                }}
              >
                Distribuição por status
              </p>
              <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                {donutData.map((d) => (
                  <li
                    key={d.label}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: 2,
                          background: d.color,
                        }}
                      />
                      {d.label}
                    </span>
                    <strong style={{ color: INK }}>{d.value}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <PageFooter pagina={2} total={totalPaginas} />
        </div>

        {/* PÁGINA 3 — Timeline + Top planos */}
        <div
          className="page"
          style={{ padding: "24mm", paddingBottom: "36mm" }}
        >
          <KMark x={24} y={24} size={14} />
          <p
            style={{
              fontSize: 11,
              letterSpacing: 3,
              color: TEXT_LABEL,
              textTransform: "uppercase",
              marginBottom: 6,
            }}
          >
            Ritmo do time
          </p>
          <h2
            style={{
              fontFamily: "var(--font-fraunces), serif",
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: -0.5,
              marginBottom: 16,
            }}
          >
            Criação × aprovação
          </h2>

          <div
            style={{
              border: `1px solid ${BORDER}`,
              borderRadius: 10,
              padding: 12,
              marginBottom: 24,
              background: "#FFFFFF",
            }}
          >
            <LineChartSVG data={data.timeline} width={620} height={220} />
          </div>

          <p
            style={{
              fontSize: 11,
              letterSpacing: 3,
              color: TEXT_LABEL,
              textTransform: "uppercase",
              marginBottom: 6,
            }}
          >
            Onde a campanha aparece
          </p>
          <h2
            style={{
              fontFamily: "var(--font-fraunces), serif",
              fontSize: 22,
              fontWeight: 600,
              letterSpacing: -0.3,
              marginBottom: 12,
            }}
          >
            Top planos com campanha
          </h2>

          <div
            style={{
              border: `1px solid ${BORDER}`,
              borderRadius: 10,
              padding: 12,
              background: "#FFFFFF",
            }}
          >
            {topPlanosData.length > 0 ? (
              <BarChartSVG
                data={topPlanosData}
                width={620}
                height={Math.min(300, topPlanosData.length * 30 + 24)}
                color={AZUL}
              />
            ) : (
              <p style={{ fontSize: 12, color: TEXT_LABEL, padding: 20 }}>
                Nenhuma campanha vinculada a plano no período. Total de planos
                ativos no catálogo: {planosTotalAtivos}.
              </p>
            )}
          </div>

          <PageFooter pagina={3} total={totalPaginas} />
        </div>

        {/* PÁGINA 4 — Descontos por campanha (tabela) + rodapé de conversão */}
        <div
          className="page"
          style={{ padding: "24mm", paddingBottom: "36mm" }}
        >
          <KMark x={24} y={24} size={14} />
          <p
            style={{
              fontSize: 11,
              letterSpacing: 3,
              color: TEXT_LABEL,
              textTransform: "uppercase",
              marginBottom: 6,
            }}
          >
            Detalhamento
          </p>
          <h2
            style={{
              fontFamily: "var(--font-fraunces), serif",
              fontSize: 28,
              fontWeight: 600,
              letterSpacing: -0.5,
              marginBottom: 16,
            }}
          >
            Descontos concedidos
          </h2>

          {descontosData.length > 0 ? (
            <div
              style={{
                border: `1px solid ${BORDER}`,
                borderRadius: 10,
                padding: 12,
                marginBottom: 20,
                background: "#FFFFFF",
              }}
            >
              <BarChartSVG
                data={descontosData}
                width={620}
                height={descontosData.length * 30 + 24}
                color={CORAL}
              />
            </div>
          ) : null}

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 11,
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: `1px solid ${BORDER}`,
                  color: TEXT_LABEL,
                  textTransform: "uppercase",
                  letterSpacing: 1.4,
                }}
              >
                <th
                  style={{
                    textAlign: "left",
                    padding: "8px 6px",
                    fontWeight: 600,
                  }}
                >
                  Campanha
                </th>
                <th
                  style={{
                    textAlign: "left",
                    padding: "8px 6px",
                    fontWeight: 600,
                  }}
                >
                  Período
                </th>
                <th
                  style={{
                    textAlign: "left",
                    padding: "8px 6px",
                    fontWeight: 600,
                  }}
                >
                  Alvos
                </th>
                <th
                  style={{
                    textAlign: "left",
                    padding: "8px 6px",
                    fontWeight: 600,
                  }}
                >
                  Status
                </th>
                <th
                  style={{
                    textAlign: "right",
                    padding: "8px 6px",
                    fontWeight: 600,
                  }}
                >
                  Assinaturas
                </th>
              </tr>
            </thead>
            <tbody>
              {data.descontos.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      padding: 24,
                      textAlign: "center",
                      color: TEXT_LABEL,
                    }}
                  >
                    Nenhuma campanha no filtro.
                  </td>
                </tr>
              ) : (
                data.descontos.slice(0, 22).map((d) => (
                  <tr
                    key={d.id}
                    style={{
                      borderBottom: `1px solid ${BORDER}`,
                      color: INK,
                    }}
                  >
                    <td
                      style={{
                        padding: "8px 6px",
                        fontWeight: 600,
                        maxWidth: 160,
                      }}
                    >
                      {truncar(d.nome, 24)}
                    </td>
                    <td
                      style={{
                        padding: "8px 6px",
                        color: TEXT_MUTED,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {new Date(d.inicioEm).toLocaleDateString("pt-BR")} —{" "}
                      {new Date(d.fimEm).toLocaleDateString("pt-BR")}
                    </td>
                    <td
                      style={{
                        padding: "8px 6px",
                        color: TEXT_MUTED,
                        maxWidth: 180,
                      }}
                    >
                      {truncar(d.alvos, 26)}
                    </td>
                    <td style={{ padding: "8px 6px", color: TEXT_MUTED }}>
                      {d.status}
                    </td>
                    <td
                      style={{
                        padding: "8px 6px",
                        textAlign: "right",
                        fontWeight: 600,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {d.assinaturas}
                    </td>
                  </tr>
                ))
              )}
              {data.descontos.length > 22 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{
                      padding: "10px 6px",
                      textAlign: "center",
                      color: TEXT_LABEL,
                      fontStyle: "italic",
                    }}
                  >
                    +{data.descontos.length - 22} campanhas não exibidas — veja
                    o Excel para o detalhamento completo.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>

          {totalConcedidos > 0 ? (
            <p
              style={{
                marginTop: 24,
                fontSize: 12,
                color: TEXT_MUTED,
                lineHeight: 1.55,
              }}
            >
              <strong style={{ color: INK }}>Conversão total no período:</strong>{" "}
              {totalConcedidos}{" "}
              {totalConcedidos === 1
                ? "assinatura atribuída"
                : "assinaturas atribuídas"}{" "}
              a campanhas do Comercial. Ticket médio nos últimos 90 dias das
              conversões via campanha:{" "}
              <strong style={{ color: INK }}>
                {formatMoeda(ticketMedio90d)}
              </strong>
              .
            </p>
          ) : null}

          <PageFooter pagina={4} total={totalPaginas} />
        </div>
      </div>
    </div>
  );
}
