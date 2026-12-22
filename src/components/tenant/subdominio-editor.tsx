"use client";

import { salvarSlug } from "@/actions/tenant/subdominio";
import { cn } from "@/lib/cn";
import {
  SubdominioCampo,
  urlComNovoSlug,
  useDisponibilidadeSlug,
} from "@/components/tenant/subdominio-campo";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/** Meu Site: troca o endereço {slug}.poeira.tech direto daqui. */
export function SubdominioEditor({
  tenantSlug,
  empilhado = false,
}: {
  tenantSlug: string;
  /** Coluna estreita (editor do Meu Site): campo em cima, botão embaixo. */
  empilhado?: boolean;
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(tenantSlug);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const estado = useDisponibilidadeSlug(tenantSlug, slug);
  const mudou = slug !== tenantSlug;

  function salvar() {
    setErro(null);
    start(async () => {
      const r = await salvarSlug(tenantSlug, slug);
      if (!r.success || !r.slug) {
        setErro(r.message);
        return;
      }
      toast.success("Endereço atualizado.");
      const url = new URL(urlComNovoSlug(tenantSlug, r.slug), window.location.href);
      if (url.origin === window.location.origin) {
        router.replace(`${url.pathname}${url.search}`);
      } else {
        window.location.assign(url.toString());
      }
    });
  }

  return (
    <form
      className={empilhado ? undefined : "mt-4 border-t border-concreto/10 pt-4"}
      onSubmit={(e) => {
        e.preventDefault();
        if (mudou && estado.tipo === "ok" && !pendente) salvar();
      }}
    >
      <label
        htmlFor="meu-site-subdominio"
        className="mb-1.5 block text-sm font-semibold text-concreto"
      >
        Personalizar endereço
      </label>
      <div className={cn("flex flex-col gap-3", !empilhado && "sm:flex-row sm:items-start")}>
        <div className="min-w-0 flex-1">
          <SubdominioCampo
            id="meu-site-subdominio"
            valor={slug}
            onChange={(v) => {
              setErro(null);
              setSlug(v);
            }}
            estado={
              erro
                ? { tipo: "erro", message: erro }
                : mudou
                  ? estado
                  : { tipo: "vazio" }
            }
          />
        </div>
        <button
          type="submit"
          disabled={!mudou || estado.tipo !== "ok" || pendente}
          className="plataforma-btn-coral h-12 shrink-0 px-6 disabled:opacity-50"
        >
          {pendente ? "Salvando…" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
