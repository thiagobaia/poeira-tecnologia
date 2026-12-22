import { ListagemArtigos, metadataListagemArtigos } from "@/components/artigos/listagem-artigos";
import type { Metadata } from "next";

// Estática com ISR: publicar/editar no admin revalida; agendados entram em até 5 min.
export const revalidate = 300;

export const metadata: Metadata = metadataListagemArtigos(null, 1);

export default function ArtigosPage() {
  return <ListagemArtigos categoria={null} pagina={1} />;
}
