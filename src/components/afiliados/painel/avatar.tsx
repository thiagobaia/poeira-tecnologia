"use client";

export type UsuarioMenu = { nome: string; email: string; foto: string | null };

export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? (p[p.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}

export function Avatar({ u, tamanho = 36 }: { u: UsuarioMenu; tamanho?: number }) {
  return u.foto ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={u.foto} alt="" className="cx-avatar" width={tamanho} height={tamanho} style={{ width: tamanho, height: tamanho }} />
  ) : (
    <span className="cx-avatar cx-avatar--iniciais" aria-hidden="true" style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.38) }}>
      {iniciais(u.nome)}
    </span>
  );
}
