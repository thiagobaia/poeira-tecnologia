import { ListagemArtigos, metadataListagemArtigos } from "@/components/artigos/listagem-artigos";
import { CATEGORIAS_ARTIGO } from "@/lib/artigos";
import { CATEGORIA_SLUG, categoriaDoSlug } from "@/lib/artigos-publico";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 300;

type Props = { params: Promise<{ categoria: string }> };

export function generateStaticParams() {
  return CATEGORIAS_ARTIGO.map((c) => ({ categoria: CATEGORIA_SLUG[c] }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const categoria = categoriaDoSlug((await params).categoria);
  return categoria ? metadataListagemArtigos(categoria, 1) : {};
}

export default async function ArtigosCategoriaPage({ params }: Props) {
  const categoria = categoriaDoSlug((await params).categoria);
  if (!categoria) notFound();
  return <ListagemArtigos categoria={categoria} pagina={1} />;
}
