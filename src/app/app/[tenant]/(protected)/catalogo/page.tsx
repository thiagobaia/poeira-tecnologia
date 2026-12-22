import { CatalogoRoute } from "@/components/tenant/catalogo/catalogo-route";

type CatalogoPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function CatalogoPage({ params, searchParams }: CatalogoPageProps) {
  const { tenant } = await params;
  const { tab } = await searchParams;
  return <CatalogoRoute tenant={tenant} tab={tab} />;
}
