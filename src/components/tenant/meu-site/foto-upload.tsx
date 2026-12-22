"use client";

import { enviarFotoMeuSite } from "@/actions/tenant/meu-site-editor";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ImagePlus, Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

/** Lado máximo enviado ao servidor (ele ainda reduz pra 1920px). */
const LADO_MAXIMO_ENVIO = 4000;

/** PNG/WebP sem fundo vai inteiro, sem recorte em retângulo (que pintaria o vazio de preto). */
async function semFundo(file: File) {
  try {
    const img = await createImageBitmap(file);
    const teste = new OffscreenCanvas(48, 48).getContext("2d")!;
    teste.drawImage(img, 0, 0, 48, 48);
    const pixels = teste.getImageData(0, 0, 48, 48).data;
    let vazios = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 20) vazios++;
    if (vazios < 48 * 48 * 0.03) return null;
    const fator = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * fator);
    canvas.height = Math.round(img.height * fator);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", 0.9));
    return blob ? { blob, largura: img.width } : null;
  } catch {
    return null;
  }
}

/**
 * Envio de foto do Meu Site: arrasta-e-solta ou toque (no celular abre câmera
 * ou galeria), recorte na proporção da seção e envio. O servidor redimensiona.
 */
export function FotoUpload({
  tenantSlug,
  proporcao,
  tipo = "foto",
  rotulo,
  onEnviada,
  compacto = false,
}: {
  tenantSlug: string;
  /** Largura ÷ altura do recorte (16/9 na capa, 1 na logo). */
  proporcao: number;
  tipo?: "foto" | "logo";
  rotulo: string;
  onEnviada: (url: string) => void;
  compacto?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  function escolher(file: File | undefined | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Escolha uma imagem (JPG, PNG ou WebP).");
      return;
    }
    if (tipo === "foto" && file.type !== "image/jpeg") {
      void semFundo(file).then((r) => (r ? enviar(r.blob, r.largura) : setArquivo(file)));
      return;
    }
    setArquivo(file);
  }

  async function enviar(blob: Blob, larguraOriginal: number) {
    setArquivo(null);
    setEnviando(true);
    const dados = new FormData();
    dados.set("foto", new File([blob], "foto.jpg", { type: "image/jpeg" }));
    dados.set("tipo", tipo);
    dados.set("larguraOriginal", String(larguraOriginal));
    const r = await enviarFotoMeuSite(tenantSlug, dados);
    setEnviando(false);
    if (!r.success) {
      toast.error(r.message);
      return;
    }
    if (r.pequena) toast.warning("Foto pequena, pode ficar borrada.");
    onEnviada(r.url);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          escolher(e.dataTransfer.files?.[0]);
        }}
        disabled={enviando}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed text-center transition-colors duration-150",
          compacto ? "px-3 py-4" : "px-4 py-7",
          arrastando
            ? "border-[var(--accent)] bg-[var(--accent-soft)]"
            : "border-[color-mix(in_srgb,var(--foreground)_22%,transparent)] hover:bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)]",
        )}
      >
        {enviando ? (
          <Loader2 className="size-5 animate-spin text-aco" aria-hidden />
        ) : (
          <ImagePlus className="size-5 text-aco" aria-hidden />
        )}
        <span className="text-sm font-medium text-foreground">
          {enviando ? "Enviando…" : rotulo}
        </span>
        {!compacto && !enviando ? (
          <span className="text-xs text-aco">Arraste aqui ou toque pra escolher</span>
        ) : null}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          escolher(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {arquivo ? (
        <RecorteFoto
          arquivo={arquivo}
          proporcao={proporcao}
          onCancelar={() => setArquivo(null)}
          onConfirmar={enviar}
        />
      ) : null}
    </>
  );
}

type Imagem = { url: string; largura: number; altura: number; el: HTMLImageElement };

/**
 * Recorte na proporção da seção: a moldura fica fixa, a foto arrasta e dá zoom.
 */
