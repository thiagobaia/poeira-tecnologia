"use client";

import { VenderPacoteFolha } from "@/components/tenant/agendamento-acoes";
import { AgendamentoGaveta } from "@/components/tenant/agendamento-gaveta";
import { usePlanoAtivoCliente } from "@/components/tenant/servicos-agendamento-selecao";
import { Button } from "@/components/ui/button";
import { CalendarPlus, Package } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Na ficha do cliente: "Novo agendamento" com o cliente já escolhido e, na
 * estética, "Vender pacote" com o saldo de sessões à vista.
 */
export function ClienteFichaAtalhos({
  tenantSlug,
  clienteId,
  clienteNome,
  comPacote = false,
  petId,
}: {
  tenantSlug: string;
  clienteId: string;
  clienteNome: string;
  comPacote?: boolean;
  /** Pet já escolhido na gaveta (ficha do pet). */
  petId?: string;
}) {
  const router = useRouter();
  const [gaveta, setGaveta] = useState(false);
  const [pacote, setPacote] = useState(false);
  const [versao, setVersao] = useState(0);

  return (
    <>
      {comPacote ? (
        <Button type="button" variant="secondary" size="sm" onClick={() => setPacote(true)} className="min-h-11 gap-2 px-5">
          <Package className="h-4 w-4" aria-hidden />
          Vender pacote
        </Button>
      ) : null}
      <Button type="button" size="sm" onClick={() => setGaveta(true)} className="min-h-11 gap-2 px-5">
        <CalendarPlus className="h-4 w-4" aria-hidden />
        Novo agendamento
      </Button>
      {comPacote ? <SaldoPacote key={versao} tenantSlug={tenantSlug} clienteId={clienteId} /> : null}
      {gaveta ? (
        <AgendamentoGaveta
          tenantSlug={tenantSlug}
          modo="novo"
          prefill={{ clienteId, clienteNome, petId }}
          onClose={() => setGaveta(false)}
        />
      ) : null}
      {pacote ? (
        <VenderPacoteFolha
          tenantSlug={tenantSlug}
          clienteId={clienteId}
          clienteNome={clienteNome}
          onClose={() => setPacote(false)}
          onVendido={() => {
            setVersao((v) => v + 1);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

/** Saldo de sessões do pacote ativo (recarrega a cada venda pela `key`). */
function SaldoPacote({ tenantSlug, clienteId }: { tenantSlug: string; clienteId: string }) {
  const { plano } = usePlanoAtivoCliente(tenantSlug, clienteId);
  if (!plano?.temPlano) return null;
  return (
    <p className="basis-full text-sm text-foreground" data-saldo-sessoes>
      Pacote <strong className="font-semibold">{plano.planoNome}</strong>
      {plano.usosRestantes != null ? ` · ${plano.usosRestantes} sessões restantes` : ""}
    </p>
  );
}
