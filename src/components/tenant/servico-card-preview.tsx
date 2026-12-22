"use client";

import { formatarDuracao, formatarMoeda } from "@/lib/format";
import { ServicoIconVisual } from "@/lib/servico-icons";
import { cn } from "@/lib/cn";

type ServicoCardPreviewProps = {
  nome: string;
  descricao?: string;
  categoria?: string;
  iconeSlug?: string | null;
  imagemUrl?: string | null;
  duracaoMinutos: number;
  preco: number;
  /** Linha em cima da prévia. */
  rotulo?: string;
  className?: string;
};

export function ServicoCardPreview({
  nome,
  descricao,
  categoria,
  iconeSlug,
  imagemUrl,
  duracaoMinutos,
  preco,
  rotulo,
  className,
}: ServicoCardPreviewProps) {
  const nomeExibicao = nome.trim() || "Nome do serviço";

  return (
    <article className={cn("cartao p-6 text-center", className)}>
      {rotulo ? <p className="mb-6 text-sm text-aco">{rotulo}</p> : null}
      <ServicoIconVisual iconeSlug={iconeSlug} imagemUrl={imagemUrl} nome={nomeExibicao} size="lg" className="mx-auto" />
      <h3 className="servico-text-wrap mt-4 text-xl font-medium tracking-[-0.03em]">{nomeExibicao}</h3>
      {categoria ? <p className="mt-0.5 text-[15px] text-aco">{categoria}</p> : null}
      {descricao ? <p className="servico-text-wrap mt-3 text-pretty text-[15px] leading-relaxed text-aco">{descricao}</p> : null}
      <p className="mt-5 text-[32px] leading-none tracking-[-0.045em] tabular-nums">{formatarMoeda(preco || 0)}</p>
      {duracaoMinutos > 0 ? <p className="mt-2 text-[15px] text-aco">{formatarDuracao(duracaoMinutos)}</p> : null}
    </article>
  );
}
