"use client";

import { MARCA } from "@/marca";
import { useHome } from "@/components/home/nova/home-estado";
import type { NichoHome } from "@/lib/home-nicho";
import type { CSSProperties } from "react";

export function temaDoNicho(nicho: NichoHome | null): string {
  if (nicho === "BARBEARIA") return "barbearia";
  if (nicho === "PETSHOP") return "petshop";
  if (nicho === "ESTETICA") return "estetica";
  return "neutro";
}

/** Serviço de verdade na prévia (primeira entrada). */
export type ServicoPrevia = { nome: string; preco: number };

/** Cores do site do cliente (ver lib/previa-site), no lugar do tema genérico. */
export type CoresPreviaCss = {
  fundo: string;
  texto: string;
  texto2: string;
  cartao: string;
  capa: string;
  capaTexto: string;
  destaque: string;
  destaqueTexto: string;
  linha: string;
};

function Inicial({ nome }: { nome: string }) {
  return <span className="nh-pv-logo">{nome.trim().charAt(0).toUpperCase() || "S"}</span>;
}

const reais = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: v % 1 ? 2 : 0 });

/** Área de serviços: genérica (sem nomes nem preços) ou a lista real. */
function Servicos({ qtd, reais: lista }: { qtd: number; reais?: ServicoPrevia[] }) {
  if (lista) {
    if (lista.length === 0) {
      return <p className="nh-pv-vazio">Seus serviços com preço aparecem aqui.</p>;
    }
    return (
      <div className="nh-pv-servicos nh-pv-servicos--reais">
        {lista.slice(0, qtd).map((s, i) => (
          <div key={`${s.nome}-${i}`} className="nh-pv-servico">
            <span className="nh-pv-servico__ico" />
            <span className="nh-pv-servico__nome">{s.nome}</span>
            <span className="nh-pv-servico__preco">{reais(s.preco)}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="nh-pv-servicos">
      {Array.from({ length: qtd }, (_, i) => (
        <div key={i} className="nh-pv-servico">
          <span className="nh-pv-servico__ico" />
          <span className="nh-pv-bar nh-pv-bar--m" />
          <span className="nh-pv-bar nh-pv-bar--s" />
        </div>
      ))}
    </div>
  );
}

function estiloCores(c: CoresPreviaCss): CSSProperties {
  return {
    "--pv-bg": c.fundo,
    "--pv-fg": c.texto,
    "--pv-fg-2": c.texto2,
    "--pv-card": c.cartao,
    "--pv-capa": c.capa,
    "--pv-capa-fg": c.capaTexto,
    "--pv-acento": c.destaque,
    "--pv-acento-fg": c.destaqueTexto,
    "--pv-bar": c.linha,
  } as CSSProperties;
}

/** Site da pessoa em notebook + celular (HTML/CSS, sem imagem). */
export function SitePreviewView({
  nome,
  slug,
  tema = "neutro",
  cores,
  servicos,
  horario,
  soCelular = false,
}: {
  nome: string;
  slug: string;
  tema?: string;
  cores?: CoresPreviaCss;
  /** Lista real (só os que têm preço); sem ela, serviços genéricos. */
  servicos?: ServicoPrevia[];
  /** Linha de horário do site ("Seg a Sáb · 09:00 às 19:00"). */
  horario?: string | null;
  /** Celular pequeno (primeira entrada no celular). */
  soCelular?: boolean;
}) {
  return (
    <figure
      className="nh-pv"
      data-tema={cores ? "conta" : tema}
      data-so-celular={soCelular || undefined}
      style={cores ? estiloCores(cores) : undefined}
    >
      <figcaption className="nh-sr">
        Prévia do site de {nome}, no endereço {slug}.{MARCA.dominio.endsWith(".invalid") ? "seudominio.com.br" : MARCA.dominio}
      </figcaption>
      {soCelular ? null : (
        <div className="nh-pv-note" aria-hidden="true">
          <div className="nh-pv-tela">
            <div className="nh-pv-barra">
              <span className="nh-pv-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="nh-pv-url">
                <span className="nh-pv-url__slug">{slug}</span>.{MARCA.dominio.endsWith(".invalid") ? "seudominio.com.br" : MARCA.dominio}
              </span>
            </div>
            <div className="nh-pv-site">
              <div className="nh-pv-topo">
                <Inicial nome={nome} />
                <span className="nh-pv-topo__nome">{nome}</span>
                <span className="nh-pv-nav">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <div className="nh-pv-capa">
                {horario ? (
                  <span className="nh-pv-horario">{horario}</span>
                ) : (
                  <span className="nh-pv-bar nh-pv-bar--eyebrow" />
                )}
                <p className="nh-pv-nome">{nome}</p>
                <span className="nh-pv-bar nh-pv-bar--l" />
                <span className="nh-pv-btn">Agendar horário</span>
              </div>
              <p className="nh-pv-sec">Serviços</p>
              <Servicos qtd={servicos ? 4 : 3} reais={servicos} />
            </div>
          </div>
          <div className="nh-pv-base" />
        </div>
      )}

      <div className="nh-pv-cel" aria-hidden="true">
        <div className="nh-pv-cel__tela">
          <span className="nh-pv-cel__notch" />
          <div className="nh-pv-cel__topo">
            <Inicial nome={nome} />
          </div>
          <p className="nh-pv-cel__nome">{nome}</p>
          {horario ? <p className="nh-pv-cel__horario">{horario}</p> : null}
          <span className="nh-pv-btn nh-pv-btn--cheio">Agendar horário</span>
          <p className="nh-pv-sec">Serviços</p>
          <Servicos qtd={soCelular ? 3 : 2} reais={servicos} />
        </div>
      </div>
    </figure>
  );
}

/** Site da pessoa, ao vivo, com o nome digitado na home/landing. */
export function SitePreview() {
  const { nomeExibido, slug, nicho } = useHome();
  return <SitePreviewView nome={nomeExibido} slug={slug} tema={temaDoNicho(nicho)} />;
}
