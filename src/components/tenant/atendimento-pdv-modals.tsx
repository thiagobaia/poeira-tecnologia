"use client";

import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/format";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

type PlanoOpcao = {
  id: string;
  nome: string;
  preco: number;
  ativo: boolean;
  servicos: Array<{ id: string; nome: string }>;
};

/**
 * O modal nasce dentro do card do atendimento, que tem `overflow: hidden` e
 * ganha `transform` no hover (.agenda-status-card) — isso recorta o overlay e
 * prende o `position: fixed` no card. Por isso vai por portal no document.body,
 * mesmo caminho usado no StoreSheet.
 */
function ModalShell({
  titulo,
  descricao,
  onClose,
  children,
}: {
  titulo: string;
  descricao: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  // Só é montado depois de um clique no card, então document sempre existe aqui.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Fechar"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="atendimento-pdv-titulo"
        className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-concreto/10 bg-surface p-8 shadow-2xl"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2
              id="atendimento-pdv-titulo"
              className="font-display text-xl font-bold text-concreto"
            >
              {titulo}
            </h2>
            <p className="mt-1 text-sm text-aco">{descricao}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-aco transition-colors hover:bg-concreto/[0.04] hover:text-concreto"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

type VincularPlanoModalProps = {
  tenantSlug: string;
  clienteId: string;
  clienteNome: string;
  onClose: () => void;
  onSuccess: () => void;
};

export function VincularPlanoModal({
  tenantSlug,
  clienteId,
  clienteNome,
  onClose,
  onSuccess,
}: VincularPlanoModalProps) {
  const [planos, setPlanos] = useState<PlanoOpcao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [vinculandoId, setVinculandoId] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const response = await fetch(
          `/api/tenant/planos?tenant=${encodeURIComponent(tenantSlug)}`,
        );
        const data = await response.json();
        if (!ativo) return;
        if (!response.ok) {
          setErro(data.error ?? "Não foi possível carregar os planos.");
          return;
        }
        setPlanos(
          (data.planos ?? []).filter((plano: PlanoOpcao) => plano.ativo),
        );
      } catch {
        if (ativo) setErro("Não foi possível carregar os planos.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregar();
    return () => {
      ativo = false;
    };
  }, [tenantSlug]);

  async function vincular(plano: PlanoOpcao) {
    setVinculandoId(plano.id);
    try {
      const response = await fetch(
        `/api/tenant/planos/assinaturas?tenant=${encodeURIComponent(tenantSlug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planoId: plano.id, clienteId }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error ?? "Não foi possível vincular o plano.");
        return;
      }
      toast.success(`Plano ${plano.nome} vinculado a ${clienteNome}!`);
      onSuccess();
      onClose();
    } catch {
      toast.error("Não foi possível vincular o plano.");
    } finally {
      setVinculandoId(null);
    }
  }

  return (
    <ModalShell
      titulo="Vincular plano"
      descricao={`Assinatura para ${clienteNome}`}
      onClose={onClose}
    >
      {carregando ? (
        <p className="text-sm text-aco">Carregando planos...</p>
      ) : erro ? (
        <p className="text-sm text-error">{erro}</p>
      ) : planos.length === 0 ? (
        <p className="text-sm text-aco">
          Nenhum plano ativo cadastrado. Crie um plano no Catálogo para vincular
          aqui.
        </p>
      ) : (
        <ul className="space-y-3">
          {planos.map((plano) => (
            <li
              key={plano.id}
              className="flex items-start justify-between gap-4 rounded-xl border border-concreto/10 p-4"
            >
              <div className="min-w-0">
                <p className="text-base font-semibold text-concreto">
                  {plano.nome}
                </p>
                <p className="mt-0.5 text-sm text-aco">
                  {formatarMoeda(plano.preco)}
                </p>
                {plano.servicos.length > 0 ? (
                  <p className="mt-1 text-xs text-aco">
                    {plano.servicos.map((servico) => servico.nome).join(" · ")}
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                size="sm"
                disabled={vinculandoId !== null}
                onClick={() => vincular(plano)}
                className="shrink-0"
              >
                {vinculandoId === plano.id ? "Vinculando..." : "Vincular"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </ModalShell>
  );
}
