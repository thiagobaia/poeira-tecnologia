"use client";

import { salvarAnamneseResposta } from "@/actions/tenant/anamnese";
import { AnamnesePerguntaCampo } from "@/components/tenant/anamnese/anamnese-pergunta-campo";
import { Button } from "@/components/ui/button";
import { PANEL_SELECT_CLASS, PANEL_TEXTAREA_CLASS } from "@/components/ui/panel-input";
import {
  agruparPerguntasPorCategoria,
  labelCategoriaAnamnese,
  type PerguntaAnamnese,
  type RespostasAnamneseMap,
} from "@/lib/anamnese-tipos";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type TemplateOpcao = {
  id: string;
  nome: string;
  perguntas: PerguntaAnamnese[];
};

export function AnamneseFormulario({
  tenantSlug,
  clienteId,
  templates,
  onCancel,
  onSaved,
}: {
  tenantSlug: string;
  clienteId: string;
  templates: TemplateOpcao[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [respostas, setRespostas] = useState<RespostasAnamneseMap>({});
  const [observacoes, setObservacoes] = useState("");
  const [pending, startTransition] = useTransition();

  const template = templates.find((item) => item.id === templateId) ?? templates[0];
  const grupos = useMemo(
    () => agruparPerguntasPorCategoria(template?.perguntas ?? []),
    [template],
  );

  if (templates.length === 0) {
    return (
      <p className="text-sm text-muted">
        Nenhuma ficha de anamnese ativa. Crie uma em Configurações.
      </p>
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!template) return;

    startTransition(async () => {
      const result = await salvarAnamneseResposta(tenantSlug, {
        clienteId,
        templateId: template.id,
        respostas,
        observacoes,
      });
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      onSaved();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="cartao config-corpo space-y-7 p-6 sm:p-7">
      {templates.length > 1 ? <label className="block space-y-1.5">
        <span className="text-sm">Ficha</span>
        <select
          value={templateId}
          onChange={(event) => {
            setTemplateId(event.target.value);
            setRespostas({});
          }}
          className={PANEL_SELECT_CLASS}
        >
          {templates.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nome}
            </option>
          ))}
        </select>
      </label> : null}

      {grupos.map((grupo) => (
        <section key={grupo.categoria} className="space-y-4">
          <h4 className="text-[17px] font-medium tracking-[-0.015em]">
            {labelCategoriaAnamnese(grupo.categoria)}
          </h4>
          {grupo.perguntas.map((pergunta) => (
            <AnamnesePerguntaCampo
              key={pergunta.id}
              pergunta={pergunta}
              valor={respostas[pergunta.id]}
              onChange={(valor) =>
                setRespostas((atual) => ({ ...atual, [pergunta.id]: valor }))
              }
            />
          ))}
        </section>
      ))}

      <label className="block space-y-1">
        <span className="text-sm font-medium">Observações da profissional</span>
        <textarea
          value={observacoes}
          onChange={(event) => setObservacoes(event.target.value)}
          rows={3}
          className={PANEL_TEXTAREA_CLASS}
        />
      </label>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Salvando…" : "Salvar anamnese"}
        </Button>
      </div>
    </form>
  );
}
