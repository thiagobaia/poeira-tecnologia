import type { ReactNode } from "react";

/** Os três negócios têm desenho, gráfico e barra de meta próprios. */
export type NichoPainel = "BARBEARIA" | "PETSHOP" | "ESTETICA";
export type Peca = "caixa" | "atendidos" | "sumidos" | "meta";

const pop = { fill: "var(--pop)" };

const DESENHOS: Record<NichoPainel, Record<Peca, ReactNode>> = {
  BARBEARIA: {
    // Poste de barbeiro
    caixa: (
      <>
        <clipPath id="arte-poste">
          <rect x="42" y="32" width="36" height="62" />
        </clipPath>
        <g clipPath="url(#arte-poste)" stroke="none" style={pop}>
          <path d="M42 48 78 26v13L42 61zM42 76l36-22v13L42 89zM42 104l36-22v13l-36 22z" />
        </g>
        <path d="M42 32h36v62H42zM36 32h48M36 94h48M44 32a16 17 0 0 1 32 0M44 94a16 15 0 0 0 32 0" />
        <circle cx="60" cy="10" r="4.5" />
        <path d="M60 109v7" />
      </>
    ),
    // Tesoura
    atendidos: (
      <>
        <path d="M50 81 81 12c6 6 6 14 3 21L62 78M70 81 39 12c-6 6-6 14-3 21l22 45" />
        <circle cx="40" cy="94" r="14" />
        <circle cx="40" cy="94" r="8" />
        <circle cx="80" cy="94" r="14" />
        <circle cx="80" cy="94" r="8" />
        <path d="M93 86c7-1 12 2 15 7" />
        <circle cx="60" cy="59" r="4.5" style={pop} />
      </>
    ),
    // Cadeira de barbeiro, vazia
    sumidos: (
      <>
        <rect x="30" y="8" width="28" height="15" rx="6" />
        <path d="M40 23v6M48 23v6M29 36c0-4 3-7 7-7h16c4 0 7 3 8 7l5 32H33z" />
        <path d="M61 47h22c4 0 6 2 6 6v15" />
        <rect x="32" y="68" width="60" height="13" rx="6" style={pop} />
        <path d="M56 81v18M66 81v18M40 108c0-6 9-9 21-9s21 3 21 9zM88 81l11 18h12" />
      </>
    ),
    // Pente
    meta: (
      <g transform="rotate(-18 60 60)">
        <path d="M22 49v41M30 49v41M38 49v41M46 49v41M54 49v41M62 49v41M70 49v41M78 49v41M86 49v41M94 49v41M102 49v41" />
        <rect x="14" y="31" width="96" height="18" rx="9" style={pop} />
      </g>
    ),
  },
  PETSHOP: {
    // Tigela cheia
    caixa: (
      <>
        <path d="M27 60c3-15 15-22 33-22s30 7 33 22z" style={pop} />
        <circle cx="46" cy="51" r="4" />
        <circle cx="60" cy="47" r="4" />
        <circle cx="74" cy="52" r="4" />
        <path d="M18 60h84l-10 38c-1 4-4 6-8 6H36c-4 0-7-2-8-6z" />
        <path d="M48 87c0-6 5-9 12-9s12 3 12 9c0 4-4 6-7 5-3-2-7-2-10 0-3 1-7-1-7-5z" />
        <circle cx="50" cy="73" r="2.6" />
        <circle cx="60" cy="70" r="2.6" />
        <circle cx="70" cy="73" r="2.6" />
      </>
    ),
    // Banheira com espuma
    atendidos: (
      <>
        <circle cx="36" cy="47" r="12" style={pop} />
        <circle cx="54" cy="39" r="11" />
        <circle cx="72" cy="47" r="12" style={pop} />
        <circle cx="60" cy="16" r="6" />
        <circle cx="42" cy="24" r="3.5" />
        <path d="M12 58h96v8c0 19-14 32-32 32H44c-18 0-32-13-32-32z" className="arte-fundo" />
        <path d="M8 58h104M36 97l-6 12M84 97l6 12M97 58V26c0-6 4-10 9-10" />
      </>
    ),
    // Coleira com plaquinha
    sumidos: (
      <>
        <path d="M60 14c26 0 46 13 46 30S86 74 60 74 14 61 14 44s20-30 46-30z" />
        <path d="M60 24c20 0 36 9 36 20S80 64 60 64 24 55 24 44s16-20 36-20z" />
        <rect x="50" y="60" width="20" height="18" rx="4" className="arte-fundo" />
        <circle cx="60" cy="96" r="16" style={pop} />
        <path d="M60 78v5M53 97c0-4 3-6 7-6s7 2 7 6-4 5-7 3c-3 2-7 1-7-3z" />
      </>
    ),
    // Osso
    meta: (
      <g transform="rotate(-24 60 60)">
        <path d="M36 46h48a13 13 0 1 1 22 14 13 13 0 1 1-22 14H36a13 13 0 1 1-22-14 13 13 0 1 1 22-14z" style={pop} />
        <path d="M44 54h26" />
      </g>
    ),
  },
  ESTETICA: {
    // Frasco com conta-gotas
    caixa: (
      <>
        <path d="M35 78h50v22c0 5-3 8-8 8H43c-5 0-8-3-8-8z" stroke="none" style={pop} />
        <rect x="35" y="52" width="50" height="56" rx="9" />
        <rect x="45" y="40" width="30" height="12" rx="3" />
        <path d="M51 40V20c0-6 4-10 9-10s9 4 9 10v20M57 52v34l3 6 3-6V52" />
      </>
    ),
    // Espelho de mão
    atendidos: (
      <>
        <circle cx="60" cy="42" r="34" />
        <circle cx="60" cy="42" r="26" style={pop} />
        <path d="M45 40c1-8 6-13 14-14M54 76v30c0 4 3 7 6 7s6-3 6-7V76" />
      </>
    ),
    // Flor
    sumidos: (
      <>
        {[0, 72, 144, 216, 288].map((a) => (
          <path key={a} d="M60 40C49 31 49 15 60 6c11 9 11 25 0 34z" transform={`rotate(${a} 60 46)`} />
        ))}
        <circle cx="60" cy="46" r="8" style={pop} />
        <path d="M61 78c1 14-1 25-7 36M58 101c8-13 20-16 31-13-4 12-16 19-31 13z" />
      </>
    ),
    // Pedras quentes
    meta: (
      <>
        <ellipse cx="60" cy="98" rx="44" ry="14" />
        <ellipse cx="58" cy="73" rx="33" ry="12" style={pop} />
        <ellipse cx="62" cy="51" rx="22" ry="10" />
        <path d="M62 41c-2-17 8-29 26-31 2 17-8 29-26 31zM62 41c6-10 12-17 20-24" />
      </>
    ),
  },
};

