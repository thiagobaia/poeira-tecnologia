import {
  lerPagina,
  ListagemArtigos,
  metadataListagemArtigos,
} from "@/components/artigos/listagem-artigos";
import { categoriaDoSlug } from "@/lib/artigos-publico";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 300;

/** Nada pré-gerado no build: cada página é gerada no 1º acesso e fica em cache (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ categoria: string; pagina: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const categoria = categoriaDoSlug(p.categoria);
  const pagina = lerPagina(p.pagina);
  return categoria && pagina ? metadataListagemArtigos(categoria, pagina) : {};
}

export default async function ArtigosCategoriaPaginaPage({ params }: Props) {
  const p = await params;
  const categoria = categoriaDoSlug(p.categoria);
  const pagina = lerPagina(p.pagina);
  if (!categoria || !pagina) notFound();
  return <ListagemArtigos categoria={categoria} pagina={pagina} />;
}
