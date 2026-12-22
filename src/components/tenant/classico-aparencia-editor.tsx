"use client";

import { cn } from "@/lib/cn";
import { normalizeHexColor } from "@/lib/store-accent";
import {
  CLASSICO_PALETAS,
  DEFAULT_CLASSICO_PALETA,
  getClassicoTokens,
  type ClassicoPaletaSlug,
} from "@/lib/tenant-site-themes";
import { useEffect, useState } from "react";

type Dispositivo = "celular" | "computador";

/**
 * Editor de aparência do tema Clássico: paleta (miniaturas da própria página),
 * cor da marca opcional (corrigida por contraste), fundo claro e prévia ao vivo.
 * Tudo liberado para todos os planos.
 */
export function ClassicoAparenciaEditor({
  paletaInicial,
  corInicial,
  baseClaraInicial,
  previewHref,
  onChange,
  semPrevia = false,
}: {
  paletaInicial: ClassicoPaletaSlug;
  corInicial: string | null;
  baseClaraInicial: boolean;
  /** Endereço da página pública (a prévia acrescenta os parâmetros). */
  previewHref: string;
  onChange?: () => void;
  /** Editor do Meu Site já tem a prévia ao vivo ao lado: esconde esta. */
  semPrevia?: boolean;
}) {
  const [paleta, setPaleta] = useState<ClassicoPaletaSlug>(paletaInicial);
  const [cor, setCor] = useState<string | null>(normalizeHexColor(corInicial));
  const [corTexto, setCorTexto] = useState(normalizeHexColor(corInicial) ?? "");
  const [baseClara, setBaseClara] = useState(baseClaraInicial);
  const [dispositivo, setDispositivo] = useState<Dispositivo>("celular");
  const tokens = getClassicoTokens(paleta, cor, baseClara);

  const params = new URLSearchParams({
    previa: "1",
    paleta,
    base: baseClara ? "clara" : "escura",
  });
  if (cor) params.set("cor", cor.replace("#", ""));
  const alvo = `${previewHref}${previewHref.includes("?") ? "&" : "?"}${params}`;
  // Recarrega a prévia só depois de uma pausa (arrastar o seletor de cor gera muitos eventos).
  const [src, setSrc] = useState(alvo);
  useEffect(() => {
    if (alvo === src) return;
    const timer = setTimeout(() => setSrc(alvo), 400);
    return () => clearTimeout(timer);
  }, [alvo, src]);

  function mudou(fn: () => void) {
    fn();
    onChange?.();
  }

  return (
    <div className="space-y-6">
      <input type="hidden" name="paletaSlug" value={paleta} />
      <input type="hidden" name="corAccent" value={cor ?? ""} />
      <input type="hidden" name="baseClara" value={baseClara ? "true" : "false"} />

      <div className={cn("grid gap-6", !semPrevia && "xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]")}>
        <div className="space-y-6">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">Paleta</legend>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {CLASSICO_PALETAS.map((p) => {
                const t = getClassicoTokens(p.slug, null, baseClara);
                const ativa = p.slug === paleta;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    aria-pressed={ativa}
                    onClick={() => mudou(() => setPaleta(p.slug))}
                    className={cn(
                      "flex flex-col gap-2 text-left",
                      ativa ? "text-foreground" : "text-muted",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "flex w-full flex-col overflow-hidden border-2",
                        ativa ? "border-foreground" : "border-border",
                      )}
                    >
                      {/* topo */}
                      <span className="flex h-14 flex-col items-center justify-end gap-1 pb-2" style={{ background: t.base }}>
                        <span className="h-2 w-2/3" style={{ background: t.baseInk }} />
                        <span className="h-1 w-1/3" style={{ background: t.baseInk2 }} />
                      </span>
                      {/* faixa de serviços */}
                      <span className="flex flex-col gap-1.5 px-2 py-2" style={{ background: t.faixa }}>
                        {[0, 1].map((i) => (
                          <span key={i} className="flex items-center justify-between">
                            <span className="h-1.5 w-1/2" style={{ background: t.faixaInk }} />
                            <span className="h-2 w-3" style={{ background: t.faixaInk }} />
                          </span>
                        ))}
                      </span>
                      {/* botão */}
                      <span className="flex h-5 items-center justify-center" style={{ background: t.destaque }}>
                        <span className="h-1 w-1/3" style={{ background: t.destaqueInk }} />
                      </span>
                    </span>
                    <span className="text-sm font-semibold">{p.nome}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <p className="text-sm font-medium text-foreground">
              Cor da sua marca <span className="font-normal text-muted">(opcional)</span>
            </p>
            <p className="mt-1 text-xs text-muted">Troca só a cor de destaque (botões, preços e nota).</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <input
                type="color"
                aria-label="Escolher cor da marca"
                value={cor ?? tokens.paleta.destaque}
                onChange={(e) =>
                  mudou(() => {
                    const hex = e.target.value.toUpperCase();
                    setCor(hex);
                    setCorTexto(hex);
                  })
                }
                className="h-11 w-14 cursor-pointer border border-border bg-transparent p-1"
              />
              <input
                type="text"
                inputMode="text"
                aria-label="Código da cor"
                placeholder={tokens.paleta.destaque}
                value={corTexto}
                onChange={(e) => {
                  const valor = e.target.value;
                  setCorTexto(valor);
                  const hex = normalizeHexColor(valor);
                  if (hex) mudou(() => setCor(hex.toUpperCase()));
                }}
                className="h-11 w-32 border border-border bg-surface px-3 font-mono text-base text-foreground"
              />
              {cor ? (
                <button
                  type="button"
                  onClick={() =>
                    mudou(() => {
                      setCor(null);
                      setCorTexto("");
                    })
                  }
                  className="text-sm font-medium text-muted underline underline-offset-4 hover:text-foreground"
                >
                  Usar a cor da paleta
                </button>
              ) : null}
            </div>
            {cor && tokens.destaqueAjustado ? (
              <div role="status" className="mt-3 flex flex-wrap items-center gap-3 border border-border p-3 text-sm">
                <span className="font-medium text-foreground">Ajustamos o tom pra ficar legível</span>
                <span className="flex items-center gap-2 text-muted">
                  <span className="h-6 w-6 border border-border" style={{ background: tokens.destaqueOriginal }} />
                  {tokens.destaqueOriginal}
                  <span aria-hidden>→</span>
                  <span className="h-6 w-6 border border-border" style={{ background: tokens.destaque }} />
                  {tokens.destaque}
                </span>
              </div>
            ) : null}
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 border border-border p-4">
            <span>
              <span className="block text-sm font-medium text-foreground">Fundo claro</span>
              <span className="block text-xs text-muted">Inverte a página: fundo claro e faixas escuras.</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={baseClara}
              onChange={(e) => mudou(() => setBaseClara(e.target.checked))}
              className="h-6 w-11 shrink-0 cursor-pointer accent-[var(--accent)]"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="submit" className="plataforma-btn-coral inline-flex h-11 items-center justify-center px-6">
              Publicar
            </button>
            <button
              type="button"
              onClick={() =>
                mudou(() => {
                  setPaleta(DEFAULT_CLASSICO_PALETA);
                  setCor(null);
                  setCorTexto("");
                  setBaseClara(false);
                })
              }
              className="inline-flex h-11 items-center justify-center border border-border px-5 text-sm font-medium text-foreground hover:bg-[var(--color-background-secondary)]"
            >
              Voltar ao padrão
            </button>
          </div>
        </div>

        {semPrevia ? null : (
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-foreground">Prévia</p>
            <div className="inline-flex border border-border" role="group" aria-label="Tamanho da prévia">
              {(["celular", "computador"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={dispositivo === d}
                  onClick={() => setDispositivo(d)}
                  className={cn(
                    "h-9 px-3 text-sm font-medium capitalize",
                    dispositivo === d ? "bg-foreground text-background" : "text-muted",
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex justify-center overflow-hidden border border-border bg-[var(--color-background-secondary)] p-3">
            {dispositivo === "celular" ? (
              <iframe
                key="celular"
                title="Prévia do site no celular"
                src={src}
                className="h-[640px] w-[360px] max-w-full border-0 bg-black"
              />
            ) : (
              <div className="relative h-[450px] w-full overflow-hidden">
                <iframe
                  key="computador"
                  title="Prévia do site no computador"
                  src={src}
                  className="absolute left-0 top-0 origin-top-left border-0 bg-black"
                  style={{ width: 1440, height: 1125, transform: "scale(var(--escala-previa, 0.4))" }}
                  ref={(el) => {
                    if (!el?.parentElement) return;
                    const escala = el.parentElement.clientWidth / 1440;
                    el.style.setProperty("--escala-previa", String(escala));
                    el.parentElement.style.height = `${Math.round(1125 * escala)}px`;
                  }}
                />
              </div>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">A prévia mostra as mudanças antes de publicar. Só você vê.</p>
        </div>
        )}
      </div>
    </div>
  );
}
