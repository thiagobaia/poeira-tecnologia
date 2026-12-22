"use client";

import { useEffect } from "react";

/** Fade com desfoque uma vez, quando entra. Sem script, tudo já está visível. */
export function Entrar() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver((vistos) => {
      for (const v of vistos) {
        if (!v.isIntersecting) continue;
        io.unobserve(v.target);
        v.target.animate(
          [{ opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0)" }],
          { duration: 650, easing: "cubic-bezier(.16,1,.3,1)" },
        );
      }
    });
    for (const el of document.querySelectorAll("[data-entra]")) io.observe(el);
    return () => io.disconnect();
  }, []);
  return null;
}
