"use client";

import { extractTenantSlugFromHost } from "@/lib/tenant";
import { useEffect, useState } from "react";

const REDIRECT_SECONDS = 10;

function resolveRedirectUrl(): string {
  if (typeof window === "undefined") {
    return "https://poeira.tech";
  }

  const host = window.location.host;
  const slug = extractTenantSlugFromHost(host);

  if (slug) {
    const protocol = window.location.protocol;
    return `${protocol}//${host}/painel`;
  }

  // Path-based tenant: /app/{slug}/...
  const pathMatch = window.location.pathname.match(/^\/app\/([^/]+)/);
  if (pathMatch?.[1]) {
    return `/app/${pathMatch[1]}/painel`;
  }

  return "https://poeira.tech";
}

type NotFoundClientProps = {
  logoUrl: string | null;
};

export function NotFoundClient({ logoUrl }: NotFoundClientProps) {
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  const [destUrl, setDestUrl] = useState("https://poeira.tech");

  useEffect(() => {
    setDestUrl(resolveRedirectUrl());
  }, []);

  useEffect(() => {
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      const remaining = Math.max(0, REDIRECT_SECONDS - elapsed);
      setSecondsLeft(Math.ceil(remaining));

      if (remaining <= 0) {
        window.clearInterval(interval);
        window.location.href = resolveRedirectUrl();
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, []);

  const progress =
    ((REDIRECT_SECONDS - secondsLeft) / REDIRECT_SECONDS) * 100;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--mineral)] px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface px-8 py-10 text-center shadow-sm">
        <div className="flex justify-center">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="Poeira Tecnologia" className="h-8 w-auto" />
          ) : (
            <span className="font-display text-2xl font-bold text-foreground">
              Poeira Tecnologia
            </span>
          )}
        </div>

        <h1 className="mt-8 font-display text-2xl font-bold tracking-tight text-foreground">
          Página não encontrada
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          O endereço que você acessou não existe ou foi removido.
        </p>

        <p className="mt-6 text-sm text-muted">
          Você será redirecionado em{" "}
          <span className="font-semibold text-foreground">{secondsLeft}</span>{" "}
          segundo{secondsLeft === 1 ? "" : "s"}…
        </p>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-border/60">
          <div
            className="h-full rounded-full bg-[var(--luz-servico)] transition-[width] duration-100 ease-linear"
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>

        <a
          href={destUrl}
          className="mt-8 inline-flex w-full items-center justify-center rounded-xl bg-[var(--luz-servico)] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[var(--accent-hover)]"
        >
          Ir agora →
        </a>
      </div>
    </main>
  );
}
