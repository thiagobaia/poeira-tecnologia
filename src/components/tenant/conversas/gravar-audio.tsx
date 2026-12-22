"use client";

import { Send, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const MAX_SEGUNDOS = 180;
const FORMATOS = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/mp4"];
const relogio = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Grava pelo microfone, deixa ouvir e só manda quando a pessoa confirma. */
export function GravarAudio({ aoEnviar, aoCancelar, enviando }: { aoEnviar: (f: File) => Promise<void>; aoCancelar: () => void; enviando: boolean }) {
  const [segundos, setSegundos] = useState(0);
  const [pronto, setPronto] = useState<{ arquivo: File; url: string } | null>(null);
  const [ouvindo, setOuvindo] = useState(false);
  const gravador = useRef<MediaRecorder | null>(null);
  const cancelar = useRef(aoCancelar);
  useEffect(() => {
    cancelar.current = aoCancelar;
  }, [aoCancelar]);

  useEffect(() => {
    let vivo = true;
    let som: MediaStream | null = null;
    let url = "";
    let relogioId: ReturnType<typeof setInterval> | undefined;
    // Espera um instante: em desenvolvimento o React monta duas vezes.
    const inicio = setTimeout(async () => {
      try {
        if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") throw new Error("sem suporte");
        som = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) {
        if (!vivo) return;
        toast.error((e as Error).name === "NotAllowedError" ? "O navegador bloqueou o microfone. Libere no cadeado ao lado do endereço." : "Não achei microfone neste aparelho.");
        cancelar.current();
        return;
      }
      if (!vivo) return som.getTracks().forEach((t) => t.stop());
      const mimeType = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
      const g = new MediaRecorder(som, { mimeType, audioBitsPerSecond: 32_000 });
      const partes: Blob[] = [];
      g.ondataavailable = (e) => e.data.size && partes.push(e.data);
      g.onstop = () => {
        som?.getTracks().forEach((t) => t.stop());
        clearInterval(relogioId);
        if (!vivo) return;
        const tipo = g.mimeType || mimeType || "audio/webm";
        const arquivo = new File(partes, "audio", { type: tipo });
        url = URL.createObjectURL(arquivo);
        setPronto({ arquivo, url });
      };
      g.start();
      gravador.current = g;
      setOuvindo(true);
      const t0 = Date.now();
      relogioId = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000);
        setSegundos(s);
        if (s >= MAX_SEGUNDOS && g.state === "recording") g.stop();
      }, 250);
    }, 0);
    return () => {
      vivo = false;
      clearTimeout(inicio);
      clearInterval(relogioId);
      if (gravador.current?.state === "recording") gravador.current.stop();
      som?.getTracks().forEach((t) => t.stop());
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  return (
    <div className="flex min-h-11 items-center gap-2" role="group" aria-label="Gravação de áudio">
      <button type="button" onClick={aoCancelar} aria-label="Descartar áudio" className="grid size-11 shrink-0 place-items-center rounded-full text-aco hover:bg-[var(--trilho)] hover:text-foreground">
        <Trash2 className="size-[18px]" aria-hidden />
      </button>
      {pronto ? (
        <audio controls src={pronto.url} className="h-11 min-w-0 flex-1" />
      ) : (
        <p className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full bg-[var(--trilho)] px-5 text-[15px]" role="status">
          <span className="size-2.5 rounded-full bg-red-600 motion-safe:animate-pulse" aria-hidden />
          {ouvindo ? "Gravando" : "Abrindo o microfone"}
          <span className="ml-auto tabular-nums" aria-hidden>{relogio(segundos)}</span>
        </p>
      )}
      {pronto ? (
        <button type="button" disabled={enviando} onClick={() => void aoEnviar(pronto.arquivo)} aria-label="Enviar áudio" className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background disabled:opacity-40">
          <Send className="size-4" aria-hidden />
        </button>
      ) : (
        <button type="button" disabled={!ouvindo} onClick={() => gravador.current?.stop()} aria-label="Parar gravação" className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background disabled:opacity-40">
          <Square className="size-3.5 fill-current" aria-hidden />
        </button>
      )}
    </div>
  );
}
