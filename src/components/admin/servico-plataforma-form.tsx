"use client";

import {
  criarServicoPlataforma,
  editarServicoPlataforma,
  type ServicoPlataformaActionState,
} from "@/actions/admin/servicos-plataforma";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { SERVICO_ICONES } from "@/lib/servicos-icones";
import { slugifyServicoPlataforma } from "@/lib/validations/servico-plataforma";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: ServicoPlataformaActionState = { success: false, message: "" };

type Props = {
  mode: "create" | "edit";
  servico?: {
    id: string;
    nome: string;
    slug: string;
    descricao: string;
    descricaoCurta: string | null;
    icone: string | null;
    imagemCapa: string | null;
    casesExemplos: string | null;
    faqsTexto: string;
    ativo: boolean;
    destaque: boolean;
    ordem: number;
  };
};

export function ServicoPlataformaForm({ mode, servico }: Props) {
  const router = useRouter();
  const action = mode === "create" ? criarServicoPlataforma : editarServicoPlataforma;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [slug, setSlug] = useState(servico?.slug ?? "");
  const [imagemCapa, setImagemCapa] = useState(servico?.imagemCapa ?? "");
  const [enviandoCapa, setEnviandoCapa] = useState(false);
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);
  const [destaque, setDestaque] = useState(servico?.destaque ?? false);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      if (mode === "create" && state.servicoId) {
        router.push(`/admin/servicos/${state.servicoId}`);
      }
      return;
    }
    toast.error(state.message);
  }, [state, mode, router]);

  async function onCapaChange(file: File | null) {
    if (!file) return;
    setEnviandoCapa(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const res = await fetch("/api/admin/ferramentas/upload", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        toast.error(data.error ?? "Falha no upload.");
        return;
      }
      setImagemCapa(data.path);
      toast.success("Capa enviada.");
    } finally {
      setEnviandoCapa(false);
    }
  }

  return (
    <form action={formAction} className="space-y-5">
      {mode === "edit" && servico ? <input type="hidden" name="id" value={servico.id} /> : null}
      <input type="hidden" name="ativo" value={ativo ? "true" : "false"} />
      <input type="hidden" name="destaque" value={destaque ? "true" : "false"} />
      <input type="hidden" name="imagemCapa" value={imagemCapa} />

      <FormField
        id="nome"
        name="nome"
        label="Nome"
        defaultValue={servico?.nome}
        error={state.fieldErrors?.nome?.[0]}
        onChange={(e) => {
          if (mode === "create") setSlug(slugifyServicoPlataforma(e.target.value));
        }}
      />
      <FormField
        id="slug"
        name="slug"
        label="Slug"
        value={slug}
        onChange={(e) => setSlug(slugifyServicoPlataforma(e.target.value))}
        error={state.fieldErrors?.slug?.[0]}
        hint="URL pública /servicos/seu-slug"
      />
      <div className="space-y-2">
        <label htmlFor="icone" className="block text-sm font-medium tracking-wide text-concreto">
          Ícone
        </label>
        <select
          id="icone"
          name="icone"
          defaultValue={servico?.icone ?? "Sparkles"}
          className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px] text-foreground"
        >
          {SERVICO_ICONES.map((nome) => (
            <option key={nome} value={nome}>
              {nome}
            </option>
          ))}
        </select>
      </div>
      <TextareaField
        id="descricaoCurta"
        name="descricaoCurta"
        label="Descrição curta"
        required={false}
        rows={2}
        defaultValue={servico?.descricaoCurta ?? ""}
        error={state.fieldErrors?.descricaoCurta?.[0]}
      />
      <TextareaField
        id="descricao"
        name="descricao"
        label="Descrição completa"
        rows={8}
        defaultValue={servico?.descricao}
        error={state.fieldErrors?.descricao?.[0]}
      />
      <TextareaField
        id="casesExemplos"
        name="casesExemplos"
        label="Cases / exemplos"
        required={false}
        rows={6}
        defaultValue={servico?.casesExemplos ?? ""}
        error={state.fieldErrors?.casesExemplos?.[0]}
      />
      <TextareaField
        id="faqsTexto"
        name="faqsTexto"
        label="FAQ"
        required={false}
        rows={8}
        hint="Cada pergunta em um bloco: primeira linha é a pergunta, as seguintes a resposta. Separe FAQs com linha em branco."
        defaultValue={servico?.faqsTexto ?? ""}
        error={state.fieldErrors?.faqsTexto?.[0]}
      />
      <FormField
        id="ordem"
        name="ordem"
        type="number"
        label="Ordem de exibição"
        defaultValue={String(servico?.ordem ?? 0)}
        error={state.fieldErrors?.ordem?.[0]}
      />

      <div className="space-y-2">
        <p className="text-sm font-medium tracking-wide text-concreto">Imagem de capa</p>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="block text-[15px]"
          disabled={enviandoCapa}
          onChange={(e) => onCapaChange(e.target.files?.[0] ?? null)}
        />
        {imagemCapa ? (
          <p className="text-[15px] text-muted">Capa: {imagemCapa}</p>
        ) : null}
      </div>

      <label className="flex items-center gap-2 text-[15px]">
        <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
        Publicado
      </label>
      <label className="flex items-center gap-2 text-[15px]">
        <input
          type="checkbox"
          checked={destaque}
          onChange={(e) => setDestaque(e.target.checked)}
        />
        Destaque
      </label>

      <Button type="submit" disabled={isPending}>
        {isPending ? "Salvando…" : mode === "create" ? "Criar serviço" : "Salvar"}
      </Button>
    </form>
  );
}
