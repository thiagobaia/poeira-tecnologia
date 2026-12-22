"use client";

import { PANEL_INPUT_CLASS, PANEL_TEXTAREA_CLASS } from "@/components/ui/panel-input";
import type { PerguntaAnamnese, RespostaAnamnese } from "@/lib/anamnese-tipos";

type AnamnesePerguntaCampoProps = {
  pergunta: PerguntaAnamnese;
  valor?: RespostaAnamnese;
  onChange?: (valor: RespostaAnamnese) => void;
  somenteLeitura?: boolean;
};

function SimNaoBotoes({
  value,
  disabled,
  onChange,
}: {
  value?: boolean | null;
  disabled?: boolean;
  onChange?: (value: boolean) => void;
}) {
  return (
    <div className="flex gap-2">
      {[
        { label: "Sim", valor: true },
        { label: "Não", valor: false },
      ].map((opcao) => (
        <button
          key={String(opcao.valor)}
          type="button"
          disabled={disabled}
          onClick={() => onChange?.(opcao.valor)}
          aria-pressed={value === opcao.valor}
          className="escolha"
        >
          {opcao.label}
        </button>
      ))}
    </div>
  );
}

export function AnamnesePerguntaCampo({
  pergunta,
  valor,
  onChange,
  somenteLeitura = false,
}: AnamnesePerguntaCampoProps) {
  const atual = valor ?? { valor: null };

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-[15px] text-foreground">
        {pergunta.texto}
        {pergunta.obrigatoria ? (
          <span className="ml-1 text-error" aria-hidden>
            *
          </span>
        ) : null}
      </legend>

      {pergunta.tipo === "SIM_NAO" || pergunta.tipo === "SIM_NAO_DETALHE" ? (
        <>
          <SimNaoBotoes
            value={typeof atual.valor === "boolean" ? atual.valor : null}
            disabled={somenteLeitura}
            onChange={(proximo) =>
              onChange?.({
                valor: proximo,
                detalhe: proximo ? atual.detalhe : "",
              })
            }
          />
          {pergunta.tipo === "SIM_NAO_DETALHE" && atual.valor === true ? (
            <input
              value={atual.detalhe ?? ""}
              readOnly={somenteLeitura}
              placeholder={pergunta.placeholderDetalhe ?? "Quais?"}
              onChange={(event) =>
                onChange?.({ valor: true, detalhe: event.target.value })
              }
              className={PANEL_INPUT_CLASS}
            />
          ) : null}
        </>
      ) : null}

      {pergunta.tipo === "TEXTO_CURTO" ? (
        <input
          value={typeof atual.valor === "string" ? atual.valor : ""}
          readOnly={somenteLeitura}
          onChange={(event) => onChange?.({ valor: event.target.value })}
          className={PANEL_INPUT_CLASS}
        />
      ) : null}

      {pergunta.tipo === "TEXTO_LONGO" ? (
        <textarea
          value={typeof atual.valor === "string" ? atual.valor : ""}
          readOnly={somenteLeitura}
          rows={3}
          onChange={(event) => onChange?.({ valor: event.target.value })}
          className={PANEL_TEXTAREA_CLASS}
        />
      ) : null}

      {pergunta.tipo === "SELECAO_UNICA" ? (
        <div className="flex flex-wrap gap-2">
          {(pergunta.opcoes ?? []).map((opcao) => (
            <button key={opcao} type="button" aria-pressed={atual.valor === opcao} disabled={somenteLeitura} onClick={() => onChange?.({ valor: opcao })} className="escolha">
              {opcao}
            </button>
          ))}
        </div>
      ) : null}

      {pergunta.tipo === "SELECAO_MULTIPLA" ? (
        <div className="flex flex-wrap gap-2">
          {(pergunta.opcoes ?? []).map((opcao) => {
            const selecionadas = Array.isArray(atual.valor) ? atual.valor : [];
            const marcado = selecionadas.includes(opcao);
            return (
              <button
                key={opcao}
                type="button"
                aria-pressed={marcado}
                disabled={somenteLeitura}
                onClick={() => onChange?.({ valor: marcado ? selecionadas.filter((item) => item !== opcao) : [...selecionadas, opcao] })}
                className="escolha"
              >
                {opcao}
              </button>
            );
          })}
        </div>
      ) : null}
    </fieldset>
  );
}
