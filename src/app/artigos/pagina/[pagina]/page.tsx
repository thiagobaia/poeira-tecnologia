import {
  lerPagina,
  ListagemArtigos,
  metadataListagemArtigos,
} from "@/components/artigos/listagem-artigos";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 300;

/** Nada pré-gerado no build: cada página é gerada no 1º acesso e fica em cache (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ pagina: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pagina = lerPagina((await params).pagina);
  return pagina ? metadataListagemArtigos(null, pagina) : {};
}

export default async function ArtigosPaginaPage({ params }: Props) {
  const pagina = lerPagina((await params).pagina);
  if (!pagina) notFound();
  return <ListagemArtigos categoria={null} pagina={pagina} />;
}
