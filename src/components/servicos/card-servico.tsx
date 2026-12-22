import { ServicoIcone } from "@/components/servicos/servico-icone";
import Image from "next/image";
import Link from "next/link";

export type CardServicoDados = {
  id: string;
  nome: string;
  slug: string;
  descricaoCurta: string | null;
  icone: string | null;
  imagemCapa: string | null;
  destaque?: boolean;
};

/** Cartão da vitrine de serviços (server, sem JS). */
export function CardServico({ s, prioridade = false }: { s: CardServicoDados; prioridade?: boolean }) {
  return (
    <li className="pp-card pp-card--link">
      <div className="pp-card__midia">
        {s.destaque ? <span className="pp-card__selo">Mais pedido</span> : null}
        {s.imagemCapa ? (
          <Image
            src={s.imagemCapa}
            alt=""
            fill
            priority={prioridade}
            sizes="(max-width: 639px) 100vw, (max-width: 999px) 50vw, 380px"
          />
        ) : (
          <span className="pp-card__midia-vazia">
            <ServicoIcone nome={s.icone} className="h-12 w-12" />
          </span>
        )}
      </div>
      <h3 className="pp-card__titulo">
        <Link href={`/servicos/${s.slug}`} className="pp-card__link">
          {s.nome}
        </Link>
      </h3>
      <p className="pp-card__texto">
        {s.descricaoCurta ?? "Conheça o serviço e peça um orçamento sem compromisso."}
      </p>
      <p className="pp-card__rodape">
        <Link href={`/servicos/${s.slug}#orcamento`} className="pp-btn pp-card__acao">
          Pedir orçamento grátis
        </Link>
        <span className="pp-card__mais" aria-hidden>
          Detalhes →
        </span>
      </p>
    </li>
  );
}
