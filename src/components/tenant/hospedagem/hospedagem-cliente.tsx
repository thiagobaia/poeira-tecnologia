"use client";

import {
  cancelarReserva,
  fazerCheckin,
  fazerCheckout,
} from "@/actions/tenant/hospedagem";
import { FolhaCurta, PagamentoChips, VenderProdutoFolha, type FormaPagamento } from "@/components/tenant/agendamento-acoes";
import { RowMenu } from "@/components/ui/row-menu";
import { cn } from "@/lib/cn";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

/** A ação da vez num botão só; vender e cancelar ficam no "⋯". */
export function EstadiaAcoes({
  tenantSlug,
  id,
  petNome,
  tutorNome,
  hospedado,
  saiu,
  creche,
}: {
  tenantSlug: string;
  id: string;
  petNome: string;
  tutorNome: string;
  hospedado: boolean;
  saiu: boolean;
  creche: boolean;
}) {
  const router = useRouter();
  const [pendente, start] = useTransition();
  const [folha, setFolha] = useState<"checkin" | "vender" | "cancelar" | null>(null);
  const fechar = () => setFolha(null);

  function rodar(acao: () => Promise<{ success: boolean; message: string }>) {
    start(async () => {
      const r = await acao();
      if (r.success) toast.success(r.message);
      else toast.error(r.message);
      setFolha(null);
      router.refresh();
    });
  }

  if (saiu) return <p className="mt-3 text-sm text-aco">{creche ? "Já foi embora" : "Já saiu"}</p>;
  return (
    <div className="mt-3 flex items-center gap-2">
      <button
        type="button"
        disabled={pendente}
        onClick={() => (hospedado ? rodar(() => fazerCheckout(tenantSlug, id)) : setFolha("checkin"))}
        className={cn(hospedado ? "btn-suave" : "btn-tinta", "min-w-0 flex-1 justify-center disabled:opacity-50")}
      >
        {hospedado ? (creche ? "Registrar saída" : "Fazer check-out") : creche ? "Registrar entrada" : "Fazer check-in"}
      </button>
      <RowMenu
        label={`Mais opções de ${petNome}`}
        itens={[
          { label: "Vender produto", onSelect: () => setFolha("vender") },
          ...(hospedado ? [] : [{ label: "Cancelar reserva", destrutivo: true, onSelect: () => setFolha("cancelar") }]),
        ]}
      />
      {folha === "checkin" ? (
        <CheckinFolha tenantSlug={tenantSlug} id={id} creche={creche} onClose={fechar} onFeito={() => router.refresh()} />
      ) : null}
      {folha === "vender" ? (
        <VenderProdutoFolha
          tenantSlug={tenantSlug}
          alvo={{ agendamentoId: id, clienteNome: tutorNome }}
          onClose={fechar}
          onVendido={() => router.refresh()}
        />
      ) : null}
      {folha === "cancelar" ? (
        <FolhaCurta
          titulo={`Cancelar a reserva de ${petNome}?`}
          descricao="A vaga fica livre pra outro pet."
          onClose={fechar}
          rotulo="cancelar"
          rodape={
            <div className="flex gap-2">
              <button type="button" onClick={fechar} className="btn-suave flex-1">
                Voltar
              </button>
              <button
                type="button"
                disabled={pendente}
                onClick={() => rodar(() => cancelarReserva(tenantSlug, id))}
                className="h-11 flex-1 rounded-full bg-error text-[15px] font-medium text-white disabled:opacity-50"
              >
                Cancelar reserva
              </button>
            </div>
          }
        >
          {null}
        </FolhaCurta>
      ) : null}
    </div>
  );
}

/**
 * Check-in = receita da estadia: pede a forma de pagamento (Pix, Dinheiro,
 * Débito, Crédito) antes de lançar, como o "Concluir" dos atendimentos.
 */
export function CheckinFolha({
  tenantSlug,
  id,
  creche,
  onClose,
  onFeito,
}: {
  tenantSlug: string;
  id: string;
  creche: boolean;
  onClose: () => void;
  onFeito: () => void;
}) {
  const [forma, setForma] = useState<FormaPagamento | "">("");
  const [pendente, start] = useTransition();
  return (
    <FolhaCurta
      titulo={creche ? "Registrar entrada" : "Fazer check-in"}
      descricao="A diária entra na receita com a forma de pagamento."
      onClose={onClose}
      rotulo="checkin"
      rodape={
        <button
          type="button"
          disabled={!forma || pendente}
          onClick={() =>
            start(async () => {
              const r = await fazerCheckin(tenantSlug, id, forma);
              if (r.success) toast.success(r.message);
              else toast.error(r.message);
              onFeito();
              onClose();
            })
          }
          className="plataforma-btn-coral h-12 w-full text-base"
        >
          {pendente ? "Salvando…" : creche ? "Confirmar entrada" : "Confirmar check-in"}
        </button>
      }
    >
      <PagamentoChips valor={forma} onChange={setForma} />
    </FolhaCurta>
  );
}
