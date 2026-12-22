import { CatalogoFormShell } from "@/components/tenant/catalogo/catalogo-form-shell";
import { ServicoForm } from "@/components/tenant/servico-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import {
  buildScopeWhere,
  getUnidadeNichoContext,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type PageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function CatalogoEditarServicoPage({ params }: PageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const [{ scopeId, scopeType }, nichoContext] = await Promise.all([
    resolveQueryScope(account.id),
    getUnidadeNichoContext(account.id),
  ]);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [servico, servicosCatalogo] = await Promise.all([
    prisma.servico.findFirst({
      where: { id, ...scopeWhere },
      include: {
        comboItens: {
          include: {
            servico: {
              select: {
                id: true,
                nome: true,
                categoria: true,
                preco: true,
                duracaoMinutos: true,
              },
            },
          },
        },
      },
    }),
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
  ]);

  if (!servico) notFound();

  return (
    <CatalogoFormShell
      basePath={basePath}
      tab="servicos"
      title="Editar serviço"
    >
      <ServicoForm
        tenantSlug={tenant}
        basePath={basePath}
        mode="edit"
        nicho={nichoContext.nicho ?? account.nicho}
        subSegmento={nichoContext.subSegmento}
        mostrarCapacidade={Boolean(nichoContext.modulos?.includes("passeios"))}
        mostrarTipoEstadia={Boolean(nichoContext.modulos?.includes("hospedagem"))}
        servico={{
          id: servico.id,
          nome: servico.nome,
          descricao: servico.descricao,
          categoria: servico.categoria,
          iconeSlug: servico.iconeSlug,
          imagemUrl: servico.imagemUrl,
          duracaoMinutos: servico.duracaoMinutos,
          preco: servico.preco.toString(),
          comissaoFixaPlano: servico.comissaoFixaPlano?.toString() ?? null,
          ativo: servico.ativo,
          capacidadePorHorario: servico.capacidadePorHorario,
          tipo: servico.tipo,
          servicosVinculados: servico.comboItens.map((item) => ({
            id: item.servico.id,
            nome: item.servico.nome,
            categoria: item.servico.categoria,
            preco: item.servico.preco.toString(),
            duracaoMinutos: item.servico.duracaoMinutos,
          })),
        }}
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
