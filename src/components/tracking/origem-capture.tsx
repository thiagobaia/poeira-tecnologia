"use client";

import { useEffect } from "react";

const COOKIE = "plataforma_origem";
const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "gclid", "ttclid"] as const;
const TRINTA_DIAS = 60 * 60 * 24 * 30;

/** Grava de onde a pessoa veio na 1ª visita (vale o primeiro clique). */
export function OrigemCapture() {
  useEffect(() => {
    try {
      if (document.cookie.split("; ").some((c) => c.startsWith(`${COOKIE}=`))) return;
      const url = new URLSearchParams(window.location.search);
      const origem: Record<string, string> = {};
      for (const p of PARAMS) {
        const v = url.get(p);
        if (v) origem[p] = v.slice(0, 300);
      }
      if (Object.keys(origem).length === 0) {
        origem.utm_source = "direto";
        try {
          const ref = document.referrer ? new URL(document.referrer).hostname : "";
          if (ref && ref !== window.location.hostname) origem.referrer = ref;
        } catch {}
      }
      const valor = encodeURIComponent(JSON.stringify(origem));
      document.cookie = `${COOKIE}=${valor}; max-age=${TRINTA_DIAS}; path=/; SameSite=Lax`;
    } catch {}
  }, []);
  return null;
}
