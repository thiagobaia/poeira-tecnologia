"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** Copiar com confirmação no próprio botão; falha vira toast. */
export function BotaoCopiar({
  texto,
  rotulo = "Copiar",
  variante = "azul",
  className = "",
}: {
  texto: string;
  rotulo?: string;
  variante?: "azul" | "suave" | "branco";
  className?: string;
}) {
  const [ok, setOk] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setOk(true);
      setTimeout(() => setOk(false), 1600);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie.");
    }
  }
  return (
    <button type="button" className={`cx-botao cx-botao--${variante} ${className}`} onClick={copiar} aria-live="polite">
      {ok ? <Check size={17} strokeWidth={2.2} aria-hidden="true" /> : <Copy size={17} strokeWidth={1.8} aria-hidden="true" />}
      {ok ? "Copiado" : rotulo}
    </button>
  );
}
