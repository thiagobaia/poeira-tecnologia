"use client";

import {
  atualizarItemPortfolio,
  criarItemPortfolio,
  listarOpcoesPortfolio,
} from "@/actions/tenant/portfolio";
import { PortfolioForm } from "@/components/tenant/portfolio/portfolio-form";
import { PortfolioFormModal } from "@/components/tenant/portfolio/portfolio-form-modal";
import type { PortfolioFormPrefill } from "@/components/tenant/portfolio/portfolio-form";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

type Opcao = { id: string; nome: string };

export function PortfolioAtalhoButton({
  tenantSlug,
  prefill,
}: {
  tenantSlug: string;
  prefill: PortfolioFormPrefill;
}) {
  const [aberto, setAberto] = useState(false);
  const [servicos, setServicos] = useState<Opcao[]>([]);
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!aberto) return;
    void listarOpcoesPortfolio(tenantSlug).then((opcoes) => {
      setServicos(opcoes.servicos);
      setProfissionais(opcoes.profissionais);
    });
  }, [aberto, tenantSlug]);

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="btn-suave whitespace-nowrap"
      >
        Pôr no portfólio
      </button>
      {aberto ? (
        <PortfolioFormModal
          title="Novo trabalho"
          onClose={() => setAberto(false)}
        >
          <PortfolioForm
            tenantSlug={tenantSlug}
            prefill={prefill}
            servicos={servicos}
            profissionais={profissionais}
            pending={pending}
            onCancel={() => setAberto(false)}
            onSubmit={async (formData) => {
              startTransition(async () => {
                const result = await criarItemPortfolio(tenantSlug, formData);
                if (result.success) {
                  toast.success(result.message);
                  setAberto(false);
                } else {
                  toast.error(result.message);
                }
              });
            }}
          />
        </PortfolioFormModal>
      ) : null}
    </>
  );
}
