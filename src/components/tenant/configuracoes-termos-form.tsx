"use client";

import {
  alterarStatusTemplateTermo,
  salvarTemplateTermo,
} from "@/actions/tenant/termos";
import { Button } from "@/components/ui/button";
import { PANEL_INPUT_CLASS, PANEL_TEXTAREA_CLASS } from "@/components/ui/panel-input";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

type TemplateItem = {
  id: string;
  titulo: string;
  conteudo: string;
  ativo: boolean;
};

export function ConfiguracoesTermosForm({
  tenantSlug,
  templates,
}: {
  tenantSlug: string;
  templates: TemplateItem[];
}) {
  const router = useRouter();
  const [editando, setEditando] = useState<TemplateItem | "novo" | null>(null);
  const [titulo, setTitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [pending, startTransition] = useTransition();

  function abrir(template: TemplateItem | "novo") {
    if (template === "novo") {
      setEditando("novo");
      setTitulo("");
      setConteudo("");
      return;
    }
    setEditando(template);
    setTitulo(template.titulo);
    setConteudo(template.conteudo);
  }

  return (
    <section className="cartao space-y-5 p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-normal tracking-[-0.03em] text-foreground">Termos</h2>
        </div>
        <Button type="button" size="sm" onClick={() => abrir("novo")}>
          Novo termo
        </Button>
      </div>

      {editando ? (
        <div className="space-y-3 rounded-[24px] bg-[var(--trilho)] p-4 [&_:is(input,textarea,select)]:!bg-[var(--surface)]">
          <input
            value={titulo}
            onChange={(event) => setTitulo(event.target.value)}
            placeholder="Título"
            className={PANEL_INPUT_CLASS}
          />
          <textarea
            value={conteudo}
            onChange={(event) => setConteudo(event.target.value)}
            rows={12}
            className={PANEL_TEXTAREA_CLASS}
          />
          <p className="px-1 text-sm text-aco">Escreva [NOME DO CLIENTE] onde o nome deve entrar sozinho.</p>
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
                  const result = await salvarTemplateTermo(tenantSlug, {
                    id: editando === "novo" ? undefined : editando.id,
                    titulo,
                    conteudo,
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
          Nenhum termo ainda.
        </p>
      ) : null}

      <ul>
        {templates.map((template) => (
          <li
            key={template.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div>
              <p className="font-medium">{template.titulo}</p>
              <p className="text-sm text-muted">
                {template.ativo ? "Ativo" : "Desativado"}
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
                    const result = await alterarStatusTemplateTermo(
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
