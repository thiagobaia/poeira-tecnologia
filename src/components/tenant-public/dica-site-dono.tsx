"use client";

import { marcarDicaSitePublicoVista } from "@/actions/tenant/primeira-vez";
import { ArrowLeft, ArrowRight, Check, Copy, X } from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";

type DicaSiteDonoProps = {
  tenantSlug: string;
  unidadeId: string;
  /** "clientes", "tutores"… */
  clientes: string;
  /** "da barbearia", "do petshop"… */
  negocioPrep: string;
  loginPath: string;
  /** O dono já está logado neste endereço (pode gravar o "já vi"). */
  logado: boolean;
};

type Caixa = { top: number; left: number; width: number; height: number };

const semAssinatura = () => () => {};
const RESPIRO = 8;
const TOTAL = 3;

function chaveSessao(unidadeId: string) {
  return `plataforma:dica-site-dono:${unidadeId}`;
}

/** Link "Entrar" visível na página — cada tema desenha o seu. */
function acharBotaoEntrar(): HTMLElement | null {
  const links = Array.from(document.querySelectorAll<HTMLElement>("a, button"));
  for (const el of links) {
    if (el.closest("[data-dica-dono]")) continue;
    if (el.textContent?.trim().toLowerCase() !== "entrar") continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) {
      return el;
    }
  }
  return null;
}

/**
 * Primeira visita do dono ao próprio site: passo a passo com o fundo
 * escurecido — o link pra compartilhar, onde fica o Entrar e o recado de
 * configurar antes de divulgar. Some de vez no primeiro login do dono na
 * unidade; "Pular" esconde nesta visita.
 */
export function DicaSiteDono({
  tenantSlug,
  unidadeId,
  clientes,
  negocioPrep,
  loginPath,
  logado,
}: DicaSiteDonoProps) {
  const [aberta, setAberta] = useState(true);
  const [passo, setPasso] = useState(0);
  const [copiado, setCopiado] = useState(false);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  // Endereço público como o visitante vê (subdomínio, domínio próprio ou
  // /app/slug), sem a query de boas-vindas.
  const url = useSyncExternalStore(
    semAssinatura,
    () => `${window.location.origin}${window.location.pathname}`,
    () => "",
  );
  const jaPulou = useSyncExternalStore(
    semAssinatura,
    () => {
      try {
        return sessionStorage.getItem(chaveSessao(unidadeId)) === "1";
      } catch {
        return false;
      }
    },
    () => true,
  );

  const medir = useCallback(() => {
    if (passo !== 1) {
      setCaixa(null);
      return;
    }
    const el = acharBotaoEntrar();
    if (!el) {
      setCaixa(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setCaixa({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [passo]);

  useEffect(() => {
    if (!aberta || jaPulou) return;
    if (passo === 1) window.scrollTo({ top: 0, behavior: "smooth" });
    const t = window.setTimeout(medir, passo === 1 ? 350 : 0);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, { passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir);
    };
  }, [aberta, jaPulou, passo, medir]);

  // Trava a rolagem enquanto o guia está na frente.
  useEffect(() => {
    if (!aberta || jaPulou) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [aberta, jaPulou]);

  const fechar = useCallback(() => {
    setAberta(false);
    try {
      sessionStorage.setItem(chaveSessao(unidadeId), "1");
    } catch {
      // sem storage: some só nesta renderização
    }
    if (logado) {
      void marcarDicaSitePublicoVista(tenantSlug, unidadeId).catch(() => undefined);
    }
  }, [logado, tenantSlug, unidadeId]);

  useEffect(() => {
    if (!aberta || jaPulou) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") fechar();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [aberta, jaPulou, fechar]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sem permissão de clipboard: o link continua visível pra copiar à mão.
    }
  }

  if (!aberta || jaPulou || !url) return null;

  // Card logo abaixo do Entrar (alinhado à direita) quando há holofote.
  const cardPerto =
    passo === 1 && caixa
      ? {
          top: caixa.top + caixa.height + RESPIRO + 14,
          right: Math.max(12, window.innerWidth - (caixa.left + caixa.width) - 4),
        }
      : null;

  const progresso = (
    <div className="dica-dono-progresso" aria-hidden>
      {Array.from({ length: TOTAL }, (_, i) => (
        <span key={i} data-ativo={i <= passo || undefined} />
      ))}
    </div>
  );

  return createPortal(
    <div className="dica-dono" data-dica-dono role="presentation">
      {caixa && passo === 1 ? (
        <div
          className="dica-dono-spot"
          style={{
            top: caixa.top - RESPIRO,
            left: caixa.left - RESPIRO * 1.5,
            width: caixa.width + RESPIRO * 3,
            height: caixa.height + RESPIRO * 2,
          }}
          aria-hidden
        />
      ) : (
        <div className="dica-dono-veu" aria-hidden />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dica-dono-titulo"
        className={cardPerto ? "dica-dono-card" : "dica-dono-card dica-dono-card--centro"}
        style={cardPerto ?? undefined}
        key={passo}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="dica-dono-eyebrow">Só você está vendo isto</p>
          <button
            type="button"
            onClick={fechar}
            className="dica-dono-pular"
            aria-label="Pular o guia"
          >
            Pular
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
        {progresso}

        {passo === 0 ? (
          <>
            <h2 id="dica-dono-titulo" className="dica-dono-titulo">
              Esse é o site {negocioPrep}
            </h2>
            <p className="dica-dono-texto">
              É por esse endereço que seus {clientes} vão agendar. Guarde o
              link — logo, logo você vai compartilhar.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <code className="dica-dono-link">{url}</code>
              <button type="button" onClick={copiar} className="dica-dono-copiar">
                {copiado ? (
                  <Check className="h-4 w-4" aria-hidden />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden />
                )}
                {copiado ? "Copiado" : "Copiar"}
              </button>
            </div>
          </>
        ) : passo === 1 ? (
          <>
            <h2 id="dica-dono-titulo" className="dica-dono-titulo">
              Aqui você entra no painel
            </h2>
            <p className="dica-dono-texto">
              Toque em <strong>Entrar</strong> e use o mesmo e-mail e senha da
              sua conta Poeira Tecnologia.
            </p>
          </>
        ) : (
          <>
            <h2 id="dica-dono-titulo" className="dica-dono-titulo">
              Primeiro configure, depois divulgue
            </h2>
            <p className="dica-dono-texto">
              Essa vai ser a página pública {negocioPrep}. Você pode
              compartilhar com seus {clientes} e amigos — mas antes entre no
              painel pra cadastrar o que você oferece, seus horários e sua
              equipe.
            </p>
          </>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          {passo > 0 ? (
            <button
              type="button"
              onClick={() => setPasso((p) => p - 1)}
              className="dica-dono-voltar"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Voltar
            </button>
          ) : (
            <span />
          )}
          {passo < TOTAL - 1 ? (
            <button
              type="button"
              onClick={() => setPasso((p) => p + 1)}
              className="dica-dono-primario"
              autoFocus
            >
              Próximo
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <Link href={loginPath} className="dica-dono-primario" autoFocus>
              Entrar e configurar
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
