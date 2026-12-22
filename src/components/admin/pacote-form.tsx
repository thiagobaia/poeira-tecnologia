"use client";

import {
  criarPacote,
  editarPacote,
  type PacoteActionState,
} from "@/actions/admin/pacotes";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { TextareaField } from "@/components/ui/textarea-field";
import {
  PALETA_SLUGS,
  TEMA_SLUGS,
  TENANT_PALETAS,
  TENANT_TEMAS,
  type PaletaSlug,
  type TemaSlug,
} from "@/lib/tenant-site-themes";
import type { TipoPacoteValue } from "@/lib/validations/pacote";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const initialState: PacoteActionState = {
  success: false,
  message: "",
};

const TIPO_OPTIONS = [
  { value: "TEMAS", label: "Temas" },
  { value: "PALETAS", label: "Paletas" },
  { value: "UNIDADES", label: "Unidades" },
  { value: "DOMINIO", label: "Domínio" },
];

type PacoteConteudo = {
  temas?: string[];
  paletas?: string[];
  unidadesExtras?: number;
  liberado?: boolean;
};

type PacoteFormProps = {
  mode: "create" | "edit";
  pacote?: {
    id: string;
    nome: string;
    descricao: string | null;
    tipo: TipoPacoteValue;
    preco: string;
    ativo: boolean;
    conteudo: PacoteConteudo;
    precoPromocional?: string | null;
    precoPromocionalInicio?: string | null;
    precoPromocionalFim?: string | null;
  };
};

