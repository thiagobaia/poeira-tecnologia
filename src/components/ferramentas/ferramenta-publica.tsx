"use client";

import { FerramentaAvaliacaoForm } from "@/components/ferramentas/ferramenta-avaliacao-form";
import { ObterFerramentaGratisButton } from "@/components/ferramentas/obter-ferramenta-gratis-button";
import type { FerramentaDownloadItem } from "@/lib/validations/ferramenta";
import { Download, Lock, Play } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Estado = {
  jaComprou: boolean;
  minhaAvaliacao: { id: string; nota: number; comentario: string | null } | null;
};

const EstadoContexto = createContext<Estado>({ jaComprou: false, minhaAvaliacao: null });

/**
 * A página da ferramenta é estática: o que depende da conta logada
 * (já comprou, avaliação própria) chega depois, por /api/ferramentas/[slug]/estado.
 */
export function FerramentaEstadoProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const { status } = useSession();
  const [estado, setEstado] = useState<Estado>({ jaComprou: false, minhaAvaliacao: null });

  useEffect(() => {
    if (status !== "authenticated") return;
    let ativo = true;
    fetch(`/api/ferramentas/${encodeURIComponent(slug)}/estado`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((dados: Estado | null) => {
        if (ativo && dados) setEstado(dados);
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, [slug, status]);

  return <EstadoContexto.Provider value={estado}>{children}</EstadoContexto.Provider>;
}

export function FerramentaAcaoPrincipal({
  slug,
  gratuita,
  emBreve,
  className = "pp-btn pp-btn--grande pp-btn--largo",
}: {
  slug: string;
  gratuita: boolean;
  emBreve: boolean;
  className?: string;
}) {
  const { jaComprou } = useContext(EstadoContexto);
  const { status } = useSession();
  if (jaComprou) {
    return (
      <Link href="/conta/ferramentas/minhas" className={className}>
        Acessar meus downloads
      </Link>
    );
  }
  if (emBreve) {
    return (
      <span className={className} aria-disabled="true" style={{ opacity: 0.6, cursor: "default" }}>
        Em breve
      </span>
    );
  }
  if (gratuita) {
    return <ObterFerramentaGratisButton slug={slug} className={className} />;
  }
  const checkout = `/checkout/ferramenta/${slug}`;
  // Sem conta: cai direto em "Criar conta" e volta pro pagamento.
  const href =
    status === "unauthenticated"
      ? `/login?modo=criar&redirect=${encodeURIComponent(checkout)}`
      : checkout;
  return (
    <Link href={href} className={className}>
      Comprar agora
    </Link>
  );
}

export function FerramentaDownloads({
  slug,
  downloads,
}: {
  slug: string;
  downloads: FerramentaDownloadItem[];
}) {
  const { jaComprou } = useContext(EstadoContexto);
  if (downloads.length === 0) return null;
  return (
    <ul className="pp-grade pp-grade--2">
      {downloads.map((d, indice) => {
        const liberado = d.gratuito || jaComprou;
        return (
          <li
            key={`${d.label}-${indice}`}
            className="pp-card"
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 18 }}
          >
            <span style={{ minWidth: 0, fontWeight: 600 }}>
              {d.label}
              <span className="pp-muted" style={{ display: "block", fontSize: "0.9375rem", fontWeight: 400 }}>
                {d.gratuito ? "Grátis" : "Incluso na compra"}
              </span>
            </span>
            {liberado ? (
              <a
                href={`/api/ferramentas/${slug}/downloads/${indice}`}
                className="pp-btn"
                style={{ minHeight: 44, flexShrink: 0 }}
              >
                <Download aria-hidden size={18} />
                Baixar
              </a>
            ) : (
              <Lock aria-label="Liberado após a compra" size={20} style={{ flexShrink: 0 }} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Formulário de avaliação: só pra quem comprou. */
export function FerramentaAvaliar({ slug }: { slug: string }) {
  const { jaComprou, minhaAvaliacao } = useContext(EstadoContexto);
  if (!jaComprou) return null;
  return <FerramentaAvaliacaoForm slug={slug} inicial={minhaAvaliacao} />;
}

/** Vídeo leve: só carrega o player quando a pessoa clica. */
export function VideoSobDemanda({
  embed,
  capa,
  titulo,
}: {
  embed: string;
  capa: string | null;
  titulo: string;
}) {
  const [tocando, setTocando] = useState(false);
  return (
    <div
      style={{
        position: "relative",
        aspectRatio: "16 / 9",
        overflow: "hidden",
        borderRadius: 18,
        background: "var(--ink)",
      }}
    >
      {tocando ? (
        <iframe
          src={`${embed}${embed.includes("?") ? "&" : "?"}autoplay=1`}
          title={titulo}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setTocando(true)}
          aria-label={`Assistir: ${titulo}`}
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            width: "100%",
            border: 0,
            padding: 0,
            cursor: "pointer",
            background: capa
              ? `center / cover no-repeat url("${capa}")`
              : "var(--ink)",
          }}
        >
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 76,
              height: 76,
              borderRadius: 999,
              background: "var(--hot)",
              color: "var(--on-hot)",
              boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
            }}
          >
            <Play aria-hidden size={32} fill="currentColor" />
          </span>
        </button>
      )}
    </div>
  );
}
