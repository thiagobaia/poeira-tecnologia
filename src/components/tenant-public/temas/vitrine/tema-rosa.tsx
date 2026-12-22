"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { pecasDoTema } from "@/lib/foto-recorte";
import localFont from "next/font/local";
import { Figura, medida } from "./figura";
import { Fichas, PaginaVitrine } from "./pagina";
import s from "./rosa.module.css";

const gloock = localFont({ src: "../../../../../public/fonts/gloock/400-normal.woff2", weight: "400", variable: "--letreiro", display: "swap" });
const outfitRosa = localFont({
  src: [
    { path: "../../../../../public/fonts/outfit/400-normal.woff2", weight: "400" },
    { path: "../../../../../public/fonts/outfit/500-normal.woff2", weight: "500" },
    { path: "../../../../../public/fonts/outfit/600-normal.woff2", weight: "600" },
  ],
  display: "swap",
});

/** Divide a frase no meio, sem quebrar palavra: metade de cada lado da pessoa. */
function metades(frase: string): [string, string] {
  const p = frase.split(/\s+/);
  let corte = 1;
  for (let i = 1; i < p.length; i++) {
    const sobra = (n: number) => Math.abs(p.slice(0, n).join(" ").length - p.slice(n).join(" ").length);
    if (sobra(i) < sobra(corte)) corte = i;
  }
  return [p.slice(0, corte).join(" "), p.slice(corte).join(" ")];
}

/**
 * Rosa Quartzo (estética): pessoa sem fundo saindo de formas lisas, com a frase partida dos dois
 * lados. As fotos do dono trocam as do modelo na ordem: topo, Sobre e pacotes.
 */
export function TemaRosa(props: TenantPublicPageProps) {
  return (
    <PaginaVitrine
      props={props}
      s={s}
      fontes={`${outfitRosa.className} ${gloock.variable}`}
      corPadrao="#E8A0BF"
      ordem={["servicos", "sobre", "trabalhos", "planos", "equipe", "avaliacoes", "produtos", "contato", "faq"]}
      limite={8}
      fotosNoTopo={99}
      enfeites={({ c, fotos }) => {
        const [, sobre, pacotes] = pecasDoTema("rosa-quartzo", false, fotos);
        return {
          sobre: <Figura c={c} peca={sobre!} />,
          planos: <Figura c={c} peca={pacotes!} />,
          // eslint-disable-next-line @next/next/no-img-element
          avaliacoes: <img src="/temas/rosa/orquidea.webp" alt="" loading="lazy" className={s.orquidea} />,
        };
      }}
      topo={({ c, nome, frase, fotos, foco, fichas, botoes }) => {
        const [a, b] = metades(frase ?? nome);
        return (
          <div className={s.palcoRosa} style={medida(frase ?? nome)} data-longo={(frase ?? nome).length > 40 ? "sim" : undefined}>
            <h1><span>{a} </span><span>{b}</span></h1>
            <Figura c={c} peca={pecasDoTema("rosa-quartzo", false, fotos)[0]!} topo foco={foco} extra={s.doTopo} />
            <div className={s.acoes}>{botoes}</div>
            <Fichas c={c} fichas={fichas} />
          </div>
        );
      }}
    />
  );
}
