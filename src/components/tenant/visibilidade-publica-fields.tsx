"use client";

import { vocabDe } from "@/lib/nicho-vocabulario";

export const VISIBILIDADE_PADRAO = {
  mostrarProfissionais: true,
  mostrarServicos: true,
  mostrarAvaliacoes: true,
  mostrarEndereco: true,
  mostrarTelefone: true,
  mostrarWhatsapp: true,
  mostrarRedesSociais: true,
} as const;

export type VisibilidadeValues = {
  mostrarProfissionais: boolean;
  mostrarServicos: boolean;
  mostrarAvaliacoes: boolean;
  mostrarEndereco: boolean;
  mostrarTelefone: boolean;
  mostrarWhatsapp: boolean;
  mostrarRedesSociais: boolean;
};

type VisibilidadePublicaFieldsProps = {
  values: VisibilidadeValues;
  onChange: (field: keyof VisibilidadeValues, value: boolean) => void;
  isPetshop?: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
};

const VISIBILIDADE_ITENS: Array<{
  field: keyof VisibilidadeValues;
  label: string;
}> = [
  { field: "mostrarProfissionais", label: "Mostrar profissionais" },
  { field: "mostrarServicos", label: "Mostrar serviços" },
  { field: "mostrarAvaliacoes", label: "Mostrar avaliações" },
  { field: "mostrarEndereco", label: "Mostrar endereço e mapa" },
  { field: "mostrarTelefone", label: "Mostrar telefone" },
  { field: "mostrarWhatsapp", label: "Mostrar botão WhatsApp" },
  { field: "mostrarRedesSociais", label: "Mostrar redes sociais" },
];

export function VisibilidadeToggle({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
            checked ? "bg-accent" : "bg-concreto/20"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              checked ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>
      {!checked ? (
        <p className="text-xs text-muted">
          Esta seção está oculta na sua página pública
        </p>
      ) : null}
    </div>
  );
}

export function RestaurarVisibilidadeButton({
  onClick,
}: {
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="rounded-lg border border-concreto/15 bg-transparent px-2.5 py-1 text-xs font-normal text-muted transition-colors hover:border-concreto/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-luz-servico/40"
      style={{ fontFamily: "var(--font-inter, Inter, system-ui, sans-serif)" }}
    >
      Restaurar padrão
    </button>
  );
}

export function RestaurarVisibilidadeModal({
  onConfirm,
  onCancel,
  isPending,
}: {
  onConfirm: () => void;
  onCancel: () => void;
  isPending?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restaurar-visibilidade-titulo"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
        <h2
          id="restaurar-visibilidade-titulo"
          className="text-xl font-semibold text-foreground"
        >
          Restaurar todos os itens para visível?
        </h2>
        <p className="mt-3 text-base leading-relaxed text-muted">
          Todas as seções da página pública voltarão a ficar visíveis para os
          clientes.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={isPending}
            onClick={onConfirm}
            className="inline-flex items-center justify-center rounded-xl bg-accent px-5 py-3 text-base font-semibold text-tinta transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {isPending ? "Salvando..." : "Confirmar"}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="rounded-xl px-5 py-3 text-base font-medium text-muted transition-colors hover:text-foreground disabled:opacity-60"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}

export function VisibilidadePublicaFields({
  values,
  onChange,
  isPetshop = false,
  nicho = null,
  subSegmento = null,
}: VisibilidadePublicaFieldsProps) {
  const vocab =
    nicho === "ESTETICA" ? vocabDe("ESTETICA", subSegmento) : null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {isPetshop
          ? "Escolha quais seções aparecem na página pública dos seus tutores."
          : vocab
            ? "Escolha quais seções aparecem na página pública das suas clientes."
            : "Escolha quais seções aparecem na página pública dos seus clientes."}
      </p>
      {VISIBILIDADE_ITENS.map((item) => {
        const label =
          isPetshop && item.field === "mostrarProfissionais"
            ? "Mostrar tosadores"
            : vocab && item.field === "mostrarProfissionais"
              ? `Mostrar ${vocab.profissionais.toLowerCase()}`
              : vocab && item.field === "mostrarServicos"
                ? `Mostrar ${vocab.servicos.toLowerCase()}`
                : item.label;
        return (
          <div key={item.field}>
            <input
              type="hidden"
              name={item.field}
              value={values[item.field] ? "true" : "false"}
            />
            <VisibilidadeToggle
              id={`visibilidade-${item.field}`}
              label={label}
              checked={values[item.field]}
              onChange={(value) => onChange(item.field, value)}
            />
          </div>
        );
      })}
    </div>
  );
}
