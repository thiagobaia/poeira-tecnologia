"use client";

import { adicionarVacina, removerVacina, type PetActionState } from "@/actions/tenant/pets";
import { Janela } from "@/components/ui/janela";
import { RowMenu } from "@/components/ui/row-menu";
import { cn } from "@/lib/cn";
import { formatarData } from "@/lib/format";
import { VACINAS_COMUNS, isVacinaAtrasada, toDateInputValue, ultimaDoseDeCada } from "@/lib/petshop";
import { Plus } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: PetActionState = { success: false, message: "" };

export type PetVacinaItem = {
  id: string;
  nome: string;
  dataAplicacao: Date | string;
  proximaDose: Date | string | null;
  veterinario: string | null;
  observacoes: string | null;
};

const CAMPO = "min-h-12 w-full px-4 text-[15px]";

function NovaVacina({ tenantSlug, petId, nomeInicial, onClose }: { tenantSlug: string; petId: string; nomeInicial: string; onClose: () => void }) {
  const [nome, setNome] = useState(nomeInicial);
  const [state, formAction, pending] = useActionState(adicionarVacina.bind(null, tenantSlug, petId), initialState);

  useEffect(() => {
    if (!state.message) return;
    if (!state.success) {
      toast.error(state.message);
      return;
    }
    toast.success(state.message);
    onClose();
  }, [state, onClose]);

  return (
    <Janela titulo="Nova vacina" onClose={onClose}>
      <form action={formAction} className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          {VACINAS_COMUNS.map((v) => (
            <button key={v} type="button" aria-pressed={nome === v} onClick={() => setNome(v)} className="escolha">
              {v}
            </button>
          ))}
        </div>
        <input name="nome" required aria-label="Nome da vacina" placeholder="Outra vacina" value={nome} onChange={(e) => setNome(e.target.value)} className={CAMPO} />
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1.5 text-sm text-aco">
            Aplicada em
            <input name="dataAplicacao" type="date" required defaultValue={toDateInputValue(new Date())} className={CAMPO} />
          </label>
          <label className="grid gap-1.5 text-sm text-aco">
            Próxima dose
            <input name="proximaDose" type="date" className={CAMPO} />
          </label>
        </div>
        <input name="veterinario" aria-label="Veterinário" placeholder="Veterinário (se quiser)" className={CAMPO} />
        <textarea name="observacoes" rows={2} aria-label="Observações" placeholder="Observações (se quiser)" className="w-full px-4 py-3 text-[15px]" />
        <button type="submit" disabled={pending} className="btn-tinta mt-1 w-full justify-center">
          {pending ? "Salvando…" : "Salvar vacina"}
        </button>
      </form>
    </Janela>
  );
}

export function PetVacinasPanel({ tenantSlug, petId, vacinas }: { tenantSlug: string; petId: string; vacinas: PetVacinaItem[] }) {
  const [nova, setNova] = useState<string | null>(null);
  const [remover, setRemover] = useState<PetVacinaItem | null>(null);
  const [removendo, setRemovendo] = useState(false);
  const valendo = new Set(ultimaDoseDeCada(vacinas).map((v) => v.id));

  async function confirmar() {
    if (!remover) return;
    setRemovendo(true);
    const r = await removerVacina(tenantSlug, remover.id);
    setRemovendo(false);
    setRemover(null);
    if (r.success) toast.success(r.message);
    else toast.error(r.message);
  }

  return (
    <section className="cartao p-6" aria-label="Vacinas">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-medium tracking-[-0.015em]">Vacinas</h2>
        <button type="button" onClick={() => setNova("")} aria-label="Adicionar vacina" title="Adicionar vacina" className="cartao-icone grid size-10 place-items-center rounded-full">
          <Plus className="size-4.5" aria-hidden />
        </button>
      </div>
      {vacinas.length === 0 ? <p className="cartao-apoio py-4 text-[15px]">Nenhuma registrada.</p> : null}
      <ul className="mt-1">
        {vacinas.map((v) => {
          const vale = valendo.has(v.id);
          const atrasada = vale && isVacinaAtrasada(v.proximaDose);
          return (
            <li key={v.id} className={cn("flex items-center gap-3 py-2.5", !vale && "opacity-60")}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{v.nome}</span>
                <span className="cartao-apoio block text-sm tabular-nums">Tomou em {formatarData(v.dataAplicacao)}</span>
                {v.veterinario ? <span className="cartao-apoio block truncate text-sm">{v.veterinario}</span> : null}
                {v.observacoes ? <span className="cartao-apoio block text-sm">{v.observacoes}</span> : null}
              </span>
              {atrasada ? (
                <span className="selo-pet" data-tipo="perigo">Venceu {formatarData(v.proximaDose!).slice(0, 5)}</span>
              ) : vale && v.proximaDose ? (
                <span className="text-sm tabular-nums text-aco">até {formatarData(v.proximaDose)}</span>
              ) : null}
              <RowMenu
                label={`Ações de ${v.nome}`}
                className="-mr-2"
                itens={[
                  { label: "Registrar nova dose", onSelect: () => setNova(v.nome) },
                  { label: "Remover", destrutivo: true, onSelect: () => setRemover(v) },
                ]}
              />
            </li>
          );
        })}
      </ul>
      {nova !== null ? <NovaVacina tenantSlug={tenantSlug} petId={petId} nomeInicial={nova} onClose={() => setNova(null)} /> : null}
      {remover ? (
        <Janela titulo={`Remover ${remover.nome}?`} onClose={() => setRemover(null)}>
          <p className="text-[15px] text-aco">A dose de {formatarData(remover.dataAplicacao)} sai da ficha.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-suave" onClick={() => setRemover(null)}>Cancelar</button>
            <button type="button" className="btn-tinta" disabled={removendo} onClick={() => void confirmar()}>{removendo ? "Removendo…" : "Remover"}</button>
          </div>
        </Janela>
      ) : null}
    </section>
  );
}
