"use client";

import {
  atualizarItemPortfolio,
  criarItemPortfolio,
  listarItensPortfolioCliente,
  listarOpcoesPortfolio,
} from "@/actions/tenant/portfolio";
import { PortfolioForm } from "@/components/tenant/portfolio/portfolio-form";
import { PortfolioFormModal } from "@/components/tenant/portfolio/portfolio-form-modal";
import { PortfolioItemCard } from "@/components/tenant/portfolio/portfolio-item-card";
import { Button } from "@/components/ui/button";
import type { PortfolioItemListagem } from "@/lib/portfolio";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

type Opcao = { id: string; nome: string };

export function PortfolioClienteTab({
  tenantSlug,
  clienteId,
  clienteNome,
}: {
  tenantSlug: string;
  clienteId: string;
  clienteNome: string;
}) {
  const [itens, setItens] = useState<PortfolioItemListagem[]>([]);
  const [servicos, setServicos] = useState<Opcao[]>([]);
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<PortfolioItemListagem | null>(null);
  const [pending, startTransition] = useTransition();

  const carregar = useCallback(async () => {
    setCarregando(true);
    const lista = await listarItensPortfolioCliente(tenantSlug, clienteId);
    setItens(lista);
    setCarregando(false);
  }, [clienteId, tenantSlug]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    void listarOpcoesPortfolio(tenantSlug).then((opcoes) => {
      setServicos(opcoes.servicos);
      setProfissionais(opcoes.profissionais);
    });
  }, [tenantSlug]);

  function fecharForm() {
    setFormAberto(false);
    setEditando(null);
  }

  function handleSubmit(formData: FormData) {
    formData.set("clienteId", clienteId);
    startTransition(async () => {
      const result = editando
        ? await atualizarItemPortfolio(tenantSlug, editando.id, formData)
        : await criarItemPortfolio(tenantSlug, formData);
      if (result.success) {
        toast.success(result.message);
        fecharForm();
        await carregar();
      } else {
        toast.error(result.message);
      }
    });
  }

  if (carregando) {
    return <p className="cartao cartao-apoio px-5 py-12 text-center text-[15px]">Carregando…</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={() => setFormAberto(true)}>
          Novo trabalho
        </Button>
      </div>

      {itens.length === 0 ? (
        <p className="cartao cartao-apoio px-5 py-12 text-center text-[15px]">Nenhum trabalho com esta cliente ainda.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {itens.map((item) => (
            <PortfolioItemCard
              key={item.id}
              tenantSlug={tenantSlug}
              item={item}
              pending={pending}
              onEdit={(selecionado) => {
                setEditando(selecionado);
                setFormAberto(true);
              }}
              onChanged={() => void carregar()}
            />
          ))}
        </div>
      )}

      {formAberto ? (
        <PortfolioFormModal
          title={editando ? "Editar item" : "Novo trabalho"}
          onClose={fecharForm}
        >
          <PortfolioForm
            tenantSlug={tenantSlug}
            item={editando}
            prefill={
              editando
                ? undefined
                : { clienteId, clienteNome }
            }
            servicos={servicos}
            profissionais={profissionais}
            pending={pending}
            onCancel={fecharForm}
            onSubmit={handleSubmit}
          />
        </PortfolioFormModal>
      ) : null}
    </div>
  );
}
