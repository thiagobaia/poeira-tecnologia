"use client";

import { cn } from "@/lib/cn";
import { getVideoEmbedUrl, getVideoThumbnailUrl } from "@/lib/video-embed";
import { GripVertical, Loader2, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

type Props = {
  imagemCapa: string;
  onImagemCapaChange: (value: string) => void;
  enviandoCapa: boolean;
  onCapaFile: (file: File | null) => void;
  galeria: string[];
  onGaleriaChange: (value: string[]) => void;
  enviandoGaleria: boolean;
  onGaleriaFiles: (files: FileList | null) => void;
  videoUrl: string;
  onVideoUrlChange: (value: string) => void;
};

const ACCEPT_IMG = "image/jpeg,image/png,image/webp,image/gif";

function DropZone({
  multiple,
  disabled,
  loading,
  hint,
  onFiles,
}: {
  multiple?: boolean;
  disabled: boolean;
  loading: boolean;
  hint: string;
  onFiles: (files: FileList | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (!disabled) onFiles(e.dataTransfer.files);
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        dragOver
          ? "border-[#1F5C3F] bg-[#1F5C3F]/5"
          : "border-border hover:border-[#1F5C3F]/50",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_IMG}
        multiple={multiple}
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {loading ? (
        <Loader2 className="h-8 w-8 animate-spin text-[#1F5C3F]" aria-hidden />
      ) : (
        <Upload className="h-8 w-8 text-muted" aria-hidden />
      )}
      <span className="mt-3 text-sm font-medium text-foreground">
        {loading ? "Enviando…" : "Arraste ou clique para enviar"}
      </span>
      <span className="mt-1 text-xs text-muted">{hint}</span>
    </button>
  );
}

export function FerramentaFormMidia({
  imagemCapa,
  onImagemCapaChange,
  enviandoCapa,
  onCapaFile,
  galeria,
  onGaleriaChange,
  enviandoGaleria,
  onGaleriaFiles,
  videoUrl,
  onVideoUrlChange,
}: Props) {
  const [arrastando, setArrastando] = useState<number | null>(null);
  const thumb = getVideoThumbnailUrl(videoUrl);
  const embed = getVideoEmbedUrl(videoUrl);

  function reordenar(origem: number, destino: number) {
    if (origem === destino) return;
    const next = [...galeria];
    const [item] = next.splice(origem, 1);
    if (!item) return;
    next.splice(destino, 0, item);
    onGaleriaChange(next);
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">
          Imagem de capa
        </p>
        <p className="mb-3 text-xs text-muted">
          Aparece no card e no topo da página. Recomendado 1200 × 630px.
        </p>
        <DropZone
          disabled={enviandoCapa}
          loading={enviandoCapa}
          hint="JPG, PNG, WebP ou GIF"
          onFiles={(files) => onCapaFile(files?.[0] ?? null)}
        />
        {imagemCapa ? (
          <div className="mt-3 overflow-hidden rounded-xl border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imagemCapa}
              alt="Capa atual"
              className="aspect-video w-full object-cover"
            />
            <div className="flex justify-end border-t border-border bg-background px-3 py-2">
              <button
                type="button"
                onClick={() => onImagemCapaChange("")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-sm font-medium text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">
          Galeria de screenshots
        </p>
        <p className="mb-3 text-xs text-muted">
          Arraste para reordenar. Aceita várias imagens de uma vez.
        </p>
        <DropZone
          multiple
          disabled={enviandoGaleria}
          loading={enviandoGaleria}
          hint="Você pode selecionar várias imagens"
          onFiles={onGaleriaFiles}
        />
        {galeria.length > 0 ? (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {galeria.map((url, i) => (
              <li
                key={`${url}-${i}`}
                draggable
                onDragStart={() => setArrastando(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (arrastando !== null) reordenar(arrastando, i);
                  setArrastando(null);
                }}
                className={cn(
                  "group relative overflow-hidden rounded-lg border border-border",
                  arrastando === i && "opacity-60",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`Screenshot ${i + 1}`}
                  className="aspect-video w-full object-cover"
                />
                <span className="absolute left-1 top-1 rounded bg-black/55 p-0.5 text-white">
                  <GripVertical className="h-3.5 w-3.5" aria-hidden />
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onGaleriaChange(galeria.filter((_, idx) => idx !== i));
                    toast.success("Imagem removida.");
                  }}
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white"
                  aria-label={`Remover screenshot ${i + 1}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="videoUrl-input"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          URL do vídeo (YouTube/Vimeo)
        </label>
        <input
          id="videoUrl-input"
          type="url"
          value={videoUrl}
          onChange={(e) => onVideoUrlChange(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=…"
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
        />
        <p className="mt-1 text-xs text-muted">
          O vídeo é incorporado na página da ferramenta.
        </p>
        {embed ? (
          <div className="mt-3 overflow-hidden rounded-xl border border-border">
            {thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumb}
                alt="Prévia do vídeo"
                className="aspect-video w-full object-cover"
              />
            ) : (
              <iframe
                src={embed}
                title="Prévia do vídeo"
                className="aspect-video w-full"
                allow="fullscreen"
              />
            )}
          </div>
        ) : videoUrl.trim() ? (
          <p className="mt-2 text-xs text-red-500">
            URL não reconhecida. Use um link do YouTube ou Vimeo.
          </p>
        ) : null}
      </div>
    </div>
  );
}