export function Arte({ nicho, peca, className }: { nicho: NichoPainel; peca: Peca; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {DESENHOS[nicho][peca]}
    </svg>
  );
}

const OSSO = "M32 6h256c3-7 11-8 17-4 7 4 7 12 1 18v8c6 6 6 14-1 18-6 4-14 3-17-4H32c-3 7-11 8-17 4-7-4-7-12-1-18v-8C8 14 8 6 15 2c6-4 14-3 17 4z";
const FRASCO = "M14 4h236c10 0 16 6 22 11h8a6 6 0 0 1 6-6h18a12 12 0 0 1 12 12v6a12 12 0 0 1-12 12h-18a6 6 0 0 1-6-6h-8c-6 5-12 11-22 11H14C7 44 2 39 2 32V16C2 9 7 4 14 4z";

/** Quanto da meta já veio: poste listrado, osso ou frasco enchendo. */
export function BarraDaMeta({ nicho, percentual }: { nicho: NichoPainel; percentual: number }) {
  const p = percentual > 0 ? Math.max(4, Math.min(100, percentual)) : 0;
  const id = `meta-${nicho}`;
  return (
    <svg viewBox="0 0 320 48" className="block w-full" aria-hidden>
      <defs>
        <clipPath id={`${id}-forma`}>
          {nicho === "BARBEARIA" ? <rect x="2" y="4" width="316" height="40" rx="20" /> : <path d={nicho === "PETSHOP" ? OSSO : FRASCO} />}
        </clipPath>
        <Listras id={`${id}-listras`} />
      </defs>
      <g clipPath={`url(#${id}-forma)`}>
        <rect width="320" height="48" fill="var(--trilho)" />
        <rect width={3.2 * p} height="48" fill={nicho === "BARBEARIA" ? `url(#${id}-listras)` : "var(--accent)"} />
      </g>
    </svg>
  );
}

/** As listras do poste de barbeiro. */
function Listras({ id }: { id: string }) {
  return (
    <pattern id={id} width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <rect width="30" height="30" fill="var(--accent)" />
      <rect width="7" height="30" fill="var(--pop)" />
      <rect x="15" width="7" height="30" fill="#fff" />
    </pattern>
  );
}

