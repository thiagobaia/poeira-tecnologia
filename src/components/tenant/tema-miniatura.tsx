import { pecasDoTema, temArteDoModelo } from "@/lib/foto-recorte";
import { isNichoPetshop } from "@/lib/nicho";
import type { TemaSlug } from "@/lib/tenant-site-themes";
import type { ReactNode } from "react";

/** Miniatura do topo de cada modelo: `f` são as fotos que já vêm nele e `c` a cor do negócio. */
type Desenho = (c: string, f: string[]) => { fundo: string; arte: ReactNode };

const barra = (x: number, y: number, w: number, h: number, fill: string, rx = 1) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} />;
const nome = (y: number, w: number, fill: string, cx = 80, h = 9) => barra(cx - w / 2, y, w, h, fill);
const botao = (y: number, fill: string, cx = 80, rx = 1) => barra(cx - 11, y, 22, 6, fill, rx);
const foto = (url: string | undefined, x: number, y: number, w: number, h: number) => <image href={url} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMax meet" />;
const estrela = (cx: number, cy: number, r: number) => Array.from({ length: 24 }, (_, i) => { const k = i % 2 ? r * 0.74 : r; const a = (i * Math.PI) / 12; return `${(cx + k * Math.cos(a)).toFixed(1)},${(cy + k * Math.sin(a)).toFixed(1)}`; }).join(" ");
const raios = Array.from({ length: 9 }, (_, i) => { const [a, b] = [i * 40, i * 40 + 20].map((g) => (g * Math.PI) / 180); return `M80 70L${(80 + 160 * Math.cos(a!)).toFixed(1)} ${(70 + 160 * Math.sin(a!)).toFixed(1)}L${(80 + 160 * Math.cos(b!)).toFixed(1)} ${(70 + 160 * Math.sin(b!)).toFixed(1)}z`; }).join("");

const escuro = (c: string) => `color-mix(in oklab, ${c} 40%, #0b0714)`;
const claro = (c: string, n = 10) => `color-mix(in oklab, ${c} ${n}%, #fffdf9)`;

