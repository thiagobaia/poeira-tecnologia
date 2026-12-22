"use client";

import { WhatsappConexao } from "@/components/tenant/whatsapp-conexao";
import { Panel } from "@/components/ui/panel";

type ConfiguracoesWhatsappConexaoProps = {
  tenantSlug: string;
  onEstadoChange?: (conectado: boolean) => void;
};

/** Configurações → WhatsApp: a mesma conexão de Conversas (QR Code ou API oficial). */
export function ConfiguracoesWhatsappConexao({ tenantSlug, onEstadoChange }: ConfiguracoesWhatsappConexaoProps) {
  return (
    <Panel title="Conexão do WhatsApp">
      <div className="max-w-xl">
        <WhatsappConexao tenant={tenantSlug} onMudou={onEstadoChange} />
      </div>
    </Panel>
  );
}
