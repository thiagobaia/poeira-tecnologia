"use client";

import {
  BarbeariaPublicPage,
  type TenantPublicPageProps,
} from "@/components/tenant-public/barbearia-public-page";
import { useEffect, useState } from "react";

/** Mensagem do editor do Meu Site pra prévia (mesma origem). */
export type MensagemPrevia = {
  tipo: "plataforma-previa";
  patch?: Partial<TenantPublicPageProps>;
  /** Seção que o dono abriu no editor: a prévia rola até ela. */
  secao?: SecaoPrevia;
};

export type SecaoPrevia =
  | "topo"
  | "servicos"
  | "equipe"
  | "trabalho"
  | "avaliacoes"
  | "endereco"
  | "aparencia"
  | "dominio";

/** Âncoras de cada seção nos temas (cada tema usa um id). */
const ANCORAS: Record<SecaoPrevia, string[]> = {
  topo: [],
  aparencia: [],
  dominio: [],
  servicos: ["#servicos", "#t-servicos"],
  equipe: ["#profissionais", "#equipe", "#t-equipe"],
  trabalho: ["#galeria", "#trabalhos", "#t-trabalhos", "#portfolio"],
  avaliacoes: ["#avaliacoes", "#t-avaliacoes", "#depoimentos"],
  endereco: ["#localizacao", "#t-onde", "#contato"],
};

function rolarPara(secao: SecaoPrevia) {
  const alvo = ANCORAS[secao]
    .map((sel) => document.querySelector<HTMLElement>(sel))
    .find(Boolean);
  if (alvo) alvo.scrollIntoView({ behavior: "smooth", block: "start" });
  else window.scrollTo({ top: 0, behavior: "smooth" });
}

/**
 * Site público em modo prévia do editor (?previa=editor, só com o dono
 * logado): renderiza a página com as mudanças que chegam por postMessage,
 * antes mesmo de salvar.
 */
export function PreviaAoVivo({ base }: { base: TenantPublicPageProps }) {
  const [patch, setPatch] = useState<Partial<TenantPublicPageProps>>({});

  useEffect(() => {
    function receber(evento: MessageEvent<MensagemPrevia>) {
      if (evento.origin !== window.location.origin) return;
      const dados = evento.data;
      if (!dados || dados.tipo !== "plataforma-previa") return;
      if (dados.patch) setPatch((atual) => ({ ...atual, ...dados.patch }));
      if (dados.secao) {
        const secao = dados.secao;
        requestAnimationFrame(() => rolarPara(secao));
      }
    }
    window.addEventListener("message", receber);
    // Avisa o editor que a prévia está pronta pra receber o estado atual.
    window.parent?.postMessage({ tipo: "plataforma-previa-pronta" }, window.location.origin);
    return () => window.removeEventListener("message", receber);
  }, []);

  return <BarbeariaPublicPage {...base} {...patch} />;
}
