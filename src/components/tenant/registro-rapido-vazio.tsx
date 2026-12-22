"use client";

import type { RegistroRapidoResultado } from "@/actions/tenant/registro-rapido";
import { ModuloVazioBloco } from "@/components/tenant/modulo-vazio";
import { RegistroRapidoModal } from "@/components/tenant/registro-rapido-modal";
import { PageHeader } from "@/components/ui/page-header";
import {
  type PremiumAccentContext,
} from "@/components/ui/premium-card";
import type { ServicoRegistro } from "@/lib/painel-dinheiro";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

/**
 * Empty state dos módulos para a barbearia vinda do diagnóstico: o wrapper
 * padrão do módulo, uma frase e o mesmo registro rápido do painel.
 */
export function RegistroRapidoVazio({
  titulo,
  context,
  tenantSlug,
  servicos,
  icone,
  texto,
  botao = "Registrar atendimento →",
}: {
  titulo: string;
  icone: ReactNode;
  context: PremiumAccentContext;
  tenantSlug: string;
  servicos: ServicoRegistro[];
  texto: string;
  /** null = sem botão (ex.: Clientes, que nascem do atendimento). */
  botao?: string | null;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);

  function aoRegistrar(r: RegistroRapidoResultado) {
    setAberto(false);
    toast.success(r.message);
    router.refresh();
  }

  return (
    <main>
      <section>
        <PageHeader title={titulo} />
        <ModuloVazioBloco icone={icone} titulo={titulo} texto={texto}>
          {botao ? (
            <button
              type="button"
              onClick={() => setAberto(true)}
              className="plataforma-btn-coral h-11 px-6"
            >
              {botao}
            </button>
          ) : null}
        </ModuloVazioBloco>
      </section>
      {aberto ? (
        <RegistroRapidoModal
          tenantSlug={tenantSlug}
          servicos={servicos}
          onClose={() => setAberto(false)}
          onRegistrado={aoRegistrar}
        />
      ) : null}
    </main>
  );
}