function RecorteFoto({
  arquivo,
  proporcao,
  onCancelar,
  onConfirmar,
}: {
  arquivo: File;
  proporcao: number;
  onCancelar: () => void;
  /** Recorte pronto + largura da foto original (aviso de foto pequena). */
  onConfirmar: (blob: Blob, larguraOriginal: number) => void;
}) {
  const molduraRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<Imagem | null>(null);
  const [moldura, setMoldura] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  // null = centralizada (até o dono arrastar).
  const [posBruta, setPos] = useState<{ x: number; y: number } | null>(null);
  const arraste = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  // Ref: o pai recria onCancelar a cada render; o efeito só depende do arquivo.
  const cancelarRef = useRef(onCancelar);
  useEffect(() => {
    cancelarRef.current = onCancelar;
  });

  useEffect(() => {
    let ativo = true;
    const url = URL.createObjectURL(arquivo);
    const el = new Image();
    el.onload = () => {
      if (ativo) setImg({ url, largura: el.naturalWidth, altura: el.naturalHeight, el });
    };
    el.onerror = () => {
      if (!ativo) return;
      toast.error("Não deu pra abrir essa foto.");
      cancelarRef.current();
    };
    el.src = url;
    return () => {
      // Carga antiga (efeito refeito): ignora o retorno dela.
      ativo = false;
      URL.revokeObjectURL(url);
    };
  }, [arquivo]);

  useEffect(() => {
    function medir() {
      const largura = Math.min(window.innerWidth - 48, 560);
      setMoldura({ w: largura, h: Math.round(largura / proporcao) });
    }
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [proporcao]);

  const escalaBase = img ? Math.max(moldura.w / img.largura, moldura.h / img.altura) : 1;
  const escala = escalaBase * zoom;
  const larguraExibida = img ? img.largura * escala : 0;
  const alturaExibida = img ? img.altura * escala : 0;

  function limitar(x: number, y: number) {
    return {
      x: Math.min(0, Math.max(moldura.w - larguraExibida, x)),
      y: Math.min(0, Math.max(moldura.h - alturaExibida, y)),
    };
  }

  // Sempre cobrindo a moldura, inclusive depois de mudar o zoom.
  const pos = posBruta
    ? limitar(posBruta.x, posBruta.y)
    : limitar((moldura.w - larguraExibida) / 2, (moldura.h - alturaExibida) / 2);

  function inicio(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    arraste.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  }
  function mover(e: PointerEvent<HTMLDivElement>) {
    const a = arraste.current;
    if (!a) return;
    setPos(limitar(a.px + e.clientX - a.x, a.py + e.clientY - a.y));
  }

  function confirmar() {
    if (!img) return;
    const sx = -pos.x / escala;
    const sy = -pos.y / escala;
    const sw = moldura.w / escala;
    const sh = moldura.h / escala;
    const fator = Math.min(1, LADO_MAXIMO_ENVIO / Math.max(sw, sh));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw * fator);
    canvas.height = Math.round(sh * fator);
    canvas.getContext("2d")?.drawImage(img.el, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => (blob ? onConfirmar(blob, img.largura) : onCancelar()),
      "image/jpeg",
      0.9,
    );
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recortar foto"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-[600px] rounded-xl bg-surface p-5">
        <p className="text-[15px] font-semibold text-foreground">Ajuste o recorte</p>
        <p className="mt-0.5 text-sm text-aco">Arraste a foto e use o zoom.</p>
        <div
          ref={molduraRef}
          className="relative mx-auto mt-4 cursor-grab touch-none overflow-hidden rounded-lg bg-black active:cursor-grabbing"
          style={{ width: moldura.w, height: moldura.h }}
          onPointerDown={inicio}
          onPointerMove={mover}
          onPointerUp={() => (arraste.current = null)}
          onPointerCancel={() => (arraste.current = null)}
        >
          {img ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={img.url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute left-0 top-0 max-w-none select-none"
              style={{
                width: larguraExibida,
                height: alturaExibida,
                transform: `translate(${pos.x}px, ${pos.y}px)`,
              }}
            />
          ) : (
            <Loader2 className="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 animate-spin text-white" />
          )}
        </div>
        <label className="mt-4 flex items-center gap-3 text-sm text-aco">
          Zoom
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
          />
        </label>
        {img && img.largura < 800 ? (
          <p className="mt-3 text-sm text-aco">Foto pequena, pode ficar borrada.</p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onCancelar}>
            Cancelar
          </Button>
          <Button type="button" onClick={confirmar} disabled={!img}>
            Usar foto
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
