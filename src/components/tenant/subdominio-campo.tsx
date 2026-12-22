"use client";

import { MARCA } from "@/marca";
import { verificarSlug } from "@/actions/tenant/subdominio";
import { cn } from "@/lib/cn";
import { erroFormatoSlug, limparSlugDigitado } from "@/lib/subdominio-slug";
import { useEffect, useId, useState } from "react";

export type EstadoSlug =
  | { tipo: "vazio" }
  | { tipo: "verificando" }
  | { tipo: "ok" }
  | { tipo: "erro"; message: string };

/**
 * Checa formato na hora e disponibilidade no servidor (debounce). Devolve o
 * estado pra quem usa decidir se libera o botão de salvar.
 */
export function useDisponibilidadeSlug(
  tenantSlug: string,
  slug: string,
): EstadoSlug {
  const [remoto, setRemoto] = useState<{ slug: string; estado: EstadoSlug } | null>(
    null,
  );
  const erroLocal = slug ? erroFormatoSlug(slug) : null;

  useEffect(() => {
    if (!slug || erroLocal) return;
    let cancelado = false;
    const t = window.setTimeout(async () => {
      try {
        const r = await verificarSlug(tenantSlug, slug);
        if (cancelado) return;
        setRemoto({
          slug,
          estado: r.disponivel
            ? { tipo: "ok" }
            : { tipo: "erro", message: r.message ?? "Endereço indisponível." },
        });
      } catch {
        if (!cancelado) {
          setRemoto({
            slug,
            estado: { tipo: "erro", message: "Não deu pra verificar agora." },
          });
        }
      }
    }, 350);
    return () => {
      cancelado = true;
      window.clearTimeout(t);
    };
  }, [tenantSlug, slug, erroLocal]);

  if (!slug) return { tipo: "vazio" };
  if (erroLocal) return { tipo: "erro", message: erroLocal };
  if (remoto?.slug === slug) return remoto.estado;
  return { tipo: "verificando" };
}

/** URL atual trocando o slug antigo pelo novo (painel em /app/{slug} ou no subdomínio). */
export function urlComNovoSlug(antigo: string, novo: string): string {
  const { protocol, host, pathname, search } = window.location;
  const prefixo = `/app/${antigo}`;
  if (pathname === prefixo || pathname.startsWith(`${prefixo}/`)) {
    return `/app/${novo}${pathname.slice(prefixo.length)}${search}`;
  }
  if (host.startsWith(`${antigo}.`)) {
    return `${protocol}//${novo}.${host.slice(antigo.length + 1)}${pathname}${search}`;
  }
  return `/app/${novo}${pathname}${search}`;
}

export function SubdominioCampo({
  id,
  valor,
  onChange,
  estado,
  grande = false,
  autoFocus = false,
  escuro = false,
  placeholder = "sua-barbearia",
}: {
  id?: string;
  valor: string;
  onChange: (slug: string) => void;
  estado: EstadoSlug;
  /** Versão das telas de primeira vez (fonte maior). */
  grande?: boolean;
  autoFocus?: boolean;
  /** Telas de primeira entrada (fundo escuro). */
  escuro?: boolean;
  placeholder?: string;
}) {
  const idGerado = useId();
  const inputId = id ?? idGerado;
  const msgId = `${inputId}-msg`;

  return (
    <div>
      <div
        className={cn(
          "flex items-center overflow-hidden rounded-xl border focus-within:ring-2",
          escuro ? "border-[1.5px] bg-white/[0.06]" : "bg-surface",
          estado.tipo === "erro"
            ? "border-red-500/60 focus-within:ring-red-500/20"
            : escuro
              ? "border-white/30 focus-within:border-[#e3b160] focus-within:ring-[#e3b160]/25"
              : "border-concreto/15 focus-within:border-accent focus-within:ring-accent/25",
        )}
      >
        <input
          id={inputId}
          value={valor}
          onChange={(e) => onChange(limparSlugDigitado(e.target.value))}
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          aria-describedby={msgId}
          aria-invalid={estado.tipo === "erro" || undefined}
          placeholder={placeholder}
          className={cn(
            "min-w-0 flex-1 bg-transparent px-4 focus:outline-none",
            escuro
              ? "text-[#f2ece2] placeholder:text-white/40"
              : "text-foreground placeholder:text-aco/60",
            grande ? "h-14 text-lg" : "h-12 text-base",
          )}
        />
        <span
          className={cn(
            "shrink-0 pr-4",
            escuro ? "text-white/60" : "text-aco",
            grande ? "text-lg" : "text-base",
          )}
        >
          .{MARCA.dominio.endsWith(".invalid") ? "seudominio.com.br" : MARCA.dominio}
        </span>
      </div>
      <p className={cn("mt-2 break-all text-sm", escuro ? "text-white/65" : "text-aco")}>
        Seu site:{" "}
        <strong className={cn("font-semibold", escuro ? "text-[#f2ece2]" : "text-foreground")}>
          {valor || placeholder}.{MARCA.dominio.endsWith(".invalid") ? "seudominio.com.br" : MARCA.dominio}
        </strong>
      </p>
      <p
        id={msgId}
        aria-live="polite"
        className={cn(
          "mt-1 min-h-5 text-sm",
          estado.tipo === "erro"
            ? escuro
              ? "text-[#f08a7a]"
              : "plataforma-texto-perigo"
            : escuro
              ? "text-[#8fd19e]"
              : "plataforma-texto-sucesso",
        )}
      >
        {estado.tipo === "erro"
          ? estado.message
          : estado.tipo === "ok"
            ? "Disponível ✓"
            : estado.tipo === "verificando"
              ? <span className={escuro ? "text-white/60" : "text-aco"}>Verificando…</span>
              : null}
      </p>
    </div>
  );
}
