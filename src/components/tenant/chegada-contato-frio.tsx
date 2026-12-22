"use client";

import { Check, Copy, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * Boas-vindas de quem veio do contato frio, logo depois de definir a senha
 * (?chegou=1): a página já está pronta — só conferir e divulgar.
 */
export function ChegadaContatoFrio({
  siteUrl,
  trialAte,
  hrefServicos,
  hrefHorarios,
}: {
  siteUrl: string;
  trialAte: string | null;
  hrefServicos: string;
  hrefHorarios: string;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [copiado, setCopiado] = useState(false);
  if (params.get("chegou") !== "1") return null;

  const fechar = () => router.replace(pathname);
  const ate = trialAte
    ? new Date(trialAte).toLocaleDateString("pt-BR", { day: "2-digit", month: "long" })
    : null;
  const host = siteUrl.replace(/^https?:\/\//, "");

  async function copiar() {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  const passo =
    "flex w-full items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-left text-[15px] font-medium text-foreground transition hover:bg-concreto/[0.04]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chegada-titulo"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-surface p-7 shadow-xl">
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar"
          className="absolute right-4 top-4 rounded-full p-1.5 text-aco hover:bg-concreto/[0.06]"
        >
          <X className="size-5" />
        </button>
        <h2 id="chegada-titulo" className="text-2xl font-bold text-foreground">
          Sua página já está no ar
        </h2>
        <a
          href={siteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 block truncate text-[15px] font-semibold text-accent hover:underline"
        >
          {host} ↗
        </a>
        {ate ? (
          <p className="mt-3 text-sm text-aco">
            Seu teste grátis vai até <strong className="text-foreground">{ate}</strong>. Sem cartão.
          </p>
        ) : null}
        <p className="mt-5 text-sm font-semibold text-foreground">Próximos passos</p>
        <div className="mt-2 space-y-2">
          <Link href={hrefServicos} className={passo} onClick={fechar}>
            1. Conferir serviços e preços <span aria-hidden>→</span>
          </Link>
          <Link href={hrefHorarios} className={passo} onClick={fechar}>
            2. Conferir horários <span aria-hidden>→</span>
          </Link>
          <button type="button" className={passo} onClick={copiar}>
            3. Copiar o link da página
            {copiado ? <Check className="size-4 text-accent" /> : <Copy className="size-4 text-aco" />}
          </button>
        </div>
        <button type="button" onClick={fechar} className="plataforma-btn-coral mt-6 h-12 w-full">
          Ir pro painel
        </button>
      </div>
    </div>
  );
}
