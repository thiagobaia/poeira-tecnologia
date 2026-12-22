import { MetaTela } from "@/components/tenant/meta-tela";

export default async function NovaMetaPage({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  return <MetaTela tenant={tenant} modo="nova" />;
}
