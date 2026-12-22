"use client";

import { cn } from "@/lib/cn";
import {
  PROFILE_PHOTO_FILENAME_HEADER,
  PROFILE_PHOTO_GENERIC_ERROR,
  PROFILE_PHOTO_HELPER_TEXT,
  PROFILE_PHOTO_MIME_HEADER,
  PROFILE_PHOTO_UPLOAD_URL,
  validateProfilePhotoFile,
} from "@/lib/user-profile-client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type FotoPerfilUploaderProps = {
  fotoAtual: string | null;
  variant?: "dashboard" | "tenant";
  onUploaded?: (fotoPerfil: string | null) => void;
};

type FotoApiResponse = {
  message?: string;
  error?: string;
  fotoPerfil?: string | null;
};

/**
 * Upload de foto no mesmo espírito do formulário de produtos do nicho:
 * seleciona → POST imediato → atualiza preview com a URL retornada pela API.
 */
export function FotoPerfilUploader({
  fotoAtual,
  variant = "dashboard",
  onUploaded,
}: FotoPerfilUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadingRef = useRef(false);
  const [preview, setPreview] = useState<string | null>(fotoAtual);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);

  const setPreviewSafe = useCallback((url: string | null) => {
    setPreview((current) => {
      if (current?.startsWith("blob:") && current !== url) {
        URL.revokeObjectURL(current);
      }
      return url;
    });
  }, []);

  // Espelha a fonte de verdade do pai (após refresh / props novas).
  useEffect(() => {
    setPreviewSafe(fotoAtual);
  }, [fotoAtual, setPreviewSafe]);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  async function handleUpload(file: File) {
    if (uploadingRef.current) return;

    const validation = validateProfilePhotoFile(file);
    if (!validation.ok) {
      toast.error(validation.message);
      return;
    }

    uploadingRef.current = true;
    setUploading(true);
    // Preview otimista enquanto sobe (mesmo padrão visual do nicho).
    setPreviewSafe(URL.createObjectURL(file));

    try {
      // Body binário puro — evita multipart sem boundary (bug Next/proxy).
      const res = await fetch(PROFILE_PHOTO_UPLOAD_URL, {
        method: "POST",
        headers: {
          "Content-Type": validation.mimeType,
          [PROFILE_PHOTO_MIME_HEADER]: validation.mimeType,
          [PROFILE_PHOTO_FILENAME_HEADER]: encodeURIComponent(file.name || "foto.jpg"),
        },
        body: file,
        credentials: "same-origin",
      });

      const data = (await res.json().catch(() => ({}))) as FotoApiResponse;

      if (!res.ok) {
        setPreviewSafe(fotoAtual);
        toast.error(data.error ?? PROFILE_PHOTO_GENERIC_ERROR);
        return;
      }

      const novaFoto = data.fotoPerfil ?? null;
      setPreviewSafe(novaFoto);
      onUploaded?.(novaFoto);
      toast.success(data.message ?? "Foto atualizada com sucesso!");
      router.refresh();
    } catch {
      setPreviewSafe(fotoAtual);
      toast.error(PROFILE_PHOTO_GENERIC_ERROR);
    } finally {
      uploadingRef.current = false;
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function removerFoto() {
    if (uploadingRef.current || removing) return;

    setRemoving(true);
    try {
      const res = await fetch(PROFILE_PHOTO_UPLOAD_URL, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = (await res.json().catch(() => ({}))) as FotoApiResponse;

      if (!res.ok) {
        toast.error(data.error ?? PROFILE_PHOTO_GENERIC_ERROR);
        return;
      }

      setPreviewSafe(null);
      onUploaded?.(null);
      toast.success(data.message ?? "Foto removida com sucesso!");
      router.refresh();
    } catch {
      toast.error(PROFILE_PHOTO_GENERIC_ERROR);
    } finally {
      setRemoving(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const isDashboard = variant === "dashboard";
  const busy = uploading || removing;
  const canRemove = Boolean(fotoAtual || preview) && !busy;

  return (
    <div className={isDashboard ? "space-y-2" : "flex flex-wrap items-center gap-4"}>
      <label
        htmlFor="foto-perfil-input"
        className={
          isDashboard
            ? "mb-2 block text-base font-semibold text-foreground"
            : "sr-only"
        }
      >
        Foto de perfil
      </label>

      <div className="flex items-center gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={preview}
            src={preview}
            alt="Foto de perfil"
            className={cn(
              "h-20 w-20 rounded-full object-cover",
                          )}
            style={!isDashboard ? { width: 80, height: 80 } : undefined}
          />
        ) : (
          <div
            className={cn(
              "flex items-center justify-center rounded-full text-sm text-muted",
              isDashboard
                ? "h-20 w-20 bg-foreground/[0.04]"
                : "bg-[var(--trilho)]",
            )}
            style={!isDashboard ? { width: 80, height: 80 } : undefined}
          >
            Sem foto
          </div>
        )}

        {canRemove ? (
          <button
            type="button"
            onClick={() => void removerFoto()}
            disabled={busy}
            className={cn(
              "text-sm font-medium text-muted transition-colors disabled:opacity-60",
              isDashboard ? "hover:text-[#1F5C3F]" : "hover:text-accent",
            )}
          >
            {removing ? "Removendo..." : "Remover"}
          </button>
        ) : null}
      </div>

      <input
        ref={inputRef}
        id="foto-perfil-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        className="sr-only"
        aria-describedby="foto-perfil-hint"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void handleUpload(file);
        }}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-controls="foto-perfil-input"
          className={cn(
            isDashboard
              ? "rounded-xl bg-[#1F5C3F] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2558d4] disabled:cursor-not-allowed disabled:opacity-60"
              : "btn-suave",
          )}
        >
          {uploading ? "Enviando..." : "Alterar foto"}
        </button>
        <p
          id="foto-perfil-hint"
          className={
            "text-sm text-muted"
          }
        >
          {PROFILE_PHOTO_HELPER_TEXT}
        </p>
      </div>
    </div>
  );
}
