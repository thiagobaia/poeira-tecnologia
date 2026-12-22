import { CatalogoRoute } from "@/components/tenant/catalogo/catalogo-route";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Clube" };

type ClubePageProps = {
  params: Promise<{ tenant: string }>;
};

/** Clube de assinatura: item próprio do menu (antiga aba Pacotes de Serviços). */
export default async function ClubePage({ params }: ClubePageProps) {
  const { tenant } = await params;
  return <CatalogoRoute tenant={tenant} clube />;
}
