"use client";

import { PANEL_INPUT_CLASS, PANEL_SELECT_CLASS } from "@/components/ui/panel-input";
import { Button } from "@/components/ui/button";
import {
  TIPO_PERGUNTA_ANAMNESE_LABELS,
  TIPOS_PERGUNTA_ANAMNESE,
  labelCategoriaAnamnese,
  type PerguntaAnamnese,
  type TipoPerguntaAnamnese,
} from "@/lib/anamnese-tipos";
import { useState } from "react";
import { toast } from "sonner";

const CATEGORIAS = [
  "saude",
  "historico",
  "objetivo",
  "pele",
  "corpo",
  "unhas",
  "procedimento",
];

function perguntaVazia(): PerguntaAnamnese {
  return {
    id: crypto.randomUUID(),
    texto: "",
    tipo: "SIM_NAO",
    obrigatoria: false,
    ordem: 1,
    categoria: "saude",
    opcoes: [],
  };
}

export function AnamnesePerguntasEditor({
  perguntas,
  onChange,
}: {
  perguntas: PerguntaAnamnese[];
  onChange: (perguntas: PerguntaAnamnese[]) => void;
}) {
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [formAberto, setFormAberto] = useState(false);
  const [rascunho, setRascunho] = useState<PerguntaAnamnese>(perguntaVazia());

  function reordenar(origem: number, destino: number) {
    if (origem === destino) return;
    const proxima = [...perguntas];
    const [item] = proxima.splice(origem, 1);
    proxima.splice(destino, 0, item);
    onChange(proxima.map((pergunta, index) => ({ ...pergunta, ordem: index + 1 })));
  }

  const precisaOpcoes =
    rascunho.tipo === "SELECAO_UNICA" || rascunho.tipo === "SELECAO_MULTIPLA";

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {perguntas.map((pergunta, index) => (
          <li
            key={pergunta.id}
            draggable
            onDragStart={() => setArrastando(index)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (arrastando === null) return;
              reordenar(arrastando, index);
              setArrastando(null);
            }}
            className="flex cursor-grab items-start gap-3 rounded-[20px] bg-[var(--surface)] p-4"
          >
            <span className="mt-1 text-xs text-muted" aria-hidden>
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{pergunta.texto}</p>
              <p className="text-xs text-muted">
                {TIPO_PERGUNTA_ANAMNESE_LABELS[pergunta.tipo]}
                {pergunta.obrigatoria ? ", obrigatória" : ""}
              </p>
            </div>
            <button
              type="button"
              className="text-sm text-error"
              onClick={() =>
                onChange(perguntas.filter((item) => item.id !== pergunta.id))
              }
            >
              Remover
            </button>
          </li>
        ))}
      </ul>

      {formAberto ? (
        <div className="space-y-3 rounded-[20px] bg-[var(--surface)] p-4 [&_:is(input,textarea,select)]:!bg-[var(--trilho)]">
          <input
            value={rascunho.texto}
            onChange={(event) =>
              setRascunho((atual) => ({ ...atual, texto: event.target.value }))
            }
            placeholder="Texto da pergunta"
            className={PANEL_INPUT_CLASS}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={rascunho.tipo}
              onChange={(event) =>
                setRascunho((atual) => ({
                  ...atual,
                  tipo: event.target.value as TipoPerguntaAnamnese,
                }))
              }
              className={PANEL_SELECT_CLASS}
            >
              {TIPOS_PERGUNTA_ANAMNESE.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {TIPO_PERGUNTA_ANAMNESE_LABELS[tipo]}
                </option>
              ))}
            </select>
            <select
              value={rascunho.categoria}
              onChange={(event) =>
                setRascunho((atual) => ({ ...atual, categoria: event.target.value }))
              }
              className={PANEL_SELECT_CLASS}
            >
              {CATEGORIAS.map((categoria) => (
                <option key={categoria} value={categoria}>
                  {labelCategoriaAnamnese(categoria)}
                </option>
              ))}
            </select>
          </div>
          {precisaOpcoes ? (
            <textarea
              value={(rascunho.opcoes ?? []).join("\n")}
              onChange={(event) =>
                setRascunho((atual) => ({
                  ...atual,
                  // Limpa só ao adicionar: limpar a cada tecla comia o Enter.
                  opcoes: event.target.value.split("\n"),
                }))
              }
              placeholder="Uma opção por linha"
              rows={4}
              className={PANEL_INPUT_CLASS}
            />
          ) : null}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={rascunho.obrigatoria}
              onChange={(event) =>
                setRascunho((atual) => ({
                  ...atual,
                  obrigatoria: event.target.checked,
                }))
              }
            />
            Obrigatória
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setFormAberto(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                if (!rascunho.texto.trim()) return;
                const opcoes = (rascunho.opcoes ?? []).map((item) => item.trim()).filter(Boolean);
                if (precisaOpcoes && opcoes.length < 2) {
                  toast.error("Escreva pelo menos duas opções, uma por linha.");
                  return;
                }
                onChange([
                  ...perguntas,
                  { ...rascunho, opcoes: precisaOpcoes ? opcoes : undefined, ordem: perguntas.length + 1 },
                ]);
                setRascunho(perguntaVazia());
                setFormAberto(false);
              }}
            >
              Adicionar
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setFormAberto(true)}
        >
          Adicionar pergunta
        </Button>
      )}
    </div>
  );
}
