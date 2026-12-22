"use client";

import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { isNichoPetshop } from "@/lib/nicho";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { ArrowUp, CalendarPlus } from "lucide-react";
import { useEffect, useState } from "react";

type CtaMode = "hidden" | "agendar" | "topo";

export function CtaFlutuante() {
  const { openAgendamento, telefone, nicho, subSegmento, agendaAberta, podeAgendar } =
    useStoreInteractivity();
  const v = vocabDe(nicho, subSegmento);
  const rotulo = !agendaAberta
    ? "Agendar pelo WhatsApp"
    : isNichoPetshop(nicho)
      ? v.ctaAgendarCurto
      : "Agendar";
  const [mode, setMode] = useState<CtaMode>("hidden");

  useEffect(() => {
    const sections = ["servicos", "produtos", "profissionais", "contato", "faq"];

    function update() {
      const scrollY = window.scrollY;
      const docH = document.documentElement.scrollHeight;
      const winH = window.innerHeight;
      const nearBottom = scrollY + winH > docH - 220;

      if (nearBottom) {
        setMode("topo");
        return;
      }

      if (scrollY < 120) {
        setMode("hidden");
        return;
      }

      let visibleInteractive = false;
      for (const id of sections) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top < winH * 0.75 && rect.bottom > 80) {
          visibleInteractive = true;
          break;
        }
      }

      setMode(visibleInteractive || scrollY > 120 ? "agendar" : "hidden");
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (mode === "hidden" || (mode === "agendar" && !podeAgendar)) return null;

  const bottomOffset = telefone ? "bottom-[5.5rem]" : "bottom-6";

  if (mode === "topo") {
    return (
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`fixed right-5 z-[55] flex h-12 w-12 items-center justify-center rounded-full border border-[var(--store-border,var(--border))] bg-[var(--store-card,var(--surface))] text-[var(--store-text,var(--foreground))] shadow-lg ${bottomOffset}`}
        aria-label="Voltar ao topo"
      >
        <ArrowUp className="h-5 w-5" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => openAgendamento()}
      className={`fixed right-5 z-[55] inline-flex items-center gap-2 rounded-full bg-[var(--store-accent,var(--accent))] px-4 py-3 text-[0.95rem] font-semibold text-[var(--store-accent-text,#fff)] shadow-lg ${bottomOffset}`}
      aria-label={rotulo === "Agendar" ? "Agendar horário" : rotulo}
    >
      <CalendarPlus className="h-4 w-4" />
      {rotulo}
    </button>
  );
}