type SwitchFieldProps = {
  id: string;
  name?: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function SwitchField({
  id,
  name,
  label,
  description,
  checked,
  onChange,
}: SwitchFieldProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">
        {name ? (
          <input type="hidden" name={name} value={checked ? "true" : "false"} />
        ) : null}
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className="relative h-6 w-11 rounded-full transition-colors"
          style={{ backgroundColor: checked ? "#1F5C3F" : "var(--border)" }}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              checked ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

function parseConteudoInicial(
  tipo: TipoPacoteValue,
  conteudo?: PacoteConteudo,
) {
  return {
    temas: (conteudo?.temas ?? []).filter((t): t is TemaSlug =>
      (TEMA_SLUGS as readonly string[]).includes(t),
    ),
    paletas: (conteudo?.paletas ?? []).filter((p): p is PaletaSlug =>
      (PALETA_SLUGS as readonly string[]).includes(p),
    ),
    unidadesExtras: conteudo?.unidadesExtras ?? 1,
    liberado: conteudo?.liberado ?? tipo === "DOMINIO",
  };
}

export function PacoteForm({ mode, pacote }: PacoteFormProps) {
  const router = useRouter();
  const action = mode === "create" ? criarPacote : editarPacote;
  const [state, formAction, isPending] = useActionState(action, initialState);

  const [tipo, setTipo] = useState<TipoPacoteValue>(pacote?.tipo ?? "TEMAS");
  const [ativo, setAtivo] = useState(pacote?.ativo ?? true);
  const inicial = parseConteudoInicial(pacote?.tipo ?? "TEMAS", pacote?.conteudo);
  const [temas, setTemas] = useState<TemaSlug[]>(inicial.temas);
  const [paletas, setPaletas] = useState<PaletaSlug[]>(inicial.paletas);
  const [unidadesExtras, setUnidadesExtras] = useState(inicial.unidadesExtras);
  const [liberado, setLiberado] = useState(inicial.liberado);

  const conteudoJson = useMemo(() => {
    if (tipo === "TEMAS") return JSON.stringify({ temas });
    if (tipo === "PALETAS") return JSON.stringify({ paletas });
    if (tipo === "UNIDADES") return JSON.stringify({ unidadesExtras });
    return JSON.stringify({ liberado: true });
  }, [tipo, temas, paletas, unidadesExtras]);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      router.push("/admin/pacotes");
      return;
    }

    toast.error(state.message);
  }, [state, router]);

  function toggleTema(slug: TemaSlug) {
    setTemas((atual) =>
      atual.includes(slug)
        ? atual.filter((t) => t !== slug)
        : [...atual, slug],
    );
  }

  function togglePaleta(slug: PaletaSlug) {
    setPaletas((atual) =>
      atual.includes(slug)
        ? atual.filter((p) => p !== slug)
        : [...atual, slug],
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      {mode === "edit" && pacote ? (
        <input type="hidden" name="id" value={pacote.id} />
      ) : null}

      <input type="hidden" name="conteudo" value={conteudoJson} />
      <input type="hidden" name="tipo" value={tipo} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">
            Identidade do pacote
          </h2>
          <p className="mt-1 text-sm text-muted">
            Nome, descrição e preço de venda.
          </p>

          <div className="mt-5 space-y-4">
            <FormField
              id="nome"
              name="nome"
              label="Nome do pacote"
              placeholder="Ex.: Temas Premium"
              defaultValue={pacote?.nome}
              error={state.fieldErrors?.nome?.[0]}
            />

            <TextareaField
              id="descricao"
              name="descricao"
              label="Descrição"
              placeholder="Descreva o pacote..."
              defaultValue={pacote?.descricao ?? ""}
              required={false}
              error={state.fieldErrors?.descricao?.[0]}
            />

            <FormField
              id="preco"
              name="preco"
              type="number"
              label="Preço (R$)"
              placeholder="49.90"
              hint="Use ponto para centavos. Ex.: 49.90"
              defaultValue={pacote?.preco}
              error={state.fieldErrors?.preco?.[0]}
            />

            <div className="rounded-xl border border-border bg-surface/50 p-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Preço promocional (opcional)
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Se houver campanha ativa ao mesmo tempo, o cliente vê o menor
                  preço.
                </p>
              </div>
              <FormField
                id="precoPromocional"
                name="precoPromocional"
                type="number"
                label="Valor promocional (R$)"
                placeholder="29.90"
                defaultValue={pacote?.precoPromocional ?? ""}
                error={state.fieldErrors?.precoPromocional?.[0]}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="precoPromocionalInicio"
                  name="precoPromocionalInicio"
                  type="datetime-local"
                  label="Início da promoção"
                  defaultValue={pacote?.precoPromocionalInicio ?? ""}
                />
                <FormField
                  id="precoPromocionalFim"
                  name="precoPromocionalFim"
                  type="datetime-local"
                  label="Fim da promoção"
                  defaultValue={pacote?.precoPromocionalFim ?? ""}
                  error={state.fieldErrors?.precoPromocionalFim?.[0]}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">
            Tipo e status
          </h2>
          <p className="mt-1 text-sm text-muted">
            O tipo define o conteúdo liberado pelo pacote.
          </p>

          <div className="mt-5 space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="tipo-select"
                className="block text-sm font-medium tracking-wide text-concreto"
              >
                Tipo
              </label>
              <select
                id="tipo-select"
                value={tipo}
                onChange={(e) => {
                  const next = e.target.value as TipoPacoteValue;
                  setTipo(next);
                  if (next === "DOMINIO") setLiberado(true);
                }}
                className="w-full rounded-xl border border-concreto/12 bg-surface px-4 py-3 text-sm text-foreground outline-none transition-colors focus:border-luz-servico/50 focus:ring-2 focus:ring-luz-servico/10"
              >
                {TIPO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {state.fieldErrors?.tipo?.[0] ? (
                <p className="text-xs text-error">{state.fieldErrors.tipo[0]}</p>
              ) : null}
            </div>

            <SwitchField
              id="ativo"
              name="ativo"
              label="Pacote ativo"
              description="Pacotes inativos não aparecem para vínculo ou venda."
              checked={ativo}
              onChange={setAtivo}
            />
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-border bg-background p-6">
        <h2 className="text-base font-semibold text-foreground">Conteúdo</h2>
        <p className="mt-1 text-sm text-muted">
          {tipo === "TEMAS" && "Selecione os temas liberados por este pacote."}
          {tipo === "PALETAS" &&
            "Selecione as paletas liberadas por este pacote."}
          {tipo === "UNIDADES" &&
            "Defina quantas unidades extras este pacote concede."}
          {tipo === "DOMINIO" &&
            "Domínio customizado: liberado quando o pacote está ativo."}
        </p>

        <div className="mt-5">
          {tipo === "TEMAS" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TENANT_TEMAS.map((tema) => {
                const checked = temas.includes(tema.slug);
                return (
                  <label
                    key={tema.slug}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                      checked
                        ? "border-[#1F5C3F] bg-[#1F5C3F]/5 text-foreground"
                        : "border-border text-muted hover:text-foreground"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTema(tema.slug)}
                      className="h-4 w-4 accent-[#1F5C3F]"
                    />
                    {tema.nome}
                  </label>
                );
              })}
            </div>
          ) : null}

          {tipo === "PALETAS" ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TENANT_PALETAS.map((paleta) => {
                const checked = paletas.includes(paleta.slug);
                return (
                  <label
                    key={paleta.slug}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors ${
                      checked
                        ? "border-[#1F5C3F] bg-[#1F5C3F]/5 text-foreground"
                        : "border-border text-muted hover:text-foreground"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePaleta(paleta.slug)}
                      className="h-4 w-4 accent-[#1F5C3F]"
                    />
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: paleta.accent }}
                    />
                    {paleta.nome}
                  </label>
                );
              })}
            </div>
          ) : null}

          {tipo === "UNIDADES" ? (
            <div className="space-y-2">
              <label
                htmlFor="unidadesExtras"
                className="block text-sm font-medium tracking-wide text-concreto"
              >
                Unidades extras
              </label>
              <input
                id="unidadesExtras"
                type="number"
                min={1}
                max={100}
                value={unidadesExtras}
                onChange={(e) =>
                  setUnidadesExtras(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full rounded-xl border border-concreto/12 bg-surface px-4 py-3 text-sm text-foreground outline-none transition-colors focus:border-luz-servico/50 focus:ring-2 focus:ring-luz-servico/10"
              />
              <p className="text-xs leading-relaxed text-aco">
                Quantidade de unidades adicionais liberadas.
              </p>
            </div>
          ) : null}

          {tipo === "DOMINIO" ? (
            <SwitchField
              id="liberado"
              label="Liberar domínio customizado"
              description="Quando ativo, a conta com este pacote pode usar domínio próprio."
              checked={liberado}
              onChange={setLiberado}
            />
          ) : null}

          {state.fieldErrors?.conteudo?.[0] ? (
            <p className="mt-3 text-xs text-error">
              {state.fieldErrors.conteudo[0]}
            </p>
          ) : null}
        </div>
      </section>

      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Salvando..."
            : mode === "create"
              ? "Criar pacote"
              : "Salvar alterações"}
        </Button>
        <Link
          href="/admin/pacotes"
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:text-accent"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
