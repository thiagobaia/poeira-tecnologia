import { ClientesView } from "@/components/tenant/clientes-view";
import { ClientesWelcomeExperience } from "@/components/tenant/clientes-welcome-experience";
import { RegistroRapidoVazio } from "@/components/tenant/registro-rapido-vazio";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { buscarClientesPaginados } from "@/lib/clientes-listagem";
import type { ClienteSegmento } from "@/lib/clientes-segmentacao";
import {
  CLIENTES_WELCOME_GHOST_SLOTS,
  shouldShowClientesWelcome,
} from "@/lib/clientes-welcome-config";
import { getWelcomeJourneyProgress } from "@/lib/welcome-journey-progress";
import { getUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, getUnidadeNichoContext, resolveQueryScope } from "@/lib/unidade-scope";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { diasClienteSumido } from "@/lib/padroes-nicho";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";

type ClientesPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{
    aba?: string;
    page?: string;
    q?: string;
    ficha?: string;
    fichaAba?: string;
  }>;
};

const ABAS_VALIDAS = new Set<ClienteSegmento>([
  "todos",
  "melhores",
  "sumidos",
  "nao-voltaram",
]);

function resolveSegmento(aba?: string): ClienteSegmento {
  if (!aba || !ABAS_VALIDAS.has(aba as ClienteSegmento)) {
    return "todos";
  }

  return aba as ClienteSegmento;
}

function resolvePage(page?: string) {
  const parsed = Number.parseInt(page ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export default async function ClientesPage({
  params,
  searchParams,
}: ClientesPageProps) {
  const { tenant } = await params;
  const { aba, page, q, ficha, fichaAba } = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const clientesPath = resolveTenantHref(basePath, "/clientes");
  // Link antigo da barra lateral.
  if (ficha) {
    redirect(resolveTenantHref(basePath, `/clientes/${encodeURIComponent(ficha)}${fichaAba ? `?aba=${encodeURIComponent(fichaAba)}` : ""}`));
  }
  const nichoContext = await getUnidadeNichoContext(account.id);
  const v = vocabDe(nichoContext.nicho ?? account.nicho, nichoContext.subSegmento);

  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [totalClientes, clientesWelcome, journeyProgress, diagnostico] = await Promise.all([
    prisma.cliente.count({ where: scopeWhere }),
    prisma.cliente.findMany({
      where: scopeWhere,
      orderBy: { nome: "asc" },
      take: CLIENTES_WELCOME_GHOST_SLOTS,
      select: {
        id: true,
        nome: true,
        telefone: true,
        criadoPor: true,
      },
    }),
    getWelcomeJourneyProgress(account.id),
    getUnidadeDiagnostico(account.id, unidadeId),
  ]);

  // Barbearia vinda do diagnóstico: sem jornada, só empty state simples.
  if (diagnostico && totalClientes === 0) {
    return (
      <RegistroRapidoVazio
        titulo={v.clientes}
        context="clientes"
        tenantSlug={tenant}
        servicos={diagnostico.servicos}
        icone={<Users />}
        texto="Seus clientes aparecem aqui conforme você registrar atendimentos. O sistema mostra quem é fiel, quem sumiu e quem gasta mais."
        botao={null}
      />
    );
  }

  if (!diagnostico && shouldShowClientesWelcome(totalClientes)) {
    return (
      <main>
        <ClientesWelcomeExperience
          basePath={basePath}
          nicho={account.nicho}
          clientes={clientesWelcome}
          journeyProgress={journeyProgress}
        />
      </main>
    );
  }

  const segmento = resolveSegmento(aba);
  const busca = q?.trim() ?? "";
  const requestedPage = resolvePage(page);

  const listagem = await buscarClientesPaginados(account.id, {
    segmento,
    busca,
    page: requestedPage,
  });

  return (
    <main>
      <section>
        <PageHeader
          title={v.clientes}
          actions={
            <Button
              href={resolveTenantHref(basePath, "/clientes/novo")}
            >
              {v.novoCliente}
            </Button>
          }
        />

        <div>
          <ClientesView
            tenantSlug={tenant}
            basePath={basePath}
            clientesPath={clientesPath}
            segmento={segmento}
            busca={busca}
            page={listagem.page}
            totalPages={listagem.totalPages}
            totalItems={listagem.totalItems}
            clientes={listagem.clientes}
            nicho={nichoContext.nicho ?? account.nicho}
            diasSumido={diasClienteSumido(nichoContext.nicho ?? account.nicho, nichoContext.subSegmento)}
          />
        </div>
      </section>
    </main>
  );
}
