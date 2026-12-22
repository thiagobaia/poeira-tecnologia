import { MetaTela } from "@/components/tenant/meta-tela";

export default async function EditarMetaPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  return <MetaTela tenant={tenant} modo="editar" />;
}
