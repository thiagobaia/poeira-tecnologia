"use client";

import { Janela } from "@/components/ui/janela";

type ServicoExcluirModalProps = {
  nome: string;
  onConfirm: () => void;
  onCancel: () => void;
  isPending: boolean;
};

export function ServicoExcluirModal({
  nome,
  onConfirm,
  onCancel,
  isPending,
}: ServicoExcluirModalProps) {
  return (
    <Janela titulo={`Excluir ${nome}?`} onClose={onCancel}>
      <p className="text-[15px] text-aco">Não dá pra desfazer.</p>
      <div className="mt-6 grid grid-cols-2 gap-2">
        <button type="button" disabled={isPending} onClick={onCancel} className="btn-suave justify-center">
          Voltar
        </button>
        <button type="button" disabled={isPending} onClick={onConfirm} className="btn-tinta justify-center">
          {isPending ? "Excluindo…" : "Excluir"}
        </button>
      </div>
    </Janela>
  );
}
