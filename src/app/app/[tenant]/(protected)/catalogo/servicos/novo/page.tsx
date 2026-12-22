import { CatalogoFormShell } from "@/components/tenant/catalogo/catalogo-form-shell";
import { ServicoForm } from "@/components/tenant/servico-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { calcularComboPrefill } from "@/lib/combo-servico";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import {
  buildScopeWhere,
  getUnidadeNichoContext,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { headers } from "next/headers";

type PageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ combo?: string; servicoA?: string; servicoB?: string }>;
};

export default async function CatalogoNovoServicoPage({
  params,
  searchParams,
}: PageProps) {
  const { tenant } = await params;
  const query = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const [{ scopeId, scopeType }, nichoContext] = await Promise.all([
    resolveQueryScope(account.id),
    getUnidadeNichoContext(account.id),
  ]);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const nicho = nichoContext.nicho ?? account.nicho;

  const [servicosCatalogo, servicosCombo] = await Promise.all([
    prisma.servico.findMany({
      where: { ...scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
      select: {
        id: true,
        nome: true,
        categoria: true,
        preco: true,
        duracaoMinutos: true,
      },
    }),
    query.combo === "1" && query.servicoA && query.servicoB
      ? prisma.servico.findMany({
          where: {
            ...scopeWhere,
            id: { in: [query.servicoA, query.servicoB] },
          },
          select: {
            id: true,
            nome: true,
            preco: true,
            duracaoMinutos: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const prefillCombo =
    query.combo === "1" &&
    query.servicoA &&
    query.servicoB &&
    servicosCombo.length === 2
      ? calcularComboPrefill(
          servicosCombo.map((s) => ({
            id: s.id,
            nome: s.nome,
            preco: Number(s.preco),
            duracaoMinutos: s.duracaoMinutos,
          })),
        )
      : undefined;

  return (
    <CatalogoFormShell
      basePath={basePath}
      tab="servicos"
      title={prefillCombo ? "Criar combo" : "Novo serviço"}
    >
      <ServicoForm
        tenantSlug={tenant}
        basePath={basePath}
        mode="create"
        nicho={nicho}
        subSegmento={nichoContext.subSegmento}
        mostrarCapacidade={Boolean(nichoContext.modulos?.includes("passeios"))}
        mostrarTipoEstadia={Boolean(nichoContext.modulos?.includes("hospedagem"))}
        prefillCombo={prefillCombo}
        servicosCatalogo={servicosCatalogo.map((s) => ({
          id: s.id,
          nome: s.nome,
          categoria: s.categoria,
          preco: s.preco.toString(),
          duracaoMinutos: s.duracaoMinutos,
        }))}
      />
    </CatalogoFormShell>
  );
}