const DESENHOS: Partial<Record<TemaSlug, Desenho>> = {
  premium: (c) => ({ fundo: `color-mix(in oklab, ${c} 72%, #000)`, arte: <><image href="/temas/mini/premium-lua.webp" x={42} y={28} width={76} height={76} opacity={0.75} />{nome(10, 92, "#fff")}<image href="/temas/mini/premium-busto.webp" x={46} y={24} width={68} height={82} preserveAspectRatio="xMidYMax meet" /><path d="M0 94q40-10 80-2t80-3v22H0z" fill={c} /></> }),
  patinhas: (c) => ({ fundo: c, arte: <>{nome(10, 104, "#fff", 80, 9)}{nome(22, 78, "#fff", 80, 9)}{botao(36, "#2b1a12", 80, 3)}<path d="M0 98q40-14 80-6t80-4v22H0z" fill="#fff6e7" /><image href="/temas/mini/filhote.webp" x={14} y={52} width={30} height={50} /><image href="/temas/mini/gatinho.webp" x={44} y={46} width={28} height={56} /><image href="/temas/mini/gato-laranja.webp" x={70} y={52} width={42} height={50} /><image href="/temas/mini/dalmata.webp" x={112} y={48} width={36} height={55} /></> }),
  street: (c, f) => ({ fundo: c, arte: <><polygon points={estrela(118, 78, 52)} fill="#101010" />{nome(26, 64, "#101010", 42, 14)}{nome(44, 52, "#101010", 42, 14)}{botao(66, "#101010", 42)}{foto(f[0], 74, 14, 84, 96)}<path d="M-4 104l168-8v10l-168 8z" fill="#101010" /></> }),
  vintage: (c, f) => ({ fundo: `color-mix(in oklab, ${c} 48%, #f8f0da)`, arte: <><path d={raios} fill="#f8f0da" />{nome(8, 108, escuro(c), 80, 12)}<circle cx={80} cy={76} r={38} fill={escuro(c)} />{foto(f[0], 42, 24, 76, 76)}{barra(0, 98, 160, 12, escuro(c), 0)}</> }),
  speakeasy: (c, f) => ({ fundo: "#0d0a08", arte: <>{nome(8, 100, "#f3ebdc", 80, 9)}<path d="M50 110V58a30 30 0 0 1 60 0v52" fill="none" stroke={c} strokeWidth={0.8} /><path d="M54 110V58a26 26 0 0 1 52 0v52z" fill={c} />{foto(f[0], 48, 28, 64, 82)}{botao(68, c, 26)}{barra(122, 62, 26, 5, "#f3ebdc")}{barra(122, 74, 26, 5, "#f3ebdc")}</> }),
  heritage: (c, f) => ({ fundo: claro(c), arte: <><rect x={2} y={2} width={156} height={106} fill="none" stroke={escuro(c)} strokeWidth={4} /><ellipse cx={116} cy={60} rx={32} ry={42} fill="none" stroke={c} strokeWidth={0.8} /><ellipse cx={116} cy={60} rx={29} ry={39} fill={c} />{foto(f[0], 84, 14, 64, 82)}{nome(36, 56, escuro(c), 44, 10)}{nome(50, 42, escuro(c), 44, 10)}{botao(70, escuro(c), 44)}</> }),
  studio: (c, f) => ({ fundo: "#fff", arte: <>{barra(4, 6, 84, 80, c, 8)}{barra(91, 18, 65, 68, claro(c, 24), 8)}{foto(f[0], 91, 6, 65, 80)}{nome(28, 58, "#fff", 46, 10)}{nome(42, 44, "#fff", 46, 10)}{botao(62, "#15161a", 46, 3)}{barra(4, 89, 49, 17, "#eeeeec", 6)}{barra(56, 89, 48, 17, "#15161a", 6)}{barra(107, 89, 49, 17, "#eeeeec", 6)}</> }),
  craft: (c, f) => ({ fundo: c, arte: <>{nome(8, 116, "#fff", 80, 12)}<g style={{ filter: "drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 -1px 0 #fff)" }}>{foto(f[0], 42, 28, 76, 84)}</g>{botao(64, "#1b1713", 24)}<circle cx={134} cy={48} r={13} fill="#1b1713" /><circle cx={124} cy={70} r={13} fill="#fff" /><circle cx={136} cy={90} r={10} fill={claro(c, 14)} /></> }),
  portrait: (c, f) => ({ fundo: c, arte: <>{nome(7, 146, "#1a1512", 80, 14)}{barra(7, 25, 146, 0.8, "#1a1512", 0)}<circle cx={80} cy={82} r={38} fill={`color-mix(in oklab, ${c} 60%, #fff)`} />{foto(f[0], 40, 30, 80, 82)}{[40, 54, 68].map((y) => <g key={y}>{nome(y, 28, "#1a1512", 22, 5)}{nome(y, 28, "#1a1512", 138, 5)}</g>)}{botao(90, "#1a1512", 22)}</> }),
  prestige: (c, f) => ({ fundo: "#fff", arte: <>{barra(0, 68, 160, 42, c, 0)}{nome(24, 70, escuro(c), 46, 11)}{nome(40, 52, escuro(c), 46, 11)}{botao(82, escuro(c), 46)}{foto(f[0], 86, 10, 72, 100)}</> }),
  "rosa-quartzo": (c, f) => ({ fundo: `color-mix(in oklab, ${c} 38%, #fff)`, arte: <><circle cx={80} cy={86} r={38} fill={c} />{foto(f[0], 38, 22, 84, 88)}{nome(40, 34, escuro(c), 22, 7)}{nome(51, 28, escuro(c), 22, 7)}{nome(40, 28, escuro(c), 139, 7)}{nome(51, 34, escuro(c), 139, 7)}{botao(67, escuro(c), 22, 3)}</> }),
  "nude-natural": (c, f) => ({ fundo: claro(c, 14), arte: <>{nome(8, 96, escuro(c), 80, 9)}{botao(23, escuro(c))}<path d="M12 98V74a21 21 0 0 1 42 0v24z" fill={claro(c, 48)} /><path d="M106 98V74a21 21 0 0 1 42 0v24z" fill={`color-mix(in oklab, ${c} 72%, #2a1a10)`} /><path d="M57 98V66a23 23 0 0 1 46 0v32z" fill={c} />{foto(f[1], 12, 46, 42, 52)}{foto(f[2], 106, 50, 42, 48)}{foto(f[0], 55, 36, 50, 62)}{barra(0, 98, 160, 12, escuro(c), 0)}</> }),
  black: (c, f) => ({ fundo: "#0b0a0a", arte: <>{barra(90, 0, 70, 110, c, 0)}{nome(32, 62, "#f4efe8", 44, 10)}{nome(47, 44, "#f4efe8", 44, 10)}{botao(68, c, 44, 3)}{foto(f[0], 78, 10, 78, 100)}</> }),
  lavanda: (c, f) => ({ fundo: claro(c, 30), arte: <><g fill={c}>{Array.from({ length: 8 }, (_, i) => <circle key={i} cx={114 + 30 * Math.cos((i * Math.PI) / 4)} cy={62 + 30 * Math.sin((i * Math.PI) / 4)} r={20} />)}<circle cx={114} cy={62} r={30} /></g>{foto(f[0], 76, 16, 76, 94)}{nome(30, 56, escuro(c), 40, 10)}{nome(44, 44, escuro(c), 40, 10)}{botao(63, escuro(c), 40, 3)}{barra(12, 84, 26, 13, "#fff", 5)}{barra(42, 84, 26, 13, escuro(c), 5)}</> }),
};

/** No pet shop o Premium é a foto de capa em tela cheia, escurecida, com o nome por cima. */
const premiumPet: Desenho = (c) => ({ fundo: `color-mix(in oklab, ${c} 45%, #17110a)`, arte: <><image href="/temas/mini/filhote.webp" x={14} y={18} width={92} height={96} preserveAspectRatio="xMidYMax meet" opacity={0.7} />{barra(0, 82, 160, 28, "#0b0806aa", 0)}{barra(74, 50, 72, 7, "#fff")}{barra(74, 64, 18, 1, "#fff")}</> });

export function TemaMiniatura({ slug, cor, nicho }: { slug: TemaSlug; cor: string; nicho?: string | null }) {
  const fotos = temArteDoModelo(slug) ? pecasDoTema(slug, isNichoPetshop(nicho), []).map((p) => `/temas/mini/${p.url.split("/").pop()}`) : [];
  const desenho = (slug === "premium" && isNichoPetshop(nicho) ? premiumPet : DESENHOS[slug])?.(cor, fotos);
  if (!desenho) return null;
  return (
    <svg aria-hidden viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" className="block h-full min-h-[110px] w-full" style={{ background: desenho.fundo }}>
      {desenho.arte}
    </svg>
  );
}

export const temMiniatura = (slug: TemaSlug) => slug in DESENHOS;
