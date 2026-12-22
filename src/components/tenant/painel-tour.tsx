"use client";

import { marcarTourPainelVisto } from "@/actions/tenant/primeira-vez";
import type { PainelTourFinal, PainelTourPasso } from "@/lib/painel-tour";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type GuiaTourProps = {
  passos: PainelTourPasso[];
  /** Tela de encerramento; sem ela o tour fecha no último "Concluir". */
  final?: PainelTourFinal;
  /** Concluiu ou pulou: grava que já viu (não volta mais). */
  aoEncerrar: () => void;
};

type Caixa = { top: number; left: number; width: number; height: number };

const RESPIRO = 8;
const LARGURA_CARD = 360;
const MOBILE_MAX = 640;

function reduzMovimento() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Elemento está de fato na tela? (a sidebar fechada no celular fica fora dela) */
function visivel(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  if (r.right <= 0 || r.left >= window.innerWidth) return false;
  return getComputedStyle(el).visibility !== "hidden";
}

function acharAlvo(passo: PainelTourPasso): {
  el: HTMLElement | null;
  mobile: boolean;
} {
  const principal = document.querySelector(`[data-tour="${passo.alvo}"]`);
  if (visivel(principal)) return { el: principal, mobile: false };
  if (passo.alvoMobile) {
    const alt = document.querySelector(`[data-tour="${passo.alvoMobile}"]`);
    if (visivel(alt)) return { el: alt, mobile: true };
  }
  return { el: null, mobile: false };
}

function posicionarCard(caixa: Caixa | null, alturaCard: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const largura = Math.min(LARGURA_CARD, vw - 32);

  if (!caixa || vw < MOBILE_MAX) return null; // centralizado / folha inferior

  // Alvo estreito à esquerda (sidebar): card à direita dele.
  const direita = caixa.left + caixa.width + RESPIRO + 16;
  if (caixa.width < 120 && direita + largura < vw - 16) {
    const top = Math.min(
      Math.max(16, caixa.top + caixa.height / 2 - alturaCard / 2),
      vh - alturaCard - 16,
    );
    return { top, left: direita, width: largura };
  }

  const left = Math.min(
    Math.max(16, caixa.left + caixa.width / 2 - largura / 2),
    vw - largura - 16,
  );
  const abaixo = caixa.top + caixa.height + RESPIRO + 12;
  if (abaixo + alturaCard < vh - 16) return { top: abaixo, left, width: largura };
  const acima = caixa.top - RESPIRO - 12 - alturaCard;
  if (acima > 16) return { top: acima, left, width: largura };
  return { top: vh - alturaCard - 16, left, width: largura };
}

type PainelTourProps = {
  tenantSlug: string;
  unidadeId: string;
  passos: PainelTourPasso[];
};

/** Tour do painel da unidade. */
export function PainelTour({ tenantSlug, unidadeId, passos }: PainelTourProps) {
  const aoEncerrar = useCallback(() => {
    void marcarTourPainelVisto(tenantSlug, unidadeId).catch(() => undefined);
  }, [tenantSlug, unidadeId]);
  return <GuiaTour passos={passos} aoEncerrar={aoEncerrar} />;
}

/**
 * Passo a passo com holofote: escurece a tela, destaca um `data-tour` por vez
 * e mostra um card explicando. Usado no painel da unidade e nos painéis da
 * conta Poeira Tecnologia.
 */
