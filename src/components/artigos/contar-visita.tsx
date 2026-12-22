"use client";

import { useEffect } from "react";

/** Uma leitura por aba e artigo, enviada sem atrasar a página. */
export function ContarVisita({ slug }: { slug: string }) {
  useEffect(() => {
    const chave = `artigo-visto:${slug}`;
    try {
      if (sessionStorage.getItem(chave)) return;
      sessionStorage.setItem(chave, "1");
    } catch {
      // Sem sessionStorage (aba privada): conta mesmo assim.
    }
    const url = `/api/artigos/${encodeURIComponent(slug)}/visita`;
    if (!navigator.sendBeacon?.(url)) {
      fetch(url, { method: "POST", keepalive: true }).catch(() => {});
    }
  }, [slug]);
  return null;
}
