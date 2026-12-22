"use client";

import { Panel } from "@/components/ui/panel";
import { RowMenu } from "@/components/ui/row-menu";

import {
  atualizarFaq,
  criarFaq,
  excluirFaq,
  type FaqActionState,
} from "@/actions/tenant/faqs";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";

type FaqItem = {
  id: string;
  pergunta: string;
  resposta: string;
  ordem: number;
  ativo: boolean;
};

const initialState: FaqActionState = {
  success: false,
  message: "",
};

export function ConfiguracoesFaqForm({
  tenantSlug,
  faqs: initialFaqs,
}: {
  tenantSlug: string;
  faqs: FaqItem[];
}) {
  const router = useRouter();
  const [faqs, setFaqs] = useState(initialFaqs);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const criarBound = criarFaq.bind(null, tenantSlug);
  const [createState, createAction, createPending] = useActionState(
    criarBound,
    initialState,
  );

  useEffect(() => {
    setFaqs(initialFaqs);
  }, [initialFaqs]);

  useEffect(() => {
    if (createState.success) {
      router.refresh();
    }
  }, [createState, router]);

  return (
    <div className="space-y-6">
      <Panel title="Nova pergunta">
      <p className="-mt-1 mb-4 text-sm text-aco">
        Aparecem na página dos temas novos. Sem perguntas, a seção não é exibida.
      </p>
      <form action={createAction} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Pergunta</span>
          <input
            name="pergunta"
            required
            minLength={3}
            maxLength={200}
            className="w-full rounded-xl border border-border bg-transparent px-3 py-2.5 text-base outline-none focus:border-accent"
            placeholder="Preciso agendar ou posso ir sem marcar?"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Resposta</span>
          <textarea
            name="resposta"
            required
            minLength={3}
            maxLength={2000}
            rows={3}
            className="w-full rounded-xl border border-border bg-transparent px-3 py-2.5 text-base outline-none focus:border-accent"
            placeholder="Recomendamos sempre agendar pelo site…"
          />
        </label>
        <button
          type="submit"
          disabled={createPending}
          className="btn-primary rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {createPending ? "Salvando…" : "Adicionar"}
        </button>
        {createState.message ? (
          <p
            className={`text-sm ${createState.success ? "text-emerald-600" : "text-red-600"}`}
          >
            {createState.message}
          </p>
        ) : null}
      </form>
      </Panel>

      <Panel title="Perguntas frequentes" padded={false}>
      <ul className="panel-linhas">
        {faqs.length === 0 ? (
          <li className="px-5 py-8 text-center text-sm text-aco">
            Nenhuma pergunta cadastrada ainda.
          </li>
        ) : (
          faqs.map((faq) => {
            const editing = editingId === faq.id;
            return (
              <li key={faq.id} className="px-5 py-3">
                {editing ? (
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      startTransition(async () => {
                        const result = await atualizarFaq(
                          tenantSlug,
                          faq.id,
                          initialState,
                          fd,
                        );
                        if (result.success) {
                          setFaqs((prev) =>
                            prev.map((item) =>
                              item.id === faq.id
                                ? {
                                    ...item,
                                    pergunta: String(fd.get("pergunta") ?? ""),
                                    resposta: String(fd.get("resposta") ?? ""),
                                  }
                                : item,
                            ),
                          );
                          setEditingId(null);
                        }
                      });
                    }}
                  >
                    <input
                      name="pergunta"
                      defaultValue={faq.pergunta}
                      required
                      className="w-full rounded-xl border border-border bg-transparent px-3 py-2 text-base"
                    />
                    <textarea
                      name="resposta"
                      defaultValue={faq.resposta}
                      required
                      rows={3}
                      className="w-full rounded-xl border border-border bg-transparent px-3 py-2 text-base"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={pending}
                        className="btn-primary rounded-lg px-3 py-2 text-sm font-semibold"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">{faq.pergunta}</p>
                      <p className="mt-1 text-sm text-aco">{faq.resposta}</p>
                    </div>
                    <RowMenu
                      itens={[
                        { label: "Editar", onSelect: () => setEditingId(faq.id) },
                        {
                          label: "Remover",
                          destrutivo: true,
                          disabled: pending,
                          onSelect: () => {
                            if (!confirm("Remover esta pergunta?")) return;
                            startTransition(async () => {
                              const result = await excluirFaq(tenantSlug, faq.id);
                              if (result.success) {
                                setFaqs((prev) => prev.filter((item) => item.id !== faq.id));
                              }
                            });
                          },
                        },
                      ]}
                    />
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>
      </Panel>
    </div>
  );
}
