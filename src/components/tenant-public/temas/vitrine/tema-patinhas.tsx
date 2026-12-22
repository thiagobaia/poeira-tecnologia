"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { ARTE_PATINHAS, comRecortesDoDono, ehRecorte } from "@/lib/foto-recorte";
import localFont from "next/font/local";
import Image from "next/image";
import { Fichas, PaginaVitrine } from "./pagina";
import s from "./patinhas.module.css";

const fredoka = localFont({ src: "../../../../../public/fonts/fredoka/700-normal.woff2", weight: "700", variable: "--letreiro", display: "swap" });
const jakartaPatinhas = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

function Bicho({ url, className, topo }: { url: string; className?: string; topo?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className={className} loading={topo ? "eager" : "lazy"} />;
}

function Pegadas({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className} fill="currentColor">
      <ellipse cx="20" cy="46" rx="11" ry="15" transform="rotate(-24 20 46)" />
      <ellipse cx="40" cy="25" rx="11" ry="16" transform="rotate(-8 40 25)" />
      <ellipse cx="63" cy="26" rx="11" ry="16" transform="rotate(10 63 26)" />
      <ellipse cx="82" cy="48" rx="11" ry="15" transform="rotate(26 82 48)" />
      <path d="M51 48c16 0 29 17 27 31-2 13-15 12-27 12s-26 1-27-12c-1-14 12-31 27-31z" />
    </svg>
  );
}

const Morro = () => <svg viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden className={s.morro}><path d="M0 70C220 10 420 8 700 40s520 46 740-6v86H0z" /></svg>;

/** A 1ª foto do dono vai no meio da fila; os três primeiros lugares são os que o celular mostra. */
function montar(fotos: string[]) {
  const comum = fotos.find((f) => !ehRecorte(f));
  const lugares = [3, 1, 4, 2, 5, 0, 6, 7, 8, 9].filter((i) => !(comum && i === 7));
  return { comum, arte: comRecortesDoDono(ARTE_PATINHAS, fotos, lugares) };
}

/**
 * Patinhas (pet): os bichos sem fundo são o desenho da página. Cada foto sem fundo que o dono
 * sobe troca um bicho; a primeira foto comum entra na forma do Sobre.
 */
export function TemaPatinhas(props: TenantPublicPageProps) {
  return (
    <PaginaVitrine
      props={props}
      s={s}
      fontes={`${jakartaPatinhas.className} ${fredoka.variable}`}
      corPadrao="#D9572B"
      ordem={["servicos", "sobre", "planos", "equipe", "trabalhos", "avaliacoes", "produtos", "contato", "faq"]}
      limite={8}
      fotosNoTopo={99}
      enfeites={({ fotos }) => {
        const { arte, comum } = montar(fotos);
        return {
          servicos: <><i /><Bicho url={arte[6]!} /></>,
          sobre: <div className={s.forma} data-foto={comum ? "sim" : undefined}>{comum ? <Image src={comum} alt="" fill sizes="(min-width: 900px) 560px, 90vw" /> : <Bicho url={arte[7]!} />}</div>,
          planos: <Bicho url={arte[8]!} className={s.deitados} />,
          rodape: <Bicho url={arte[9]!} className={s.doRodape} />,
        };
      }}
      topo={({ c, nome, frase, fotos, fichas, botoes }) => (
        <>
          <Pegadas className={s.pata} /><Pegadas className={s.pata} /><Pegadas className={s.pata} /><Pegadas className={s.pata} />
          <h1 data-longo={(frase ?? nome).length > 48 ? "sim" : undefined}>{frase ?? nome}</h1>
          {botoes}
          <div className={s.fila}>
            <Morro />
            {montar(fotos).arte.slice(0, 6).map((url) => <Bicho key={url} url={url} topo />)}
          </div>
          <div className={s.chao}><Fichas c={c} fichas={fichas} /></div>
        </>
      )}
    />
  );
}
