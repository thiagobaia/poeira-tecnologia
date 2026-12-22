import { PremiumCard } from "@/components/ui/premium-card";
import type { CatalogoItem } from "@/lib/conta-catalogo-data";
import { ferramentaEhGratuita } from "@/lib/ferramentas";
import { formatarMoeda } from "@/lib/format";
import Link from "next/link";

type Props = {
  itens: CatalogoItem[];
  /** Quando `false`, a seção some se não houver nada disponível. */
  mostrarQuandoVazio?: boolean;
  titulo?: string;
  descricao?: string;
};

function rotuloPreco(item: CatalogoItem) {
  if (item.preco == null) return "Valor a combinar";
  if (ferramentaEhGratuita(item.preco)) return "Gratuito";
  return formatarMoeda(item.preco);
}

/** Seção "Disponível pra você" — o que o cliente ainda não comprou/contratou. */
export function CatalogoDisponivel({
  itens,
  mostrarQuandoVazio = true,
  titulo = "Disponível pra você",
  descricao = "Ferramentas e serviços que você ainda não tem na conta.",
}: Props) {
  if (itens.length === 0 && !mostrarQuandoVazio) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display text-[20px] font-bold text-foreground">{titulo}</h2>
      <p className="mt-1 text-[14px] text-muted">
        {itens.length === 0 ? "Você já tem acesso a tudo! 🎉" : descricao}
      </p>

      {itens.length > 0 ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {itens.map((item) => (
            <PremiumCard
              key={`${item.tipo}-${item.id}`}
              context={item.tipo === "ferramenta" ? "produtos" : "servicos"}
              padding="sm"
              hoverable
              className="flex flex-col"
            >
              {item.imagemCapa ? (
                /* Sangra a capa até a borda do card (padding sm = 1rem). */
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.imagemCapa}
                  alt=""
                  className="-mx-4 -mt-4 mb-3 aspect-video w-[calc(100%+2rem)] rounded-t-2xl object-cover"
                />
              ) : null}
              <span className="text-[11px] font-semibold tracking-wide text-muted uppercase">
                {item.tipo === "ferramenta" ? "Ferramenta" : "Serviço"}
              </span>
              <h3 className="mt-1.5 font-display text-[16px] font-bold leading-snug text-foreground">
                {item.nome}
              </h3>
              {item.descricao ? (
                <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-muted">
                  {item.descricao}
                </p>
              ) : null}
              <p className="mt-auto pt-3 text-[15px] font-bold text-foreground">
                {rotuloPreco(item)}
              </p>
              <Link
                href={item.href}
                className="mt-3 inline-flex w-auto max-w-max items-center self-start rounded-[8px] border border-border px-[1.25rem] py-[0.5rem] text-[0.85rem] font-semibold text-foreground transition-colors hover:border-accent hover:text-accent"
              >
                Ver detalhes
              </Link>
            </PremiumCard>
          ))}
        </div>
      ) : null}
    </section>
  );
}
