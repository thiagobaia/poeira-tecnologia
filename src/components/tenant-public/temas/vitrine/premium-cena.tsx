import type { CSSProperties } from "react";
import s from "./premium.module.css";

/** Proporção real de cada arte (largura / altura). Créditos em public/temas/premium/CREDITOS.md. */
const ARTES = {
  busto: "1200 / 1344",
  rosto: "1100 / 1652",
  perfil: "1100 / 1369",
} as const;

/** Estátua em cinza, tingida pela cor do negócio (multiply recortado pela própria arte). */
export function Estatua({ arte, className, prioridade }: { arte: keyof typeof ARTES; className: string; prioridade?: boolean }) {
  const url = `/temas/premium/${arte}.webp`;
  return (
    <div aria-hidden className={`${s.estatua} ${className}`} style={{ "--arte": `url(${url})`, aspectRatio: ARTES[arte] } as CSSProperties}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" loading={prioridade ? "eager" : "lazy"} fetchPriority={prioridade ? "high" : undefined} />
    </div>
  );
}

export function Lua({ className }: { className: string }) {
  return (
    <div aria-hidden className={`${s.lua} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/temas/premium/lua.webp" alt="" />
    </div>
  );
}

export function Duna({ className }: { className: string }) {
  return <div aria-hidden className={`${s.duna} ${className}`} />;
}
