"use client";

import {
  criarContaRecorrente,
  editarContaRecorrente,
  type ContaRecorrenteItem,
  type FinanceiroActionState,
} from "@/actions/tenant/financeiro";
import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { Switch } from "@/components/ui/switch";
import { CATEGORIAS_DESPESA_GRUPOS } from "@/lib/financeiro-categorias";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: FinanceiroActionState = {
  success: false,
  message: "",
};

type FinanceiroContaRecorrenteModalProps = {
  tenantSlug: string;
  conta?: ContaRecorrenteItem;
  onClose: () => void;
  onSaved: () => void;
};

export function FinanceiroContaRecorrenteModal({
  tenantSlug,
  conta,
  onClose,
  onSaved,
}: FinanceiroContaRecorrenteModalProps) {
  const router = useRouter();
  const isEdit = Boolean(conta);
  const action = isEdit
    ? editarContaRecorrente.bind(null, tenantSlug)
    : criarContaRecorrente.bind(null, tenantSlug);
  const [categoria, setCategoria] = useState(conta?.categoria ?? "");
  const [ativo, setAtivo] = useState(conta?.ativo !== false);
  const [state, formAction, isPending] = useActionState(action, initialState);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      onSaved();
      router.refresh();
      onClose();
      return;
    }

    toast.error(state.message);
  }, [state, onClose, onSaved, router]);

  const erro = Object.values(state.fieldErrors ?? {}).flat()[0];

  return (
    <Janela titulo={isEdit ? "Editar conta" : "Nova conta do mês"} onClose={onClose}>
      <form action={formAction} className="grid gap-5">
        {isEdit && conta ? <input type="hidden" name="id" value={conta.id} /> : null}
        <input type="hidden" name="categoria" value={categoria} />
        <input type="hidden" name="ativo" value={ativo ? "true" : "false"} />
        <input id="nome" name="nome" required autoFocus defaultValue={conta?.nome} placeholder="Nome, por exemplo Internet" aria-label="Nome" className={PANEL_INPUT_CLASS} />
        <div className="grid grid-cols-2 gap-2">
          <label className="rounded-[22px] bg-[var(--trilho)] p-4 text-center">
            <span className="text-sm text-aco">Valor</span>
            <span className="conta-campo mt-1.5 flex items-center gap-1">
              <span className="text-aco">R$</span>
              <input id="valor" name="valor" type="number" step="0.01" min="0" required defaultValue={conta?.valor} placeholder="0" className="busca-lisa sem-setas w-full min-w-0 bg-transparent text-right tabular-nums outline-none" />
            </span>
          </label>
          <label className="rounded-[22px] bg-[var(--trilho)] p-4 text-center">
            <span className="text-sm text-aco">Vence no dia</span>
            <input id="diaVencimento" name="diaVencimento" type="number" min="1" max="31" required defaultValue={conta?.diaVencimento} placeholder="15" className="conta-campo sem-setas mt-1.5 w-full text-center tabular-nums" />
          </label>
        </div>
        <div role="group" aria-label="Categoria" className="flex max-h-[13.25rem] flex-wrap justify-center gap-2 overflow-y-auto">
          {CATEGORIAS_DESPESA_GRUPOS.flatMap((g) => g.categorias).map((c) => (
            <button key={c} type="button" aria-pressed={categoria === c} onClick={() => setCategoria(c)} className="escolha">
              {c}
            </button>
          ))}
        </div>
        <input id="descricao" name="descricao" defaultValue={conta?.descricao ?? ""} placeholder="Observação, se quiser" aria-label="Observação" className={PANEL_INPUT_CLASS} />
        {isEdit ? (
          <label className="flex cursor-pointer items-center justify-between gap-4 text-[15px]">
            Lançar todo mês
            <Switch checked={ativo} onCheckedChange={setAtivo} />
          </label>
        ) : null}
        {erro ? <p className="text-center text-[15px] text-error">{erro}</p> : null}
        <button type="submit" disabled={isPending || !categoria} className="btn-tinta w-full justify-center">
          {isPending ? "Salvando…" : categoria ? "Salvar" : "Escolha a categoria"}
        </button>
      </form>
    </Janela>
  );
}
