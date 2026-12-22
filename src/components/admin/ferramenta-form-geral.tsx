"use client";

import { FormField } from "@/components/ui/form-field";
import { TextareaField } from "@/components/ui/textarea-field";
import {
  FERRAMENTA_CATEGORIAS,
  type FerramentaCategoria,
  slugifyFerramenta,
} from "@/lib/validations/ferramenta";

const CATEGORIA_LABEL: Record<string, string> = {
  app: "App",
  template: "Template",
  material: "Material",
  plugin: "Plugin",
};

type Props = {
  mode: "create" | "edit";
  fieldErrors?: Record<string, string[]>;
  nomeDefault?: string;
  slug: string;
  onSlugChange: (value: string) => void;
  categoria: FerramentaCategoria;
  onCategoriaChange: (value: FerramentaCategoria) => void;
  linkPublico: string;
  onLinkPublicoChange: (value: string) => void;
  descricaoCurtaDefault?: string;
  descricaoDefault?: string;
  tagsDefault?: string;
  incluiDefault?: string;
  requisitosDefault?: string;
};

export function FerramentaFormGeral({
  mode,
  fieldErrors,
  nomeDefault,
  slug,
  onSlugChange,
  categoria,
  onCategoriaChange,
  linkPublico,
  onLinkPublicoChange,
  descricaoCurtaDefault,
  descricaoDefault,
  tagsDefault,
  incluiDefault,
  requisitosDefault,
}: Props) {
  return (
    <div className="space-y-4">
      <FormField
        id="nome"
        name="nome"
        label="Nome *"
        required={false}
        defaultValue={nomeDefault}
        error={fieldErrors?.nome?.[0]}
        onChange={(e) => {
          if (mode === "create") onSlugChange(slugifyFerramenta(e.target.value));
        }}
      />
      <FormField
        id="slug"
        name="slug"
        label="Slug *"
        required={false}
        value={slug}
        onChange={(e) => onSlugChange(slugifyFerramenta(e.target.value))}
        error={fieldErrors?.slug?.[0]}
        hint="Usado na URL pública /ferramentas/seu-slug"
      />

      <div>
        <label
          htmlFor="categoria-select"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          Categoria / Tipo
        </label>
        <select
          id="categoria-select"
          value={categoria}
          onChange={(e) =>
            onCategoriaChange(e.target.value as FerramentaCategoria)
          }
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
        >
          {FERRAMENTA_CATEGORIAS.map((c) => (
            <option key={c} value={c}>
              {CATEGORIA_LABEL[c]}
            </option>
          ))}
        </select>
      </div>

      <FormField
        id="linkPublico"
        name="linkPublicoVisible"
        type="text"
        label="Link público"
        required={false}
        value={linkPublico}
        onChange={(e) => onLinkPublicoChange(e.target.value)}
        placeholder="https://seuapp.com"
        error={fieldErrors?.linkPublico?.[0]}
        hint="Se a ferramenta tem uma versão online ou demo, cole o link aqui. Aparece como botão 'Acessar online' na página pública."
      />

      <TextareaField
        id="descricaoCurta"
        name="descricaoCurta"
        label="Descrição curta"
        required={false}
        rows={2}
        defaultValue={descricaoCurtaDefault ?? ""}
        error={fieldErrors?.descricaoCurta?.[0]}
        hint="Aparece nos cards da vitrine (máx 280 caracteres)."
      />
      <TextareaField
        id="descricao"
        name="descricao"
        label="Descrição completa (markdown)"
        required={false}
        rows={8}
        defaultValue={descricaoDefault}
        error={fieldErrors?.descricao?.[0]}
        hint="Opcional. Aceita markdown."
      />
      <FormField
        id="tags"
        name="tags"
        label="Tags"
        required={false}
        defaultValue={tagsDefault}
        hint="Opcional. Separe por vírgula"
        error={fieldErrors?.tags?.[0]}
      />
      <TextareaField
        id="inclui"
        name="inclui"
        label="O que vem junto"
        required={false}
        rows={4}
        defaultValue={incluiDefault ?? ""}
        error={fieldErrors?.inclui?.[0]}
        hint="Um item por linha. Ex.: Código-fonte completo · Guia de instalação · Atualizações sem custo."
      />
      <TextareaField
        id="requisitos"
        name="requisitos"
        label="Requisitos"
        required={false}
        rows={3}
        defaultValue={requisitosDefault ?? ""}
        error={fieldErrors?.requisitos?.[0]}
        hint="Um item por linha. Ex.: Node 20+ · Conta na Vercel."
      />
    </div>
  );
}
