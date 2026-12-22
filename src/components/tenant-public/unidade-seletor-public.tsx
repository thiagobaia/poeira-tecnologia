"use client";

import { NichoIcon } from "@/components/tenant-public/nicho-icon";
import type { UnidadePublica } from "@/components/tenant-public/types";
import { readUnidadeCookieClient } from "@/lib/unidade-cookie";
import { selecionarUnidade } from "@/lib/selecionar-unidade-client";
import { useEffect, useState } from "react";

export function UnidadeSeletorPublic({
  unidades,
  nomeRede,
  logoUrl,
  corAccent,
}: {
  unidades: UnidadePublica[];
  nomeRede: string;
  logoUrl?: string | null;
  corAccent?: string | null;
}) {
  const [ultimaVisitaId, setUltimaVisitaId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const accent = corAccent?.trim() || "#1F5C3F";

  useEffect(() => {
    setUltimaVisitaId(readUnidadeCookieClient());
    setMounted(true);
  }, []);

  async function handleSelecionar(unidadeId: string) {
    setLoadingId(unidadeId);
    const ok = await selecionarUnidade(unidadeId);
    if (ok) {
      const url = new URL(window.location.href);
      url.searchParams.delete("unidade");
      window.location.href = url.pathname + url.search + url.hash;
    } else {
      setLoadingId(null);
    }
  }

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center px-5 py-16"
      style={{ background: "#F4F5F7", color: "#1A1C1E" }}
    >
      <div className="w-full max-w-md text-center">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt={nomeRede}
            className="mx-auto h-14 w-auto max-w-[220px] object-contain"
          />
        ) : (
          <h1 className="font-display text-3xl font-bold tracking-tight">{nomeRede}</h1>
        )}

        <p className="mt-4 text-[17px] text-black/55">
          Bem-vindo! Qual unidade deseja acessar?
        </p>

        <div className="mt-8 space-y-3">
          {unidades.map((unidade, index) => {
            const isUltimaVisita = ultimaVisitaId === unidade.id;

            return (
              <button
                key={unidade.id}
                type="button"
                disabled={loadingId !== null}
                onClick={() => handleSelecionar(unidade.id)}
                className="group flex w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md disabled:opacity-60"
                style={{
                  borderColor: "rgba(0,0,0,0.08)",
                  opacity: mounted ? 1 : 0,
                  transform: mounted ? "translateY(0)" : "translateY(10px)",
                  transition: `opacity 280ms ease ${index * 70}ms, transform 280ms ease ${index * 70}ms, box-shadow 200ms, border-color 200ms`,
                }}
                onMouseEnter={(event) => {
                  event.currentTarget.style.borderColor = accent;
                }}
                onMouseLeave={(event) => {
                  event.currentTarget.style.borderColor = "rgba(0,0,0,0.08)";
                }}
              >
                <span
                  className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl"
                  style={{ background: `${accent}14` }}
                >
                  {unidade.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={unidade.logo}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span style={{ color: accent }}>
                      <NichoIcon nicho={unidade.nicho} className="h-7 w-7" />
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-lg font-semibold">{unidade.nome}</p>
                    {isUltimaVisita ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                        style={{ background: `${accent}18`, color: accent }}
                      >
                        Última visita
                      </span>
                    ) : null}
                  </div>
                  {unidade.cidade ? (
                    <p className="mt-0.5 text-sm text-black/45">{unidade.cidade}</p>
                  ) : unidade.endereco ? (
                    <p className="mt-0.5 text-sm text-black/45">{unidade.endereco}</p>
                  ) : null}
                </div>
                <span className="text-lg text-black/25 transition group-hover:text-black/50">
                  {loadingId === unidade.id ? "…" : "→"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
