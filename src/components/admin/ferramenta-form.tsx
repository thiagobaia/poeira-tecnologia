"use client";

import type { FerramentaActionState } from "@/actions/admin/ferramenta-action-state";
import {
  criarFerramenta,
  editarFerramenta,
} from "@/actions/admin/ferramentas";
import {
  FERRAMENTA_ABAS,
  FERRAMENTA_CAMPO_ABA,
  badgeInicial,
  type AbaId,
  type FerramentaFormData,
} from "@/components/admin/ferramenta-form-const";
import { FerramentaFormDownloads } from "@/components/admin/ferramenta-form-downloads";
import { FerramentaFormGeral } from "@/components/admin/ferramenta-form-geral";
import { FerramentaFormMidia } from "@/components/admin/ferramenta-form-midia";
import { FerramentaFormPreco } from "@/components/admin/ferramenta-form-preco";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ferramentaEhGratuita } from "@/lib/ferramentas";
import {
  type FerramentaBadge,
  type FerramentaCategoria,
  type FerramentaDownloadItem,
  type FerramentaStatus,
} from "@/lib/validations/ferramenta";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: FerramentaActionState = {
  success: false,
  message: "",
};

type FerramentaFormProps = {
  mode: "create" | "edit";
  ferramenta?: FerramentaFormData;
};

