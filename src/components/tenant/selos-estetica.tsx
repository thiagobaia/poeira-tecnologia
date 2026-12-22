"use client";

import { buscarStatusFichaEstetica } from "@/actions/tenant/anamnese";
import { ClienteAnamneseTab } from "@/components/tenant/anamnese/cliente-anamnese-tab";
import { ClienteTermosTab } from "@/components/tenant/termos/cliente-termos-tab";
import { Sheet } from "@/components/ui/sheet";
import { subSegmentoExigeTermo } from "@/lib/termos-templates-padrao";
import { ClipboardList, FileSignature } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Selos "Falta anamnese" / "Falta termo" no card do atendimento;
 * tocar abre o formulário numa gaveta, sem sair da tela.
 */
export function SelosEstetica({
  tenantSlug,
  clienteId,
  clienteNome,
  subSegmento,
}: {
  tenantSlug: string;
  clienteId: string;
  clienteNome: string;
  subSegmento?: string | null;
}) {
  const [status, setStatus] = useState<{
    temAnamnese: boolean;
    temTermo: boolean;
  } | null>(null);
  const [aberto, setAberto] = useState<"anamnese" | "termos" | null>(null);

  const carregar = useCallback(() => {
    void buscarStatusFichaEstetica(tenantSlug, clienteId).then(setStatus);
  }, [tenantSlug, clienteId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  if (!status) return null;
  const faltaAnamnese = !status.temAnamnese;
  const faltaTermo = subSegmentoExigeTermo(subSegmento) && !status.temTermo;
  if (!faltaAnamnese && !faltaTermo && !aberto) return null;

  const selo = "selo-pet gap-1.5 transition-opacity hover:opacity-80";

  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {faltaAnamnese ? (
          <button
            type="button"
            className={selo}
            data-tipo="atencao"
            onClick={() => setAberto("anamnese")}
          >
            <ClipboardList size={13} aria-hidden />
            Falta anamnese
          </button>
        ) : null}
        {faltaTermo ? (
          <button
            type="button"
            className={selo}
            data-tipo="atencao"
            onClick={() => setAberto("termos")}
          >
            <FileSignature size={13} aria-hidden />
            Falta termo
          </button>
        ) : null}
      </div>
      {aberto && typeof document !== "undefined"
        ? createPortal(
            <Sheet
              open
              className="gaveta-ficha"
              onClose={() => {
                setAberto(null);
                carregar();
              }}
              title={
                aberto === "termos" ? "Termo de consentimento" : "Anamnese"
              }
              description={clienteNome}
            >
              {aberto === "anamnese" ? (
                <ClienteAnamneseTab
                  tenantSlug={tenantSlug}
                  clienteId={clienteId}
                />
              ) : null}
              {aberto === "termos" ? (
                <ClienteTermosTab
                  tenantSlug={tenantSlug}
                  clienteId={clienteId}
                />
              ) : null}
            </Sheet>,
            // Dentro do painel: fora dele a gaveta perde as cores e as pílulas.
            document.querySelector(".tenant-layout-root") ?? document.body,
          )
        : null}
    </>
  );
}
