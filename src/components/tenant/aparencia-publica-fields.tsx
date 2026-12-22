"use client";

import { TemaMiniatura, temMiniatura } from "@/components/tenant/tema-miniatura";
import { cn } from "@/lib/cn";
import {
  getAccentTextColor,
  normalizeHexColor,
  STORE_ACCENT_PRESETS,
} from "@/lib/store-accent";
import {
  TENANT_PALETAS,
  temasDoNicho,
  type PaletaSlug,
  type TemaSlug,
  type TenantTema,
} from "@/lib/tenant-site-themes";
import { ClassicoAparenciaEditor } from "@/components/tenant/classico-aparencia-editor";
import { corPropriaDoClassico, type ClassicoPaletaSlug } from "@/lib/tenant-site-themes";
import { Lock } from "lucide-react";
import { useState } from "react";

export type AparenciaItemStatus = {
  slug: string;
  premium: boolean;
  liberado: boolean;
  congelado?: boolean;
};

type AparenciaPublicaFieldsProps = {
  temaSlug: TemaSlug;
  paletaSlug: PaletaSlug;
  corAccent?: string | null;
  temasStatus: AparenciaItemStatus[];
  paletasStatus: AparenciaItemStatus[];
  temaError?: string;
  paletaError?: string;
  corAccentError?: string;
  nicho?: string | null;
  /** Clássico: paleta própria, base invertida e prévia ao vivo. */
  paletaClassico?: ClassicoPaletaSlug;
  baseClara?: boolean;
  previewHref?: string;
  /** Editor do Meu Site: sem prévia própria (a prévia ao vivo fica ao lado). */
  semPrevia?: boolean;
  /** Avisa a cada escolha (o editor lê os campos e atualiza a prévia). */
  onChange?: () => void;
};

function resolveInitialAccent(
  corAccent: string | null | undefined,
  paletaSlug: PaletaSlug,
): string {
  return (
    normalizeHexColor(corAccent) ??
    TENANT_PALETAS.find((p) => p.slug === paletaSlug)?.accent ??
    STORE_ACCENT_PRESETS[0]
  );
}

export function AparenciaPublicaFields({
  temaSlug: initialTemaSlug,
  paletaSlug: initialPaletaSlug,
  corAccent: initialCorAccent,
  temasStatus,
  temaError,
  corAccentError,
  nicho,
  paletaClassico = "latao",
  baseClara = false,
  previewHref = "/",
  semPrevia = false,
  onChange,
}: AparenciaPublicaFieldsProps) {
  const catalogo = temasDoNicho(nicho, initialTemaSlug);
  const temaInicial = catalogo.some((tema) => tema.slug === initialTemaSlug)
    ? initialTemaSlug
    : (catalogo[0]?.slug ?? initialTemaSlug);
  const [selectedTema, setSelectedTema] = useState<TemaSlug>(temaInicial);
  const [selectedAccent, setSelectedAccent] = useState(
    resolveInitialAccent(initialCorAccent, initialPaletaSlug),
  );

  const statusTema = Object.fromEntries(
    temasStatus.map((item) => [item.slug, item]),
  );

  return (
    <section className="space-y-6 border-t border-border pt-6">
      <input type="hidden" name="temaSlug" value={selectedTema} />
      {selectedTema === "classico" ? null : (
        <>
          {/* Mantém paleta legada estável; o accent customizado é a fonte da verdade. */}
          <input type="hidden" name="paletaSlug" value={initialPaletaSlug} />
          <input type="hidden" name="corAccent" value={selectedAccent} />
        </>
      )}

      <div>
        <h3 className="text-base font-semibold text-foreground">
          Aparência da página pública
        </h3>
        <p className="mt-1 text-sm text-muted">
          Escolha o estilo visual e a cor de destaque da sua página para clientes.
          {nicho === "ESTETICA"
            ? " Os temas abaixo são exclusivos de estética."
            : ""}
        </p>
      </div>

      <TemaSelector
        initialSlug={initialTemaSlug}
        selectedSlug={selectedTema}
        accentColor={selectedAccent}
        statusBySlug={statusTema}
        onSelect={(slug) => {
          setSelectedTema(slug);
          onChange?.();
        }}
        error={temaError}
        nicho={nicho}
      />
      {selectedTema === "classico" ? (
        <ClassicoAparenciaEditor
          paletaInicial={paletaClassico}
          corInicial={initialTemaSlug === "classico" ? corPropriaDoClassico(initialCorAccent) : null}
          baseClaraInicial={baseClara}
          previewHref={previewHref}
          semPrevia={semPrevia}
          onChange={onChange}
        />
      ) : (
        <AccentColorPicker
          selectedAccent={selectedAccent}
          onSelect={(cor) => {
            setSelectedAccent(cor);
            onChange?.();
          }}
          error={corAccentError}
        />
      )}
    </section>
  );
}

