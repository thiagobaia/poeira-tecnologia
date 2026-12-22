"use client";

import { NichoIcon } from "@/components/tenant-public/nicho-icon";
import type { UnidadePublica } from "@/components/tenant-public/types";
import { selecionarUnidade } from "@/lib/selecionar-unidade-client";
import { ChevronDown, Store, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type UnidadeFloatWidgetProps = {
  unidadeNome: string;
  unidadeNicho: string;
  logo: string | null;
  cidade: string | null;
  endereco: string | null;
  horarioFuncionamento: string | null;
  painelPath: string;
  unidadeAtivaId: string;
  unidadesDisponiveis?: UnidadePublica[];
  /**
   * Dentro do header do tema (não flutua): o botão usa `classeBotao` e o
   * painel abre logo abaixo. Nunca cobre o conteúdo da página.
   */
  embutido?: boolean;
  classeBotao?: string;
};

export function UnidadeFloatWidget({
  unidadeNome,
  unidadeNicho,
  logo,
  cidade,
  endereco,
  horarioFuncionamento,
  painelPath,
  unidadeAtivaId,
  unidadesDisponiveis,
  embutido = false,
  classeBotao,
}: UnidadeFloatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const raizRef = useRef<HTMLDivElement>(null);

  // Embutido: fecha ao tocar fora ou no Esc, como um menu.
  useEffect(() => {
    if (!embutido || !open) return;
    function foraDoMenu(event: PointerEvent) {
      if (!raizRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function esc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", foraDoMenu);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", foraDoMenu);
      document.removeEventListener("keydown", esc);
    };
  }, [embutido, open]);

  const outrasUnidades =
    unidadesDisponiveis?.filter((u) => u.id !== unidadeAtivaId) ?? [];

  const localizacao =
    cidade ?? endereco ?? null;

  async function handleTrocarUnidade(unidadeId: string) {
    setLoadingId(unidadeId);
    const ok = await selecionarUnidade(unidadeId);
    if (ok) {
      window.location.assign(window.location.pathname + window.location.search);
    } else {
      setLoadingId(null);
    }
  }

  const painel = (
        <div
          className={
            embutido
              ? "absolute right-0 top-full z-[70] mt-2 w-[min(100vw-32px,320px)] overflow-hidden border border-[var(--border)] bg-[var(--surface,white)] text-left shadow-xl"
              : "w-[min(100vw-48px,320px)] overflow-hidden border border-[var(--border)] bg-[var(--surface,white)] shadow-xl"
          }
          style={{
            borderRadius: 16,
            animation: "unidadeWidgetIn 200ms ease-out forwards",
          }}
        >
          <div className="flex items-start gap-3 border-b border-[var(--border)] p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--border)]/30">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="" className="h-full w-full object-cover" />
              ) : (
                <NichoIcon nicho={unidadeNicho} className="h-7 w-7 opacity-70" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-[var(--text)]">{unidadeNome}</p>
              {localizacao ? (
                <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                  {localizacao}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="shrink-0 rounded-lg p-1.5 text-[var(--muted)] transition hover:bg-[var(--border)]/30"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 p-4">
            {horarioFuncionamento ? (
              <p className="text-sm text-[var(--muted)]">{horarioFuncionamento}</p>
            ) : null}

            <a
              href={painelPath}
              className="flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:opacity-90"
              style={{ background: "var(--accent, #D4A04E)", color: "var(--accent-text, #fff)" }}
            >
              Ir para o portal
            </a>

            {outrasUnidades.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
                  Outras unidades
                </p>
                <ul className="space-y-1">
                  {outrasUnidades.map((unidade) => (
                    <li key={unidade.id}>
                      <button
                        type="button"
                        disabled={loadingId !== null}
                        onClick={() => handleTrocarUnidade(unidade.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-[var(--border)]/20 disabled:opacity-50"
                      >
                        <NichoIcon nicho={unidade.nicho} className="h-5 w-5 shrink-0 opacity-60" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-[var(--text)]">
                            {unidade.nome}
                          </span>
                          {unidade.cidade ? (
                            <span className="block truncate text-xs text-[var(--muted)]">
                              {unidade.cidade}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
  );

  if (embutido) {
    return (
      <div ref={raizRef} className="relative h-full">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={classeBotao}
          aria-expanded={open}
          aria-haspopup="true"
          aria-label={`Unidade: ${unidadeNome}. Trocar de unidade`}
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden />
          <span className="max-w-[160px] truncate">{unidadeNome}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
        </button>
        {open ? painel : null}
      </div>
    );
  }

  return (
    <div
      className="fixed z-50"
      style={{ bottom: 24, left: 24 }}
    >
      {open ? (
        painel
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-lg transition hover:scale-[1.02]"
          style={{ background: "#1a1a2e" }}
        >
          <Store className="h-4 w-4 shrink-0" />
          <span className="max-w-[200px] truncate">{unidadeNome}</span>
        </button>
      )}
    </div>
  );
}
