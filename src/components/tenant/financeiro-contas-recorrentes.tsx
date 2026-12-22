"use client";

import {
  toggleContaRecorrenteAtivo,
  type ContaRecorrenteItem,
} from "@/actions/tenant/financeiro";
import { FinanceiroContaRecorrenteModal } from "@/components/tenant/financeiro-conta-recorrente-modal";
import { RowMenu } from "@/components/ui/row-menu";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { Plus, Repeat } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type FinanceiroContasRecorrentesProps = {
  tenantSlug: string;
  contas: ContaRecorrenteItem[];
  onSaved: () => void;
};

export function FinanceiroContasRecorrentes({
  tenantSlug,
  contas,
  onSaved,
}: FinanceiroContasRecorrentesProps) {
  const router = useRouter();
  const [modalAberto, setModalAberto] = useState(false);
  const [contaEdicao, setContaEdicao] = useState<ContaRecorrenteItem | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggle(contaId: string, ativoAtual: boolean) {
    startTransition(async () => {
      const result = await toggleContaRecorrenteAtivo(
        tenantSlug,
        contaId,
        !ativoAtual,
      );

      if (result.success) {
        toast.success(result.message);
        onSaved();
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  function handleEditar(conta: ContaRecorrenteItem) {
    setContaEdicao(conta);
    setModalAberto(true);
  }

  function handleNova() {
    setContaEdicao(null);
    setModalAberto(true);
  }

  return (
    <>
      <Panel
        title="Contas do mês"
        padded={false}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onClick={handleNova}
          >
            <Plus className="h-4 w-4" />
            Nova conta
          </Button>
        }
      >

        {contas.length === 0 ? (
          <EmptyState
            icone={<Repeat />}
            titulo="Nenhuma conta ainda"
            texto="Aluguel, luz, internet: cadastre uma vez e ela entra todo mês."
          />
        ) : (
          <div className="p-2">
            {contas.map((conta) => (
              <ContaRecorrenteCard
                key={conta.id}
                conta={conta}
                isPending={isPending}
                onEditar={() => handleEditar(conta)}
                onToggle={() => handleToggle(conta.id, conta.ativo)}
              />
            ))}
          </div>
        )}
      </Panel>

      {modalAberto ? (
        <FinanceiroContaRecorrenteModal
          tenantSlug={tenantSlug}
          conta={contaEdicao ?? undefined}
          onClose={() => {
            setModalAberto(false);
            setContaEdicao(null);
          }}
          onSaved={onSaved}
        />
      ) : null}
    </>
  );
}

function ContaRecorrenteCard({
  conta,
  isPending,
  onEditar,
  onToggle,
}: {
  conta: ContaRecorrenteItem;
  isPending: boolean;
  onEditar: () => void;
  onToggle: () => void;
}) {
  return (
    <div className={cn("linha-folha flex min-h-16 items-center gap-4 rounded-[22px] px-4 py-2", !conta.ativo && "opacity-55")}>
      <span className="grid size-11 shrink-0 place-content-center rounded-full bg-[var(--trilho)] text-[17px] tabular-nums tracking-[-0.03em]" title={`Vence todo dia ${conta.diaVencimento}`}>
        {conta.diaVencimento}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">{conta.nome}</span>
        <span className="block truncate text-sm text-aco">{conta.ativo ? conta.categoria : "Pausada"}</span>
      </span>
      <span className="shrink-0 text-[17px] tabular-nums tracking-[-0.02em]">{formatarMoeda(conta.valor)}</span>
      <RowMenu
        label={`Opções de ${conta.nome}`}
        itens={[
          { label: "Editar", disabled: isPending, onSelect: onEditar },
          { label: conta.ativo ? "Pausar" : "Voltar a lançar", disabled: isPending, onSelect: onToggle },
        ]}
      />
    </div>
  );
}