function handleDesbloquear(tipo: "TEMAS" | "PALETAS" = "TEMAS") {
  window.location.href = `/dashboard?aba=pacotes&tipo=${tipo}`;
}

function TemaSelector({
  initialSlug,
  selectedSlug,
  accentColor,
  statusBySlug,
  onSelect,
  error,
  nicho,
}: {
  initialSlug: TemaSlug;
  selectedSlug: TemaSlug;
  accentColor: string;
  statusBySlug: Record<string, AparenciaItemStatus | undefined>;
  onSelect: (slug: TemaSlug) => void;
  error?: string;
  nicho?: string | null;
}) {
  const temas = temasDoNicho(nicho, initialSlug);
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-foreground">Tema</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {temas.map((tema) => {
          const status = statusBySlug[tema.slug];
          const congelado = Boolean(status?.congelado);
          const bloqueado = status ? !status.liberado : false;

          return (
            <TemaCard
              key={tema.slug}
              tema={tema}
              initialSelected={initialSlug}
              isSelected={selectedSlug === tema.slug}
              accentColor={accentColor}
              nicho={nicho}
              bloqueado={bloqueado}
              congelado={congelado}
              onSelect={onSelect}
            />
          );
        })}
      </div>
      {error ? <p className="text-sm text-error">{error}</p> : null}
    </div>
  );
}

