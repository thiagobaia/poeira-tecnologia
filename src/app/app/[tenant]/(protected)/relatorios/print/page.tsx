import { toDateKeyBR } from "@/lib/agenda-date";
import { requireTenantUser } from "@/lib/auth-guards";
import { getMesAtualRange } from "@/lib/financeiro-periodo";
import { prisma } from "@/lib/prisma";
import { montarRelatorio } from "@/lib/relatorios/barbearia-relatorio";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { getTenantSiteConfig } from "@/lib/tenant-site-config";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { RelatorioPdf } from "@/components/tenant/relatorios/relatorio-pdf";

type PrintPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ de?: string; ate?: string; profissionalId?: string }>;
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export default async function RelatoriosPrintPage({ params, searchParams }: PrintPageProps) {
  const { tenant } = await params;
  const busca = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const hoje = toDateKeyBR(new Date());
  const de = busca.de && DATA.test(busca.de) ? busca.de : toDateKeyBR(getMesAtualRange().inicio);
  const ate = busca.ate && DATA.test(busca.ate) ? busca.ate : hoje;

  const { unidadeId } = await resolveQueryScope(account.id);
  const [relatorio, site, unidade, profissional] = await Promise.all([
    montarRelatorio({ accountId: account.id, de, ate, profissionalId: busca.profissionalId || null }),
    getTenantSiteConfig(account.id),
    unidadeId
      ? prisma.unidade.findFirst({ where: { id: unidadeId, accountId: account.id, ativa: true }, select: { nome: true, nicho: true } })
      : null,
    busca.profissionalId
      ? prisma.profissional.findFirst({ where: { id: busca.profissionalId, accountId: account.id }, select: { nome: true } })
      : null,
  ]);

  if (relatorio.metricas.totalAgendamentos === 0 && relatorio.metricas.receitaTotal === 0) {
    const lista = await headers();
    redirect(resolveTenantHref(getTenantBasePath(tenant, lista, lista.get("host")), "/relatorios"));
  }

  return (
    <RelatorioPdf
      negocio={unidade?.nome ?? account.nome}
      nicho={unidade?.nicho ?? account.nicho}
      logo={site.logo}
      profissional={profissional?.nome ?? null}
      de={de}
      ate={ate}
      hoje={hoje}
      dados={relatorio}
    />
  );
}
