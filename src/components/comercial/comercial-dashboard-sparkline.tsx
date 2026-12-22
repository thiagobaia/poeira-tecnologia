"use client";

import type { PerformanceSparkPoint } from "@/lib/campanhas";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

type Props = {
  data: PerformanceSparkPoint[];
};

/**
 * Mini gráfico de área para "Performance · últimos 7 dias".
 * Minimalista estilo Vercel Analytics: só a curva, tooltip em hover, sem eixos.
 */
export function ComercialDashboardSparkline({ data }: Props) {
  const totalAssinaturas = data.reduce((s, p) => s + p.assinaturas, 0);

  if (totalAssinaturas === 0) {
    return null;
  }

  return (
    <div className="mt-3 h-16 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--accent)"
                stopOpacity={0.28}
              />
              <stop
                offset="100%"
                stopColor="var(--accent)"
                stopOpacity={0.02}
              />
            </linearGradient>
          </defs>
          <Tooltip
            cursor={{ stroke: "var(--muted)", strokeOpacity: 0.3 }}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              fontSize: 12,
              padding: "6px 10px",
            }}
            labelFormatter={(iso) => {
              const d = new Date(`${iso}T12:00:00`);
              return d.toLocaleDateString("pt-BR", {
                weekday: "short",
                day: "2-digit",
                month: "short",
              });
            }}
            formatter={(value, key) => {
              const numero = Number(value);
              if (key === "assinaturas") {
                return [`${numero} assinaturas`, ""] as [string, string];
              }
              return [String(numero), String(key ?? "")] as [string, string];
            }}
          />
          <Area
            type="monotone"
            dataKey="assinaturas"
            stroke="var(--accent)"
            strokeWidth={2}
            fill="url(#sparkFill)"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