function TemaCard({
  tema,
  initialSelected,
  isSelected,
  accentColor,
  nicho,
  bloqueado,
  congelado,
  onSelect,
}: {
  tema: TenantTema;
  initialSelected: TemaSlug;
  isSelected: boolean;
  accentColor: string;
  nicho?: string | null;
  bloqueado: boolean;
  congelado: boolean;
  onSelect: (slug: TemaSlug) => void;
}) {
  return (
    <div className={cn("flex flex-col gap-2", bloqueado ? "opacity-55" : "")}>
      <label
        className={cn(
          "group flex flex-col gap-2",
          bloqueado ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        <input
          type="radio"
          value={tema.slug}
          defaultChecked={tema.slug === initialSelected}
          disabled={bloqueado}
          className="sr-only"
          onChange={() => {
            if (!bloqueado) {
              onSelect(tema.slug);
            }
          }}
        />
        <div
          className={cn(
            "relative min-h-[110px] min-w-[160px] overflow-hidden rounded-lg border-2 transition-colors",
            isSelected && !bloqueado
              ? "border-current"
              : "border-border group-hover:border-border/80",
          )}
          style={isSelected && !bloqueado ? { borderColor: accentColor } : undefined}
        >
          <TemaThumbnail slug={tema.slug} accentColor={accentColor} nicho={nicho} />
          {bloqueado ? (
            <div className="absolute inset-0 flex items-center justify-center bg-background/55">
              <Lock className="size-6 text-foreground" aria-hidden />
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-foreground">{tema.nome}</span>
          {bloqueado ? (
            <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_15%,transparent)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">
              {congelado ? "Congelado" : "Exclusivo"}
            </span>
          ) : isSelected ? (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
              style={{
                color: accentColor,
                backgroundColor: `color-mix(in srgb, ${accentColor} 12%, transparent)`,
              }}
            >
              Ativo
            </span>
          ) : null}
        </div>
      </label>
      {bloqueado ? (
        congelado ? (
          <p className="text-xs text-muted">
            Confirme seu pagamento para reativar.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => handleDesbloquear("TEMAS")}
            className="text-left text-xs font-semibold text-foreground underline-offset-2 hover:underline"
          >
            Desbloquear
          </button>
        )
      ) : null}
    </div>
  );
}

function TemaThumbnail({
  slug,
  accentColor,
  nicho,
}: {
  slug: TemaSlug;
  accentColor: string;
  nicho?: string | null;
}) {
  if (temMiniatura(slug)) return <TemaMiniatura slug={slug} cor={accentColor} nicho={nicho} />;

  if (slug === "quintal") {
    return (
      <div aria-hidden className="flex h-full min-h-[110px] w-full flex-col bg-[#FFF9E8]">
        <div className="flex flex-1 items-end gap-2 overflow-hidden bg-[#FFBE2E] px-2.5">
          <div className="flex-1 space-y-1 self-center">
            <div className="h-2 w-full rounded-sm bg-[#14203A]" />
            <div className="h-2 w-2/3 rounded-sm bg-[#14203A]" />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/temas/quintal/shiba.webp" alt="" loading="lazy" className="h-14 w-auto" />
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-2">
          <div className="h-5 rounded-md bg-[#CFE0FF]" />
          <div className="h-5 rounded-md bg-[#14203A]" />
          <div className="h-5 rounded-md bg-[#CFE0FF]" />
        </div>
      </div>
    );
  }

  if (slug === "atelie") {
    return (
      <div aria-hidden className="relative flex h-full min-h-[110px] w-full items-end gap-2 overflow-hidden bg-[#F1E1E1] px-3">
        <div className="absolute -left-4 bottom-[-18px] size-16 rounded-full bg-[#E6D2C9]" />
        <div className="relative flex-1 space-y-1.5 self-center">
          <div className="h-1.5 w-full rounded-sm bg-[#2B1D1E]" />
          <div className="h-1.5 w-3/4 rounded-sm bg-[#2B1D1E]" />
          <div className="h-3 w-9 rounded-full bg-[#A0676B]" />
        </div>
        <div className="relative h-20 w-14 rounded-t-full bg-[#B8868A]" />
      </div>
    );
  }

  return (
    <div aria-hidden className="flex h-full min-h-[110px] w-full flex-col bg-[#FFF8F0]">
      <div className="flex h-5 items-center px-2">
        <div className="h-1.5 w-6 rounded-sm bg-[#1A1208]/20" />
      </div>
      <div className="relative mx-2 flex-1 overflow-hidden rounded-sm bg-[#1A1208]/25">
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#1A1208]/60 to-transparent" />
        <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1">
          <div className="h-px w-2" style={{ backgroundColor: accentColor }} />
          <div className="h-1 w-8 rounded-sm bg-white/80" />
        </div>
      </div>
      <div className="grid flex-1 grid-cols-2 gap-1 p-2">
        <div className="rounded-sm border" style={{ borderColor: accentColor }} />
        <div className="rounded-sm bg-[#F0E8DC]" />
      </div>
      <div className="h-4 bg-[#1A1208]" />
    </div>
  );
}

function AccentColorPicker({
  selectedAccent,
  onSelect,
  error,
}: {
  selectedAccent: string;
  onSelect: (hex: string) => void;
  error?: string;
}) {
  const selectedNormalized =
    normalizeHexColor(selectedAccent) ?? STORE_ACCENT_PRESETS[0];
  const [hexDraft, setHexDraft] = useState(selectedNormalized.replace(/^#/, ""));
  const isCustom = !STORE_ACCENT_PRESETS.some(
    (c) => c.toUpperCase() === selectedNormalized.toUpperCase(),
  );
  const checkColor = getAccentTextColor(selectedNormalized);

  function applyHex(raw: string) {
    const normalized = normalizeHexColor(raw.startsWith("#") ? raw : `#${raw}`);
    if (normalized) {
      onSelect(normalized);
      setHexDraft(normalized.replace(/^#/, ""));
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-foreground">Paleta de cores</p>
        <p className="mt-1 text-xs text-muted">
          Define a cor de destaque (botões, ícones e links). O restante do tema permanece igual.
        </p>
      </div>

      <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
        {STORE_ACCENT_PRESETS.map((color) => {
          const isSelected = color.toUpperCase() === selectedNormalized.toUpperCase();
          return (
            <button
              key={color}
              type="button"
              aria-label={`Selecionar cor ${color}`}
              aria-pressed={isSelected}
              onClick={() => applyHex(color)}
              className={cn(
                "relative mx-auto flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform",
                isSelected
                  ? "scale-110 border-foreground"
                  : "border-transparent hover:scale-105",
              )}
              style={{ backgroundColor: color }}
            >
              {isSelected ? (
                <svg
                  aria-hidden
                  viewBox="0 0 16 16"
                  className="h-4 w-4 drop-shadow-sm"
                  fill="none"
                  stroke={checkColor}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                </svg>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">Cor personalizada</p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="color"
            aria-label="Seletor de cor"
            value={selectedNormalized}
            onChange={(event) => applyHex(event.target.value)}
            className="h-10 w-12 cursor-pointer rounded border border-border bg-transparent p-1"
          />
          <div className="flex items-center gap-1 rounded-xl border border-border px-3 py-2">
            <span className="text-sm text-muted">#</span>
            <input
              type="text"
              inputMode="text"
              spellCheck={false}
              aria-label="Hexadecimal da cor"
              placeholder="2563EB"
              value={hexDraft}
              onChange={(event) => {
                const raw = event.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 6);
                setHexDraft(raw);
                if (raw.length === 3 || raw.length === 6) {
                  applyHex(`#${raw}`);
                }
              }}
              className="w-24 bg-transparent text-sm uppercase outline-none"
            />
          </div>
          {isCustom ? (
            <span className="text-xs text-muted">Personalizada</span>
          ) : null}
        </div>
      </div>

      {error ? <p className="text-sm text-error">{error}</p> : null}
    </div>
  );
}