/** Meia-lua de progresso, com o texto no meio. */
export function Arco({ parte, children }: { parte: number; children: ReactNode }) {
  const p = Math.max(0, Math.min(1, parte)) * 100;
  const traco = { d: "M12 104a88 88 0 0 1 176 0", pathLength: 100, fill: "none", strokeWidth: 14, strokeLinecap: "round" as const };
  return (
    <div className="relative mx-auto w-full max-w-[230px]">
      <svg viewBox="0 0 200 112" className="block w-full" aria-hidden>
        <path {...traco} stroke="var(--trilho)" />
        {p > 0 ? <path {...traco} stroke="var(--pop)" strokeDasharray={`${p} 200`} /> : null}
      </svg>
      <div className="absolute inset-x-8 bottom-0 text-center">{children}</div>
    </div>
  );
}

const MARCAS: Record<NichoPainel, ReactNode> = {
  PETSHOP: (
    <>
      <ellipse cx="4.6" cy="11" rx="2.4" ry="3" transform="rotate(-20 4.6 11)" />
      <ellipse cx="9" cy="5.6" rx="2.5" ry="3.3" transform="rotate(-6 9 5.6)" />
      <ellipse cx="15" cy="5.6" rx="2.5" ry="3.3" transform="rotate(6 15 5.6)" />
      <ellipse cx="19.4" cy="11" rx="2.4" ry="3" transform="rotate(20 19.4 11)" />
      <path d="M12 10.8c3.4 0 6.4 4 6.4 7 0 2.4-1.9 3.6-3.8 3.2-1.8-.4-3.4-.4-5.2 0-1.9.4-3.8-.8-3.8-3.2 0-3 3-7 6.4-7z" />
    </>
  ),
  ESTETICA: (
    <>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="12" cy="6.2" rx="3.7" ry="5" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.3" fill="var(--surface)" />
    </>
  ),
  BARBEARIA: (
    <>
      <rect x="6" y="1" width="12" height="22" rx="6" />
      <path d="M6 11.5 18 5v3.6L6 15.1zM6 18.5 18 12v3.6L6.6 21.8A6 6 0 0 1 6 19z" fill="var(--surface)" />
    </>
  ),
};

/** Um atendimento do dia: patinha, flor ou poste, na cor da situação. */
export function Marca({ nicho, situacao, className }: { nicho: NichoPainel; situacao: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" data-situacao={situacao} className={`marca ${className ?? ""}`} aria-hidden>
      {MARCAS[nicho]}
    </svg>
  );
}

/** Uma coluna do gráfico de 30 dias, no desenho do negócio. */
export function ColunaDoDia({ nicho, parte, foco }: { nicho: NichoPainel; parte: number; foco: boolean }) {
  const cor = foco ? "var(--accent)" : "var(--dado)";
  if (nicho === "PETSHOP") {
    // Bolhas de sabão empilhadas.
    const bolhas = parte > 0 ? Math.max(1, Math.round(parte * 9)) : 0;
    return (
      <span className="flex h-full w-full flex-col-reverse items-center gap-[2px]">
        {bolhas === 0 ? <span className="aspect-square w-[82%] max-w-4 rounded-full bg-[var(--trilho)]" /> : null}
        {Array.from({ length: bolhas }, (_, i) => (
          <span key={i} className="relative aspect-square w-[82%] max-w-4 shrink-0 rounded-full" style={{ background: cor }}>
            <span className="absolute left-[22%] top-[20%] size-[26%] rounded-full bg-white/75" />
          </span>
        ))}
      </span>
    );
  }
  if (nicho === "ESTETICA") {
    // Haste com um botão de flor na ponta.
    return (
      <span className="flex h-full w-full flex-col items-center justify-end">
        <span
          className="aspect-[3/5] w-[70%] max-w-3.5 shrink-0"
          style={{ background: parte > 0 ? cor : "var(--trilho)", borderRadius: "50% 50% 50% 50% / 68% 68% 32% 32%" }}
        />
        {parte > 0 ? <span className="w-[1.5px]" style={{ background: cor, height: `${parte * 86}%` }} /> : null}
      </span>
    );
  }
  // Poste: a coluna enche dentro do trilho e o dia em foco ganha as listras.
  return (
    <span className="relative h-full w-[56%] max-w-4 overflow-hidden rounded-full bg-[var(--trilho)]">
      {parte > 0 ? (
        <span
          className={`absolute inset-x-0 bottom-0 rounded-full ${foco ? "listras" : ""}`}
          style={{ height: `${Math.max(9, parte * 100)}%`, background: foco ? undefined : cor }}
        />
      ) : null}
    </span>
  );
}
