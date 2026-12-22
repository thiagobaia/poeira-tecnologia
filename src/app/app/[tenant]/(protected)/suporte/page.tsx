import { SuporteView } from "@/components/tenant/suporte/suporte-view";
import { requireTenantUser } from "@/lib/auth-guards";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Suporte" };

export default async function SuportePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ abrir?: string }>;
}) {
  const { tenant } = await params;
  const { abrir } = await searchParams;
  await requireTenantUser(tenant);
  return <SuporteView key={abrir} abrirId={abrir ?? null} />;
}
