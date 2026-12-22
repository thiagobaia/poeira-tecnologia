"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Props = {
  slug: string;
  className?: string;
};

const CLASSE_PADRAO =
  "mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--ember)] px-6 text-[16px] font-semibold text-white";

/** Chuva de confete em duas rajadas laterais — só roda no browser. */
async function dispararConfete() {
  const { default: confetti } = await import("canvas-confetti");
  const fim = Date.now() + 1400;
  const cores = ["#f97316", "#1F5C3F", "#10b981", "#fbbf24"];

  confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors: cores });

  (function rajada() {
    confetti({
      particleCount: 3,
      angle: 60,
      spread: 55,
      origin: { x: 0 },
      colors: cores,
    });
    confetti({
      particleCount: 3,
      angle: 120,
      spread: 55,
      origin: { x: 1 },
      colors: cores,
    });
    if (Date.now() < fim) requestAnimationFrame(rajada);
  })();
}

export function ObterFerramentaGratisButton({ slug, className }: Props) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [liberado, setLiberado] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  async function obter() {
    setEnviando(true);
    try {
      const res = await fetch(`/api/ferramentas/${slug}/obter-gratis`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        error?: string;
        redirect?: string;
      };
      if (res.status === 401) {
        router.push(`/login?modo=criar&redirect=${encodeURIComponent(`/checkout/ferramenta/${slug}`)}`);
        return;
      }
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível liberar a ferramenta.");
        return;
      }

      setLiberado(true);
      void dispararConfete();
      toast.success("Parabéns! Ferramenta liberada! 🎉");

      const destino = data.redirect ?? "/conta/ferramentas/minhas";
      timeoutRef.current = setTimeout(() => {
        router.push(destino);
        router.refresh();
      }, 2000);
    } catch {
      toast.error("Erro de conexão.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void obter()}
      disabled={enviando || liberado}
      className={`${className ?? CLASSE_PADRAO} disabled:opacity-60`}
    >
      {enviando ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Liberando…
        </>
      ) : liberado ? (
        "Liberada! 🎉"
      ) : (
        "Obter grátis"
      )}
    </button>
  );
}
