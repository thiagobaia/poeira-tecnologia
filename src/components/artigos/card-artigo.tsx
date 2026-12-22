import { CATEGORIA_ARTIGO_LABEL, hrefArtigo, truncarTexto, type CategoriaArtigoValue } from "@/lib/artigos";
import Image from "next/image";
import Link from "next/link";

export type CardArtigoDados = {
  slug: string;
  titulo: string;
  resumo: string;
  categoria: CategoriaArtigoValue;
  imagemCapa: string | null;
  imagemCapaAlt: string | null;
  tempoLeitura: number | null;
};

/** Cartão de artigo no visual das páginas públicas (server, sem JS). */
export function CardArtigo({
  artigo,
  destaque = false,
  prioridade = false,
}: {
  artigo: CardArtigoDados;
  destaque?: boolean;
  prioridade?: boolean;
}) {
  return (
    <li className={`pp-card pp-card--link${destaque ? " pp-artigo-destaque" : ""}`}>
      <div className="pp-card__midia">
        {artigo.imagemCapa ? (
          <Image
            src={artigo.imagemCapa}
            alt={artigo.imagemCapaAlt ?? ""}
            fill
            priority={prioridade}
            sizes={destaque ? "(max-width: 999px) 100vw, 640px" : "(max-width: 639px) 100vw, (max-width: 999px) 50vw, 380px"}
          />
        ) : (
          <span className="pp-card__midia-vazia">{CATEGORIA_ARTIGO_LABEL[artigo.categoria]}</span>
        )}
      </div>
      <div className="pp-artigo-destaque__texto">
        <p className="pp-eyebrow" style={{ fontSize: "0.8125rem" }}>
          {CATEGORIA_ARTIGO_LABEL[artigo.categoria]}
          {artigo.tempoLeitura ? ` · ${artigo.tempoLeitura} min` : ""}
        </p>
        <h3 className="pp-card__titulo" style={destaque ? { fontSize: "clamp(1.5rem, 3vw, 2rem)" } : undefined}>
          <Link href={hrefArtigo(artigo.slug)} className="pp-card__link">
            {artigo.titulo}
          </Link>
        </h3>
        <p className="pp-card__texto">{destaque ? artigo.resumo : truncarTexto(artigo.resumo, 130)}</p>
      </div>
    </li>
  );
}
