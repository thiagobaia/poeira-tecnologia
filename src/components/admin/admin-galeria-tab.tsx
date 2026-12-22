"use client";

import { removerGaleriaNichoFoto } from "@/actions/admin/galeria";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { cn } from "@/lib/cn";
import {
  GALERIA_MAX_FOTOS,
  GALERIA_SEGMENTOS_ORDEM,
  type GaleriaNichoFotoItem,
} from "@/lib/galeria-paths";
import { NICHO_LABELS, type NichoValue } from "@/lib/nicho";
import { ChevronDown, ImageIcon, Trash2, Upload } from "lucide-react";
import { Component, type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";

type AdminGaleriaTabProps = {
  galeriaPorSegmento: Record<NichoValue, GaleriaNichoFotoItem[]>;
};

function fotosValidas(
  fotos: GaleriaNichoFotoItem[] | undefined,
): GaleriaNichoFotoItem[] {
  if (!Array.isArray(fotos)) return [];
  return fotos.filter(
    (foto) =>
      foto &&
      typeof foto.id === "string" &&
      typeof foto.url === "string" &&
      foto.url.length > 0,
  );
}

class GaleriaErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <AdminCard static className="p-6">
          <p className="text-sm text-foreground">
            Não foi possível atualizar a galeria. Recarregue a página.
          </p>
        </AdminCard>
      );
    }
    return this.props.children;
  }
}

export function AdminGaleriaTab({ galeriaPorSegmento }: AdminGaleriaTabProps) {
  const [fotosPorSegmento, setFotosPorSegmento] = useState(galeriaPorSegmento);
  const [uploadingSegmento, setUploadingSegmento] = useState<NichoValue | null>(
    null,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setFotosPorSegmento(galeriaPorSegmento);
  }, [galeriaPorSegmento]);

  async function handleUpload(segmento: NichoValue, files: FileList | File[]) {
    if (uploadingSegmento) return;

    const formData = new FormData();
    formData.set("segmento", segmento);
    for (const file of Array.from(files)) {
      if (file.size > 0) formData.append("foto", file);
    }

    setUploadingSegmento(segmento);
    try {
      const response = await fetch("/api/admin/galeria", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        fotos?: GaleriaNichoFotoItem[];
      } | null;

      if (!result?.success) {
        toast.error(result?.message || "Não foi possível enviar a foto.");
        return;
      }

      toast.success(result.message || "Foto adicionada à galeria.");
      if (Array.isArray(result.fotos)) {
        setFotosPorSegmento((atual) => ({
          ...atual,
          [segmento]: fotosValidas(result.fotos),
        }));
      }
    } catch {
      toast.error("Não foi possível enviar a foto. Tente de novo.");
    } finally {
      setUploadingSegmento(null);
    }
  }

  async function handleDelete(fotoId: string, segmento: NichoValue) {
    setDeletingId(fotoId);
    try {
      const result = await removerGaleriaNichoFoto(fotoId);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setFotosPorSegmento((atual) => ({
        ...atual,
        [segmento]: fotosValidas(atual[segmento]).filter(
          (foto) => foto.id !== fotoId,
        ),
      }));
    } catch {
      toast.error("Não foi possível remover a foto.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <GaleriaErrorBoundary>
      <div className="space-y-3">
        <AdminCard static className="p-6">
          <h2 className="font-semibold text-foreground">Galeria por segmento</h2>
          <p className="mt-1 text-sm text-muted">
            Fotos padrão da one-page e da identidade visual de cada nicho. JPG,
            PNG ou WebP, até 5 MB. Máximo de {GALERIA_MAX_FOTOS} fotos por
            segmento.
          </p>
        </AdminCard>

        {GALERIA_SEGMENTOS_ORDEM.map((segmento, index) => (
          <SegmentoAccordion
            key={segmento}
            segmento={segmento}
            fotos={fotosValidas(fotosPorSegmento[segmento])}
            defaultOpen={index === 0}
            uploading={uploadingSegmento === segmento}
            deletingId={deletingId}
            onUpload={handleUpload}
            onDelete={(fotoId) => handleDelete(fotoId, segmento)}
          />
        ))}
      </div>
    </GaleriaErrorBoundary>
  );
}

function SegmentoAccordion({
  segmento,
  fotos,
  defaultOpen,
  uploading,
  deletingId,
  onUpload,
  onDelete,
}: {
  segmento: NichoValue;
  fotos: GaleriaNichoFotoItem[];
  defaultOpen: boolean;
  uploading: boolean;
  deletingId: string | null;
  onUpload: (segmento: NichoValue, files: FileList | File[]) => void;
  onDelete: (fotoId: string) => void;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [aberto, setAberto] = useState(defaultOpen);
  const podeEnviar = fotos.length < GALERIA_MAX_FOTOS;

  function enviarArquivos(files: FileList | File[] | null | undefined) {
    if (!podeEnviar || uploading || !files?.length) return;
    try {
      onUpload(segmento, files);
    } catch {
      toast.error("Não foi possível enviar a foto.");
    }
  }

  return (
    <details
      open={aberto}
      onToggle={(event) => setAberto(event.currentTarget.open)}
      className="group overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-card-elevated)]"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-foreground [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-3">
          <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
          <span className="font-semibold">{NICHO_LABELS[segmento]}</span>
        </span>
        <span className="text-sm text-muted">
          {fotos.length}/{GALERIA_MAX_FOTOS}
        </span>
      </summary>

      <div className="space-y-4 border-t border-[var(--color-border-subtle)] px-5 py-5">
        {fotos.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <ImageIcon className="h-7 w-7 text-muted" aria-hidden />
            <p className="text-sm font-medium text-foreground">
              Nenhuma foto neste segmento
            </p>
            <p className="max-w-md text-sm text-muted">
              Envie as fotos padrão. Elas aparecem na one-page e na aba Galeria
              da identidade visual.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {fotos.map((foto, index) => (
              <li
                key={foto.id}
                className="group/item relative overflow-hidden rounded-xl border border-border"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={foto.url}
                  alt={`Foto ${index + 1} de ${NICHO_LABELS[segmento]}`}
                  className="aspect-[4/3] w-full object-cover"
                />
                <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-white">
                  {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onDelete(foto.id)}
                  disabled={Boolean(deletingId) && deletingId === foto.id}
                  className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white opacity-0 transition-opacity group-hover/item:opacity-100 focus-visible:opacity-100 disabled:opacity-50"
                  aria-label={`Remover foto ${index + 1}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2">
          <label
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors",
              podeEnviar
                ? "cursor-pointer border-border hover:border-[var(--accent)]/40"
                : "cursor-not-allowed opacity-60",
              dragOver && podeEnviar
                ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]"
                : "",
            )}
            onDragOver={(event) => {
              event.preventDefault();
              if (podeEnviar) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragOver(false);
              enviarArquivos(event.dataTransfer.files);
            }}
          >
            <Upload className="h-5 w-5 text-muted" aria-hidden />
            <span className="text-sm font-medium text-foreground">
              {podeEnviar
                ? "Enviar nova foto"
                : `Limite de ${GALERIA_MAX_FOTOS} fotos atingido`}
            </span>
            <span className="text-xs text-muted">
              Clique para selecionar ou arraste o arquivo
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={!podeEnviar || uploading}
              className="sr-only"
              onChange={(event) => {
                const input = event.currentTarget;
                enviarArquivos(input.files);
                input.value = "";
              }}
            />
          </label>
          {uploading ? (
            <p className="text-sm text-muted">Enviando…</p>
          ) : null}
        </div>
      </div>
    </details>
  );
}
