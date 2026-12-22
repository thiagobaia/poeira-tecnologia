import { buscarHistoricoCliente } from "@/actions/tenant/clientes";
import { ClientePerfil } from "@/components/tenant/clientes/cliente-perfil";
import { requireTenantUser } from "@/lib/auth-guards";
import { toDateKeyBR } from "@/lib/agenda-date";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Cliente" };

const ABAS = ["historico", "anamnese", "termos", "portfolio"] as const;

export default async function ClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string; id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const { tenant, id } = await params;
  const { aba } = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const dados = await buscarHistoricoCliente(tenant, id);
  if (!dados) notFound();

  const h = await headers();
  const [assinatura, avaliacoes] = await Promise.all([
    prisma.planoAssinatura.findFirst({
      where: { accountId: account.id, clienteId: id, status: "ATIVA" },
      orderBy: { criadoEm: "desc" },
      select: { fimEm: true, usosConsumidos: true, plano: { select: { nome: true } } },
    }),
    prisma.avaliacao.findMany({
      where: { accountId: account.id, clienteId: id },
      orderBy: { criadaEm: "desc" },
      take: 2,
      select: { id: true, nota: true, comentario: true },
    }),
  ]);

  return (
    <ClientePerfil
      tenantSlug={tenant}
      basePath={getTenantBasePath(tenant, h, h.get("host"))}
      hoje={toDateKeyBR(new Date())}
      dados={dados}
      abaInicial={ABAS.find((a) => a === aba) ?? "historico"}
      clube={assinatura ? { nome: assinatura.plano.nome, usos: assinatura.usosConsumidos, ate: assinatura.fimEm ? toDateKeyBR(assinatura.fimEm) : null } : null}
      avaliacoes={avaliacoes}
    />
  );
}
