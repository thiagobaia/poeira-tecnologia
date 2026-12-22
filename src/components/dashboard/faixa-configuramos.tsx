"use client";

import { registrarPedidoConfiguracao } from "@/actions/tenant/pedido-configuracao";
import { useState, useSyncExternalStore } from "react";

const CHAVE = "plataforma_configuramos_oculto_ate";
const TRES_DIAS_MS = 3 * 24 * 60 * 60 * 1000;

function semAssinatura() {
  return () => undefined;
}

function lerOcultaPorStorage(): boolean {
  try {
    return Number(window.localStorage.getItem(CHAVE) ?? 0) > Date.now();
  } catch {
    // Sem storage: mostra, e "Agora não" esconde só nesta sessão.
    return false;
  }
}

/** Oferta "a gente configura pra você" para quem ainda não configurou o básico. */
export function FaixaConfiguramos({
  tenantSlug,
  whatsappUrl,
}: {
  tenantSlug: string;
  whatsappUrl: string;
}) {
  // No servidor começa oculta; no cliente lê o storage, sem piscar.
  const ocultaPorStorage = useSyncExternalStore(semAssinatura, lerOcultaPorStorage, () => true);
  const [dispensada, setDispensada] = useState(false);
  const visivel = !ocultaPorStorage && !dispensada;

  if (!visivel) return null;

  function agoraNao() {
    try {
      window.localStorage.setItem(CHAVE, String(Date.now() + TRES_DIAS_MS));
    } catch {
      // ignora
    }
    setDispensada(true);
  }

  return (
    <div className="shrink-0 border-b border-[color-mix(in_srgb,var(--color-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_14%,var(--background))]">
      <div className="container-tenant flex flex-wrap items-center justify-between gap-3 py-3 text-[15px] text-foreground">
        <div>
          <p className="font-semibold">Quer que a gente deixe tudo pronto pra você?</p>
          <p>
            Manda teus serviços, preços e horários no WhatsApp e a gente configura. Sem
            custo.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={agoraNao}
            className="rounded-lg px-3 py-1.5 font-medium text-foreground underline-offset-2 hover:underline"
          >
            Agora não
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              registrarPedidoConfiguracao(tenantSlug).catch(() => undefined);
            }}
            className="rounded-lg bg-[var(--color-accent)] px-3 py-1.5 font-semibold text-white"
          >
            Chamar no WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
