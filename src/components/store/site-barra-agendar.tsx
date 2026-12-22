"use client";

import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { isNichoPetshop } from "@/lib/nicho";
import { isHotelCreche, vocabDe } from "@/lib/nicho-vocabulario";
import { mensagemWhatsappPublica } from "@/lib/estetica-onepage";
import { corTextoLegivel, normalizeHexColor } from "@/lib/store-accent";
import { useEffect, useRef, useState } from "react";

function IconWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-6">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/** "Aberto · fecha às 19h" → "Aberto agora · fecha 19h". */
function statusCurto(status: string | null | undefined): string | null {
  if (!status) return null;
  return status.replace(/^Aberto ·/, "Aberto agora ·").replace(/ às /g, " ");
}

/**
 * Barra de agendar fixa no celular, da base do site (todos os temas): o
 * tema muda a aparência, a conversão é a mesma. Aparece depois do hero e
 * some quando o rodapé entra na tela.
 */
export function SiteBarraAgendar({ statusFuncionamento }: { statusFuncionamento?: string | null }) {
  const {
    openAgendamento,
    openWhatsApp,
    setWhatsappMensagem,
    telefone,
    nicho,
    subSegmento,
    nomeNegocio,
    agendaAberta,
    podeAgendar,
    servicos,
  } = useStoreInteractivity();
  const [visivel, setVisivel] = useState(false);
  const [cores, setCores] = useState<{ fundo: string; texto: string } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Cor de destaque do tema (variável no root do site) e texto legível.
    const raiz = ref.current?.closest("[data-tema-store]") ?? document.documentElement;
    const css = getComputedStyle(raiz);
    const hex = normalizeHexColor(css.getPropertyValue("--store-accent").trim()) ??
      normalizeHexColor(css.getPropertyValue("--accent").trim());
    if (hex) setCores({ fundo: hex, texto: corTextoLegivel(hex) });
  }, []);

  useEffect(() => {
    function atualizar() {
      const passouHero = window.scrollY > window.innerHeight * 0.6;
      // O último <footer> é o rodapé do site (temas usam <footer> dentro de cards).
      const rodapes = document.querySelectorAll("[data-store-interactive] footer");
      const rodape = rodapes[rodapes.length - 1];
      const rodapeNaTela = rodape ? rodape.getBoundingClientRect().top < window.innerHeight : false;
      setVisivel(passouHero && !rodapeNaTela);
    }
    atualizar();
    window.addEventListener("scroll", atualizar, { passive: true });
    window.addEventListener("resize", atualizar);
    return () => {
      window.removeEventListener("scroll", atualizar);
      window.removeEventListener("resize", atualizar);
    };
  }, []);

  if (!podeAgendar && !telefone) return null;

  const v = vocabDe(nicho, subSegmento);
  const principal = servicos[0]?.nome ?? "";
  const rotulo = !agendaAberta
    ? "Agendar pelo WhatsApp"
    : isHotelCreche(subSegmento)
      ? "Reservar"
      : isNichoPetshop(nicho)
        ? /banho/i.test(principal) || servicos.some((s) => /banho/i.test(s.nome))
          ? "Agendar banho"
          : v.servico && v.servico !== "Serviço"
            ? `Agendar ${v.servico.toLowerCase()}`
            : "Agendar horário"
        : "Agendar horário";
  const status = statusCurto(statusFuncionamento);
  const aberto = status?.startsWith("Aberto");

  return (
    <>
      {/* Espaço no fim da página pra barra nunca cobrir conteúdo. */}
      <div aria-hidden className="h-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:hidden" />
      <div
        ref={ref}
        data-site-barra-agendar
        aria-hidden={!visivel}
        inert={!visivel || undefined}
        className={`fixed inset-x-0 bottom-0 z-[58] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 transition-transform duration-200 md:hidden ${visivel ? "translate-y-0" : "translate-y-full"}`}
        style={{ background: "color-mix(in srgb, var(--store-bg, var(--bg, #fff)) 92%, transparent)" }}
      >
        {status ? (
          <p className="mb-1.5 flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--store-text,var(--text,#111))]">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ background: aberto ? "#16a34a" : "#9ca3af" }}
            />
            {status}
          </p>
        ) : null}
        <div className="flex gap-2">
          {podeAgendar ? (
            <button
              type="button"
              onClick={() => openAgendamento()}
              className="h-12 flex-1 rounded-xl text-base font-bold shadow-lg"
              style={{
                background: cores?.fundo ?? "var(--store-accent, var(--accent))",
                color: cores?.texto ?? "var(--store-accent-text, #fff)",
              }}
            >
              {rotulo}
            </button>
          ) : null}
          {telefone ? (
            <button
              type="button"
              aria-label="Falar no WhatsApp"
              onClick={() => {
                setWhatsappMensagem(mensagemWhatsappPublica(nomeNegocio, nicho, subSegmento));
                openWhatsApp();
              }}
              className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-[#073B1C] shadow-lg"
            >
              <IconWhatsApp />
            </button>
          ) : null}
        </div>
      </div>
    </>
  );
}
