import { buscarDadosExtratoIR } from "@/actions/tenant/extrato-ir";
import { requireTenantUser } from "@/lib/auth-guards";

import { ExtratoIRPrintClient } from "./extrato-ir-print-client";

type ExtratoIRPrintPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ ano?: string; mes?: string }>;
};

export default async function ExtratoIRPrintPage({
  params,
  searchParams,
}: ExtratoIRPrintPageProps) {
  const { tenant } = await params;
  const { ano, mes } = await searchParams;
  await requireTenantUser(tenant);

  const anoSelecionado = ano ? Number(ano) : new Date().getFullYear();
  const mesSelecionado = mes ? Number(mes) : null;

  const data = await buscarDadosExtratoIR(
    tenant,
    anoSelecionado,
    mesSelecionado,
  );

  return <ExtratoIRPrintClient data={data} />;
}