export function FerramentaForm({ mode, ferramenta }: FerramentaFormProps) {
  const router = useRouter();
  const action = mode === "create" ? criarFerramenta : editarFerramenta;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [aba, setAba] = useState<AbaId>("geral");
  const [slug, setSlug] = useState(ferramenta?.slug ?? "");
  const [imagemCapa, setImagemCapa] = useState(ferramenta?.imagemCapa ?? "");
  const [enviandoCapa, setEnviandoCapa] = useState(false);
  const [ativa, setAtiva] = useState(ferramenta?.ativa ?? true);
  const [destaque, setDestaque] = useState(ferramenta?.destaque ?? false);
  const [categoria, setCategoria] = useState<FerramentaCategoria>(
    (ferramenta?.categoria as FerramentaCategoria) ?? "app",
  );
  const [videoUrl, setVideoUrl] = useState(ferramenta?.videoUrl ?? "");
  const [documentacao, setDocumentacao] = useState(
    ferramenta?.documentacao ?? "",
  );
  const [galeria, setGaleria] = useState<string[]>(ferramenta?.galeria ?? []);
  const [enviandoGaleria, setEnviandoGaleria] = useState(false);
  const [downloads, setDownloads] = useState<FerramentaDownloadItem[]>(
    ferramenta?.downloads ?? [],
  );
  const [statusPublicacao, setStatusPublicacao] = useState<FerramentaStatus>(
    (ferramenta?.statusPublicacao as FerramentaStatus) ?? "ATIVO",
  );
  const [badge, setBadge] = useState<FerramentaBadge>(
    badgeInicial(ferramenta?.badge),
  );
  const [linkPublico, setLinkPublico] = useState(ferramenta?.linkPublico ?? "");
  const [gratuita, setGratuita] = useState(
    Boolean(
      ferramenta &&
        (ferramentaEhGratuita(ferramenta.preco) ||
          ferramenta.badge === "gratuito"),
    ),
  );

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      if (mode === "create" && state.ferramentaId) {
        router.push(`/admin/ferramentas/${state.ferramentaId}`);
      }
      return;
    }
    toast.error(state.message);
    const primeiroCampo = state.fieldErrors
      ? Object.keys(state.fieldErrors)[0]
      : undefined;
    if (primeiroCampo && FERRAMENTA_CAMPO_ABA[primeiroCampo]) {
      setAba(FERRAMENTA_CAMPO_ABA[primeiroCampo]);
    }
  }, [state, mode, router]);

  async function upload(file: File): Promise<string | null> {
    const body = new FormData();
    body.set("file", file);
    const res = await fetch("/api/admin/ferramentas/upload", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { path?: string; error?: string };
    if (!res.ok || !data.path) {
      toast.error(data.error ?? "Falha no upload.");
      return null;
    }
    return data.path;
  }

  async function onCapaChange(file: File | null) {
    if (!file) return;
    setEnviandoCapa(true);
    try {
      const path = await upload(file);
      if (path) {
        setImagemCapa(path);
        toast.success("Capa enviada.");
      }
    } finally {
      setEnviandoCapa(false);
    }
  }

  async function onGaleriaAdd(files: FileList | null) {
    if (!files || files.length === 0) return;
    setEnviandoGaleria(true);
    try {
      const paths: string[] = [];
      for (const file of Array.from(files)) {
        const path = await upload(file);
        if (path) paths.push(path);
      }
      if (paths.length > 0) {
        setGaleria((atual) => [...atual, ...paths]);
        toast.success(
          `${paths.length} ${paths.length === 1 ? "imagem enviada" : "imagens enviadas"}.`,
        );
      }
    } finally {
      setEnviandoGaleria(false);
    }
  }

  return (
    <form action={formAction} className="space-y-5">
      {mode === "edit" && ferramenta ? (
        <input type="hidden" name="id" value={ferramenta.id} />
      ) : null}
      <input type="hidden" name="ativa" value={ativa ? "true" : "false"} />
      <input type="hidden" name="destaque" value={destaque ? "true" : "false"} />
      <input type="hidden" name="imagemCapa" value={imagemCapa} />
      <input type="hidden" name="categoria" value={categoria} />
      <input type="hidden" name="videoUrl" value={videoUrl} />
      <input type="hidden" name="documentacao" value={documentacao} />
      <input type="hidden" name="galeria" value={galeria.join("\n")} />
      <input type="hidden" name="linkPublico" value={linkPublico} />
      <input
        type="hidden"
        name="downloads"
        value={JSON.stringify(
          downloads.filter((d) => d.label.trim() && d.url.trim()),
        )}
      />
      <input type="hidden" name="statusPublicacao" value={statusPublicacao} />
      <input type="hidden" name="badge" value={gratuita ? "gratuito" : badge} />
      <input type="hidden" name="gratuita" value={gratuita ? "true" : "false"} />

      <nav
        className="flex flex-wrap gap-1 border-b border-border"
        aria-label="Seções do cadastro"
      >
        {FERRAMENTA_ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAba(a.id)}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition",
              aba === a.id
                ? "border-[#1F5C3F] text-[#1F5C3F]"
                : "border-transparent text-muted hover:text-foreground",
            )}
          >
            <a.Icon className="h-4 w-4" aria-hidden />
            {a.label}
          </button>
        ))}
      </nav>

      <div className={cn(aba !== "geral" && "hidden")}>
        <FerramentaFormGeral
          mode={mode}
          fieldErrors={state.fieldErrors}
          nomeDefault={ferramenta?.nome}
          slug={slug}
          onSlugChange={setSlug}
          categoria={categoria}
          onCategoriaChange={setCategoria}
          linkPublico={linkPublico}
          onLinkPublicoChange={setLinkPublico}
          descricaoCurtaDefault={ferramenta?.descricaoCurta ?? ""}
          descricaoDefault={ferramenta?.descricao}
          tagsDefault={ferramenta?.tags.join(", ") ?? ""}
          incluiDefault={ferramenta?.inclui?.join("\n") ?? ""}
          requisitosDefault={ferramenta?.requisitos?.join("\n") ?? ""}
        />
      </div>

      <div className={cn(aba !== "midia" && "hidden")}>
        <FerramentaFormMidia
          imagemCapa={imagemCapa}
          onImagemCapaChange={setImagemCapa}
          enviandoCapa={enviandoCapa}
          onCapaFile={onCapaChange}
          galeria={galeria}
          onGaleriaChange={setGaleria}
          enviandoGaleria={enviandoGaleria}
          onGaleriaFiles={onGaleriaAdd}
          videoUrl={videoUrl}
          onVideoUrlChange={setVideoUrl}
        />
      </div>

      <div className={cn(aba !== "docs" && "hidden")}>
        <label
          htmlFor="documentacao-textarea"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          Documentação (markdown)
        </label>
        <textarea
          id="documentacao-textarea"
          value={documentacao}
          onChange={(e) => setDocumentacao(e.target.value)}
          rows={16}
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 font-mono text-sm outline-none focus:border-[#1F5C3F]"
          placeholder="# Como usar&#10;&#10;Passo 1…&#10;Passo 2…"
        />
        <p className="mt-1 text-xs text-muted">
          Documentação técnica exibida em uma aba na página pública. Aceita
          markdown com títulos, listas, links, code blocks.
        </p>
      </div>

      <div className={cn(aba !== "downloads" && "hidden")}>
        <FerramentaFormDownloads
          downloads={downloads}
          onAdicionar={() =>
            setDownloads((atual) => [
              ...atual,
              { label: "", url: "", tipo: "arquivo", gratuito: false },
            ])
          }
          onAtualizar={(idx, patch) =>
            setDownloads((atual) =>
              atual.map((d, i) => (i === idx ? { ...d, ...patch } : d)),
            )
          }
          onRemover={(idx) =>
            setDownloads((atual) => atual.filter((_, i) => i !== idx))
          }
        />
      </div>

      <div className={cn(aba !== "preco" && "hidden")}>
        <FerramentaFormPreco
          gratuita={gratuita}
          onGratuitaChange={setGratuita}
          precoDefault={
            ferramenta && !ferramentaEhGratuita(ferramenta.preco)
              ? ferramenta.preco
              : undefined
          }
          precoError={state.fieldErrors?.preco?.[0]}
          statusPublicacao={statusPublicacao}
          onStatusChange={setStatusPublicacao}
          badge={badge}
          onBadgeChange={setBadge}
          ativa={ativa}
          onAtivaChange={setAtiva}
          destaque={destaque}
          onDestaqueChange={setDestaque}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        <Button
          type="submit"
          disabled={isPending || enviandoCapa || enviandoGaleria}
        >
          {isPending
            ? "Salvando..."
            : mode === "create"
              ? "Criar ferramenta"
              : "Salvar"}
        </Button>
      </div>
    </form>
  );
}