export function GuiaTour({ passos, final, aoEncerrar }: GuiaTourProps) {
  const [montado, setMontado] = useState(false);
  const [aberto, setAberto] = useState(true);
  const [indice, setIndice] = useState(0);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const [noMenuMobile, setNoMenuMobile] = useState(false);
  const [alturaCard, setAlturaCard] = useState(220);
  const alvoRef = useRef<HTMLElement | null>(null);
  const alvoEhMenuRef = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  const noFinal = indice >= passos.length;
  const passo = noFinal ? null : passos[indice];

  // Espera o painel assentar antes de escurecer a tela.
  useEffect(() => {
    // Já tem janela ou gaveta aberta: espera fechar, nunca cobre o que a pessoa está fazendo.
    const t = window.setInterval(() => {
      // O menu do celular também é um dialog, só que escondido: conta apenas o que está na tela.
      if ([...document.querySelectorAll('[role="dialog"], dialog[open]')].some(visivel)) return;
      window.clearInterval(t);
      setMontado(true);
    }, 500);
    return () => window.clearInterval(t);
  }, []);

  const medir = useCallback(() => {
    const el = alvoRef.current;
    setNoMenuMobile(alvoEhMenuRef.current);
    if (!el) {
      setCaixa(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setCaixa({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, []);

  // Troca de passo: acha o alvo, rola até ele e mede.
  useEffect(() => {
    if (!montado || !aberto) return;
    if (!passo) {
      alvoRef.current = null;
      return;
    }
    const { el, mobile } = acharAlvo(passo);
    alvoRef.current = el;
    alvoEhMenuRef.current = mobile;
    if (el) {
      el.scrollIntoView({
        block: window.innerWidth < MOBILE_MAX ? "start" : "center",
        inline: "nearest",
        behavior: reduzMovimento() ? "auto" : "smooth",
      });
    }
    medir();
    const t = window.setTimeout(medir, 450);
    return () => window.clearTimeout(t);
  }, [montado, aberto, passo, medir]);

  useEffect(() => {
    if (!montado || !aberto) return;
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [montado, aberto, medir]);

  useLayoutEffect(() => {
    if (cardRef.current) setAlturaCard(cardRef.current.offsetHeight);
  }, [indice, montado, noMenuMobile]);

  useEffect(() => {
    if (montado && aberto) botaoRef.current?.focus({ preventScroll: true });
  }, [indice, montado, aberto]);

  const encerrar = useCallback(() => {
    setAberto(false);
    aoEncerrar();
  }, [aoEncerrar]);

  const avancar = useCallback(() => {
    if (!final && indice >= passos.length - 1) encerrar();
    else setIndice((i) => i + 1);
  }, [final, indice, passos.length, encerrar]);
  const voltar = useCallback(() => setIndice((i) => Math.max(0, i - 1)), []);

  // Tela final: um confete discreto (sem ele se a pessoa pediu menos movimento).
  useEffect(() => {
    if (!noFinal || !aberto || reduzMovimento()) return;
    let cancelado = false;
    void import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelado) return;
      void confetti({
        particleCount: 70,
        spread: 70,
        startVelocity: 32,
        origin: { y: 0.6 },
        colors: ["#e86a3c", "#f5a37f", "#ffffff"],
        zIndex: 260,
        disableForReducedMotion: true,
      });
    });
    return () => {
      cancelado = true;
    };
  }, [noFinal, aberto]);

  useEffect(() => {
    if (!montado || !aberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") encerrar();
      else if (e.key === "ArrowRight" && !noFinal) avancar();
      else if (e.key === "ArrowLeft") voltar();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [montado, aberto, noFinal, encerrar, avancar, voltar]);

  if (!montado || !aberto) return null;
  if (noFinal && !final) return null;

  // Na tela final não há alvo: ignora o que sobrou do último passo.
  const caixaAtual = noFinal ? null : caixa;
  const pos = posicionarCard(caixaAtual, alturaCard);
  const mobile = window.innerWidth < MOBILE_MAX;
  const tituloId = "painel-tour-titulo";

  const spotlight = caixaAtual ? (
    <div
      className="painel-tour-spot"
      style={{
        top: caixaAtual.top - RESPIRO,
        left: caixaAtual.left - RESPIRO,
        width: caixaAtual.width + RESPIRO * 2,
        height: caixaAtual.height + RESPIRO * 2,
      }}
      aria-hidden
    />
  ) : (
    <div className="painel-tour-veu" aria-hidden />
  );

  const cardPosicao = noFinal
    ? "painel-tour-card--centro"
    : pos
      ? ""
      : mobile
        ? "painel-tour-card--folha"
        : "painel-tour-card--centro";

  return createPortal(
    <div className="painel-tour" role="presentation">
      {/* Bloqueia cliques no painel enquanto o tour está aberto. */}
      <div className="painel-tour-bloqueio" aria-hidden />
      {noFinal ? <div className="painel-tour-veu" aria-hidden /> : spotlight}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        className={`painel-tour-card ${cardPosicao}`}
        style={pos ? { top: pos.top, left: pos.left, width: pos.width } : undefined}
      >
        {noFinal ? (
          <div className="text-center">
            <p className="painel-tour-eyebrow">Tudo pronto</p>
            <h2 id={tituloId} className="mt-2 text-xl font-bold leading-snug">
              {final!.titulo}
            </h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed opacity-80">
              {final!.texto}
            </p>
            <button
              ref={botaoRef}
              type="button"
              onClick={encerrar}
              className="painel-tour-primario mt-6 w-full"
            >
              {final!.cta}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="painel-tour-eyebrow">
                {indice + 1} de {passos.length}
              </p>
              <button
                type="button"
                onClick={encerrar}
                className="painel-tour-pular"
                aria-label="Pular o tour"
              >
                Pular
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
            <div className="mt-2 flex gap-1" aria-hidden>
              {passos.map((_, i) => (
                <span
                  key={i}
                  className="painel-tour-progresso"
                  data-ativo={i <= indice || undefined}
                />
              ))}
            </div>
            <h2 id={tituloId} className="mt-4 text-lg font-bold leading-snug">
              {passo!.titulo}
            </h2>
            <p className="mt-2 text-[0.9375rem] leading-relaxed opacity-80">
              {passo!.texto}
            </p>
            {noMenuMobile && passo!.dicaMobile ? (
              <p className="painel-tour-dica">{passo!.dicaMobile}</p>
            ) : null}
            <div className="mt-5 flex items-center justify-between gap-3">
              {indice > 0 ? (
                <button type="button" onClick={voltar} className="painel-tour-secundario">
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  Voltar
                </button>
              ) : (
                <span />
              )}
              <button
                ref={botaoRef}
                type="button"
                onClick={avancar}
                className="painel-tour-primario"
              >
                {indice === passos.length - 1 ? "Concluir" : "Próximo"}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.querySelector(".tenant-layout-root") ?? document.body,
  );
}
