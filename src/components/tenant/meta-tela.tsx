import { MetaForm } from "@/components/tenant/meta-form";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import { getMetaAtiva, ritmoDiario } from "@/lib/metas-caixinha";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

/** Criar ou editar a meta, em tela própria. */
export async function MetaTela({ tenant, modo }: { tenant: string; modo: "nova" | "editar" }) {
  const { account } = await requireTenantUser(tenant);
  const h = await headers();
  const lista = resolveTenantHref(getTenantBasePath(tenant, h, h.get("host")), "/metas");
  const { unidadeId } = await resolveQueryScope(account.id);
  const unidade = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id },
        select: { id: true, diagnosticoRespostas: true, nicho: true, subSegmento: true },
      })
    : null;
  const [meta, ritmo, servicos] = unidade
    ? await Promise.all([
        modo === "editar" ? getMetaAtiva(unidade.id, unidade.diagnosticoRespostas) : null,
        ritmoDiario(unidade.id, unidade.diagnosticoRespostas),
        prisma.servico.findMany({
          where: { unidadeId: unidade.id, ativo: true, tipo: "PADRAO" },
          orderBy: { nome: "asc" },
          select: { id: true, nome: true },
        }),
      ])
    : [null, 0, []];
  if (modo === "editar" && !meta) redirect(lista);

  return (
    <main>
      <PageHeader voltar={{ href: lista, label: "Metas" }} title={meta ? "Editar meta" : "Nova meta"} />
      <MetaForm
        tenantSlug={tenant}
        lista={lista}
        ritmoDiario={ritmo}
        meta={meta ? { id: meta.id, nome: meta.nome, valorTotal: meta.valorTotal, tipo: meta.tipo, regras: meta.regras } : undefined}
        nicho={unidade?.nicho ?? account.nicho}
        subSegmento={unidade?.subSegmento ?? null}
        servicos={servicos}
      />
    </main>
  );
}
