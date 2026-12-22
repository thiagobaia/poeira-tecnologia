"use client";

import { plural } from "@/lib/plural";
import {
  alterarStatusTemplateAnamnese,
  salvarTemplateAnamnese,
} from "@/actions/tenant/anamnese";
import { AnamnesePerguntasEditor } from "@/components/tenant/anamnese/anamnese-perguntas-editor";
import { Button } from "@/components/ui/button";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import type { PerguntaAnamnese } from "@/lib/anamnese-tipos";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type TemplateItem = {
  id: string;
  nome: string;
  ativo: boolean;
  perguntas: PerguntaAnamnese[];
};

export function ConfiguracoesAnamneseForm({
  tenantSlug,
  templates,
}: {
  tenantSlug: string;
  templates: TemplateItem[];
}) {
  const router = useRouter();
  const [editando, setEditando] = useState<TemplateItem | "novo" | null>(null);
  const [nome, setNome] = useState("");
  const [perguntas, setPerguntas] = useState<PerguntaAnamnese[]>([]);
  const [pending, startTransition] = useTransition();

  function abrir(template: TemplateItem | "novo") {
    if (template === "novo") {
      setEditando("novo");
      setNome("");
      setPerguntas([]);
      return;
    }
    setEditando(template);
    setNome(template.nome);
    setPerguntas(template.perguntas);
  }

  return (
    <section className="cartao space-y-5 p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-normal tracking-[-0.03em] text-foreground">Fichas de anamnese</h2>
        </div>
        <Button type="button" size="sm" onClick={() => abrir("novo")}>
          Nova ficha
        </Button>
      </div>

      {editando ? (
        <div className="space-y-4 rounded-[24px] bg-[var(--trilho)] p-4 [&_:is(input,textarea,select)]:!bg-[var(--surface)]">
          <input
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            placeholder="Nome da ficha"
            className={PANEL_INPUT_CLASS}
          />
          <AnamnesePerguntasEditor perguntas={perguntas} onChange={setPerguntas} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setEditando(null)}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const result = await salvarTemplateAnamnese(tenantSlug, {
                    id: editando === "novo" ? undefined : editando.id,
                    nome,
                    perguntas,
                  });
                  if (!result.success) {
                    toast.error(result.message);
                    return;
                  }
                  toast.success(result.message);
                  setEditando(null);
                  router.refresh();
                });
              }}
            >
              Salvar
            </Button>
          </div>
        </div>
      ) : null}

      {templates.length === 0 && !editando ? (
        <p className="py-8 text-center text-[15px] text-aco">
          Nenhuma ficha ainda.
        </p>
      ) : null}

      <ul>
        {templates.map((template) => (
          <li
            key={template.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div>
              <p className="font-medium">{template.nome}</p>
              <p className="text-sm text-muted">
                {template.perguntas.length}{" "}
                {plural(template.perguntas.length, "pergunta", "perguntas")}
                {template.ativo ? "" : ", desativada"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => abrir(template)}>
                Editar
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const result = await alterarStatusTemplateAnamnese(
                      tenantSlug,
                      template.id,
                      !template.ativo,
                    );
                    if (!result.success) {
                      toast.error(result.message);
                      return;
                    }
                    toast.success(result.message);
                    router.refresh();
                  });
                }}
              >
                {template.ativo ? "Desativar" : "Reativar"}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
