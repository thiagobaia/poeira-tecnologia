"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Ponto = { dia: string; rotulo: string; cliques: number; cadastros: number };

const EIXO = { fontSize: 13, fill: "var(--cx-tinta-3)" };

function Dica({ active, payload, rotulo }: { active?: boolean; payload?: Array<{ value: number; payload: Ponto }>; rotulo: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="af-dica-grafico">
      <span>{p.payload.rotulo}</span>
      <strong>
        {p.value.toLocaleString("pt-BR")} {rotulo}
      </strong>
    </div>
  );
}

/**
 * Cliques e cadastros por dia em dois gráficos alinhados no mesmo eixo de
 * dias (escalas diferentes: nunca dois eixos no mesmo gráfico). Cor: var(--accent).
 */
export function GraficoDiario({ pontos }: { pontos: Ponto[] }) {
  const intervalo = pontos.length > 16 ? Math.ceil(pontos.length / 8) - 1 : 0;
  const totalCliques = pontos.reduce((s, p) => s + p.cliques, 0);
  const totalCadastros = pontos.reduce((s, p) => s + p.cadastros, 0);
  return (
    <div className="af-graficos">
      <figure className="af-grafico">
        <figcaption>
          <span className="cx-rotulo">Cliques por dia</span>
          <strong>{totalCliques.toLocaleString("pt-BR")}</strong>
        </figcaption>
        <ResponsiveContainer width="100%" height={150}>
          <AreaChart data={pontos} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id="af-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--cx-linha)" />
            <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} interval={intervalo} hide />
            <YAxis tick={EIXO} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
            <Tooltip content={<Dica rotulo="cliques" />} cursor={{ stroke: "var(--cx-tinta-3)", strokeDasharray: "3 3" }} />
            <Area type="monotone" dataKey="cliques" stroke="var(--accent)" strokeWidth={2} fill="url(#af-area)" isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "var(--cx-card)" }} />
          </AreaChart>
        </ResponsiveContainer>
      </figure>
      <figure className="af-grafico">
        <figcaption>
          <span className="cx-rotulo">Cadastros por dia</span>
          <strong>{totalCadastros.toLocaleString("pt-BR")}</strong>
        </figcaption>
        <ResponsiveContainer width="100%" height={130}>
          <BarChart data={pontos} margin={{ top: 6, right: 4, bottom: 0, left: -18 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--cx-linha)" />
            <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} interval={intervalo} />
            <YAxis tick={EIXO} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
            <Tooltip content={<Dica rotulo="cadastros" />} cursor={{ fill: "color-mix(in srgb, var(--cx-tinta-3) 10%, transparent)" }} />
            <Bar dataKey="cadastros" fill="var(--accent)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </figure>
    </div>
  );
}
