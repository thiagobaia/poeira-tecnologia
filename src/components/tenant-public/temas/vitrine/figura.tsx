"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { pecasDoTema, type Peca } from "@/lib/foto-recorte";
import { isNichoPetshop } from "@/lib/nicho";
import Image from "next/image";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { Fichas, PaginaVitrine, type Topo } from "./pagina";

type Classe = Topo["c"];

/**
 * Pessoa ou bicho sem fundo saindo de uma forma lisa (o ::before, que cada tema desenha).
 * Foto comum preenche a forma. Recorte do dono vai de borda a borda: se o braço veio cortado
 * na foto, o corte coincide com a lateral da forma e não aparece.
 */
export function Figura({ c, peca, topo, foco, extra = "" }: { c: Classe; peca: Peca; topo?: boolean; foco?: string; extra?: string }) {
  return (
    <div className={`${c("figura")} ${extra}`} data-tipo={peca.tipo}>
      {peca.tipo === "foto" ? (
        <Image src={peca.url} alt="" fill priority={topo} sizes="(min-width: 900px) 50vw, 92vw" style={foco ? { objectPosition: foco } : undefined} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={peca.url} alt="" loading={topo ? "eager" : "lazy"} />
      )}
    </div>
  );
}

/** Tamanho do título pela área: --tam cai com a raiz do número de letras; --palavra trava a maior palavra. */
export const medida = (t: string) =>
  ({ "--tam": (1 / Math.sqrt(Math.max(t.length, 8) * 0.56)).toFixed(4), "--palavra": Math.max(...t.split(/[\s\u00a0]+/).map((x) => x.length), 5) }) as CSSProperties;

/** Tema com figura no topo, no Sobre e nos planos. O CSS do tema decide onde cada peça fica. */
export function TemaFigura({ slug, props, titulo = "frase", noTopo = 1, enfeite, lados, ...resto }: {
  slug: string;
  props: TenantPublicPageProps;
  /** O que vai em letra grande: a frase do dono (se tiver) ou o nome. */
  titulo?: "frase" | "nome";
  /** Quantas figuras o topo usa. */
  noTopo?: number;
  enfeite?: ReactNode;
  lados?: (t: Topo) => ReactNode;
} & Omit<ComponentProps<typeof PaginaVitrine>, "props" | "topo" | "enfeites" | "fotosNoTopo">) {
  const pecas = (fotos: string[]) => pecasDoTema(slug, isNichoPetshop(props.unidadeNicho), fotos);
  return (
    <PaginaVitrine
      {...resto}
      props={props}
      fotosNoTopo={99}
      enfeites={({ c, fotos }) => {
        const [sobre, planos] = pecas(fotos).slice(noTopo);
        return { sobre: sobre && <Figura c={c} peca={sobre} />, planos: planos && <Figura c={c} peca={planos} /> };
      }}
      topo={(t) => {
        const { c, nome, frase, fotos, foco, fichas, botoes } = t;
        const grande = titulo === "frase" ? (frase ?? nome) : nome;
        return (
          <div className={c("abre")} style={medida(grande)}>
            {enfeite}
            <h1>{grande}</h1>
            <div className={c("chamada")}>
              {titulo === "nome" && frase ? <p className={c("frase")}>{frase}</p> : null}
              {botoes}
            </div>
            <div className={c("figuras")}>
              {pecas(fotos).slice(0, noTopo).map((p, i) => <Figura key={p.url} c={c} peca={p} topo foco={i === 0 ? foco : undefined} />)}
            </div>
            {lados?.(t)}
            <Fichas c={c} fichas={fichas} />
          </div>
        );
      }}
    />
  );
}
