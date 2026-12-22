"use client";

import { cn } from "@/lib/cn";
import {
  otimizarFotoPortfolio,
  validarArquivoPortfolio,
  type AspectoPortfolio,
} from "@/lib/portfolio-image-client";
import { ImagePlus, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

type PortfolioPhotoFieldProps = {
  label: string;
  obrigatorio?: boolean;
  previewUrl: string | null;
  onFile: (file: File | null) => void;
  onClear?: () => void;
  aspecto: AspectoPortfolio;
};

export function PortfolioPhotoField({
  label,
  obrigatorio = false,
  previewUrl,
  onFile,
  onClear,
  aspecto,
}: PortfolioPhotoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [processando, setProcessando] = useState(false);
  const aspectClass = aspecto === "3:4" ? "aspect-[3/4]" : "aspect-square";

  async function handleChange(file: File | undefined) {
    if (!file) return;
    const erro = validarArquivoPortfolio(file);
    if (erro) {
      toast.error(erro);
      return;
    }
    setProcessando(true);
    try {
      const otimizado = await otimizarFotoPortfolio(file, aspecto);
      onFile(otimizado);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao processar a imagem.");
    } finally {
      setProcessando(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium tracking-wide text-concreto">
        {label}
        {obrigatorio ? <span className="text-error"> *</span> : null}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => void handleChange(event.target.files?.[0])}
      />
      <div className="relative">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={processando}
          className={cn(
            "flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl bg-[var(--trilho)] text-aco transition-colors hover:text-foreground",
            aspectClass,
          )}
        >
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt={label}
              className="h-full w-full object-cover"
            />
          ) : (
            <>
              <ImagePlus className="h-8 w-8" />
              <span className="mt-2 px-3 text-center text-xs">
                {processando ? "Otimizando…" : "JPG, PNG ou WebP"}
              </span>
            </>
          )}
        </button>
        {previewUrl && onClear ? (
          <button
            type="button"
            onClick={onClear}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white"
            aria-label={`Remover ${label.toLowerCase()}`}
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
