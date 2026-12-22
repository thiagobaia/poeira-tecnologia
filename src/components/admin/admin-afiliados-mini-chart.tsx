"use client";

import { Area, AreaChart, Tooltip } from "recharts";
import { useEffect, useId, useRef, useState } from "react";

const SPARK_HEIGHT = 48;
const SPARK_MIN_WIDTH = 80;

/**
 * Sparkline dos cards de afiliados.
 * Recharts quebra com width/height -1 quando o pai ainda não tem layout
 * (grid/flex no primeiro paint). Só montamos o gráfico depois de medir
 * dimensões positivas — sem ResponsiveContainer percentual.
 */
export function AdminAfiliadosMiniChart({
  data,
  color = "#1F5C3F",
  format,
}: {
  data: Array<{ mes: string; valor: number }>;
  color?: string;
  format?: (valor: number) => string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: SPARK_HEIGHT });
  const gradientId = `spark-${useId().replace(/:/g, "")}`;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height) || SPARK_HEIGHT;
      if (w > 1 && h > 1) {
        setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };

    measure();
    const frame = window.requestAnimationFrame(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, []);

  const total = data.reduce((s, p) => s + p.valor, 0);
  if (total === 0) {
    return (
      <div
        className="mt-3 flex items-center text-xs text-muted"
        style={{ height: SPARK_HEIGHT, minHeight: SPARK_HEIGHT }}
      >
        Sem dados nos últimos 6 meses
      </div>
    );
  }

  const ready = size.w > 1 && size.h > 1;

  return (
    <div
      ref={wrapRef}
      className="mt-3 w-full overflow-hidden"
      style={{
        width: "100%",
        height: SPARK_HEIGHT,
        minWidth: SPARK_MIN_WIDTH,
        minHeight: SPARK_HEIGHT,
      }}
    >
      {ready ? (
        <AreaChart
          width={size.w}
          height={size.h}
          data={data}
          margin={{ top: 4, right: 2, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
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
            formatter={(value) => [
              format ? format(Number(value)) : String(value),
              "",
            ]}
            labelFormatter={(label) => String(label)}
          />
          <Area
            type="monotone"
            dataKey="valor"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      ) : null}
    </div>
  );
}
