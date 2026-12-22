import { ferramentaEhGratuita } from "@/lib/ferramentas";
import { categoriaFerramentaLabel, seloFerramenta } from "@/lib/ferramentas-publico";
import { formatarMoeda } from "@/lib/format";
import Image from "next/image";
import Link from "next/link";

export type CardFerramentaDados = {
  id: string;
  nome: string;
  slug: string;
  descricaoCurta: string | null;
  preco: { toString(): string } | string;
  imagemCapa: string | null;
  badge?: string | null;
  categoria?: string | null;
  statusPublicacao?: string | null;
  notaMedia?: number | null;
  totalAvaliacoes?: number;
};

/** Cartão da vitrine de ferramentas (server, sem JS). */
export function CardFerramenta({
  f,
  prioridade = false,
}: {
  f: CardFerramentaDados;
  prioridade?: boolean;
}) {
  const preco = f.preco.toString();
  const gratuita = ferramentaEhGratuita(preco);
  const selo = seloFerramenta({ badge: f.badge, statusPublicacao: f.statusPublicacao, gratuita });
  return (
    <li className="pp-card pp-card--link">
      <div className="pp-card__midia">
        {selo ? <span className="pp-card__selo">{selo}</span> : null}
        {f.imagemCapa ? (
          <Image
            src={f.imagemCapa}
            alt=""
            fill
            priority={prioridade}
            sizes="(max-width: 639px) 100vw, (max-width: 999px) 50vw, 380px"
          />
        ) : (
          <span className="pp-card__midia-vazia">{f.nome}</span>
        )}
      </div>
      <p className="pp-eyebrow" style={{ fontSize: "0.8125rem" }}>
        {categoriaFerramentaLabel(f.categoria)}
      </p>
      <h3 className="pp-card__titulo">
        <Link href={`/ferramentas/${f.slug}`} className="pp-card__link">
          {f.nome}
        </Link>
      </h3>
      {f.descricaoCurta ? <p className="pp-card__texto">{f.descricaoCurta}</p> : null}
      <p className="pp-card__rodape">
        <span className="pp-card__preco">{gratuita ? "Grátis" : formatarMoeda(preco)}</span>
        {f.totalAvaliacoes && f.notaMedia != null ? (
          <span className="pp-muted" style={{ fontSize: "0.9375rem" }}>
            ★ {f.notaMedia.toFixed(1)} ({f.totalAvaliacoes})
          </span>
        ) : (
          <span className="pp-card__mais" aria-hidden>
            Ver →
          </span>
        )}
      </p>
    </li>
  );
}
