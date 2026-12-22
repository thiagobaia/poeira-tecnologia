import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";

export type DiaDinheiro = { dia: string; entrou: number; saiu?: number };

const diaMes = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

/** Todos os dias de `de` até `ate`; acima de 62 dias, junta por semana. */
export function montarDias(de: string, ate: string, entrou: Record<string, number>, saiu: Record<string, number> = {}): DiaDinheiro[] {
  const dias: DiaDinheiro[] = [];
  for (let t = Date.parse(`${de}T12:00:00Z`); t <= Date.parse(`${ate}T12:00:00Z`); t += 86_400_000) {
    const dia = new Date(t).toISOString().slice(0, 10);
    dias.push({ dia, entrou: entrou[dia] ?? 0, saiu: saiu[dia] ?? 0 });
  }
  if (dias.length <= 62) return dias;
  const semanas: DiaDinheiro[] = [];
  dias.forEach((d, i) => {
    if (i % 7 === 0) semanas.push({ ...d });
    else {
      const s = semanas[semanas.length - 1];
      s.entrou += d.entrou;
      s.saiu = (s.saiu ?? 0) + (d.saiu ?? 0);
    }
  });
  return semanas;
}

/** Barrinhas finas, uma por dia: pra cima o que entrou, pra baixo o que saiu. */
export function BarrasDoPeriodo({ dias, hoje, altura = 200, className }: { dias: DiaDinheiro[]; hoje?: string; altura?: number; className?: string }) {
  const temSaida = dias.some((d) => (d.saiu ?? 0) > 0);
  const topo = Math.max(1, ...dias.map((d) => d.entrou));
  const fundo = temSaida ? Math.max(1, ...dias.map((d) => d.saiu ?? 0)) : 0;
  // A mesma régua pros dois lados: a barra de baixo não parece maior do que é.
  const px = (v: number) => (v > 0 ? Math.max(4, (v / (topo + fundo)) * altura) : 0);
  const passo = Math.max(1, Math.ceil(dias.length / 8));
  const linha = (topo / (topo + fundo)) * altura;
  return (
    <div className={className}>
      <ul className="flex items-stretch gap-[2px] sm:gap-1" style={{ height: altura + 6 }}>
        {dias.map((d) => (
          <li
            key={d.dia}
            title={`${diaMes(d.dia)}: entrou ${formatarMoeda(d.entrou)}${temSaida ? `, saiu ${formatarMoeda(d.saiu ?? 0)}` : ""}`}
            className="barra-dia relative min-w-0 flex-1 rounded-full"
          >
            <span className="sr-only">
              {diaMes(d.dia)}: entrou {formatarMoeda(d.entrou)}, saiu {formatarMoeda(d.saiu ?? 0)}
            </span>
            <span
              aria-hidden
              className={cn("absolute inset-x-0 mx-auto max-w-4 rounded-full", d.entrou > 0 ? (d.dia === hoje ? "bg-[var(--pop)]" : "bg-[var(--barra,var(--accent))]") : "bg-[var(--trilho)]")}
              style={{ height: px(d.entrou) || 4, bottom: altura + 6 - linha }}
            />
            {temSaida && (d.saiu ?? 0) > 0 ? (
              <span aria-hidden className="absolute inset-x-0 mx-auto max-w-4 rounded-full bg-[var(--barra-saida,var(--dado))]" style={{ height: px(d.saiu ?? 0), top: linha + 3 }} />
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-2 flex gap-[2px] text-[13px] sm:gap-1" aria-hidden>
        {dias.map((d, i) => (
          <span key={d.dia} className="cartao-apoio relative h-5 min-w-0 flex-1">
            {i % passo === 0 ? <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap tabular-nums">{dias.length > 31 ? diaMes(d.dia) : Number(d.dia.slice(8))}</span> : null}
          </span>
        ))}
      </p>
    </div>
  );
}
