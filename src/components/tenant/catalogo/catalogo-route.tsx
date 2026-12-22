import type { CatalogoTab } from "@/components/tenant/catalogo/catalogo-tabs";
import { CatalogoTabs } from "@/components/tenant/catalogo/catalogo-tabs";
import { PortfolioCatalogoClient } from "@/components/tenant/portfolio/portfolio-catalogo-client";
import { CatalogoWelcomeExperience } from "@/components/tenant/catalogo/catalogo-welcome";
import { PacotesWelcomeClient } from "@/components/tenant/catalogo/pacotes-welcome-client";
import { ProdutosWelcomeClient } from "@/components/tenant/catalogo/produtos-welcome-client";
import {
  ModuloVazioBloco,
  ModuloVazioLink,
} from "@/components/tenant/modulo-vazio";
import { PlanosPage } from "@/components/tenant/planos/planos-page";
import { ProdutosPage } from "@/components/tenant/produtos/produtos-page";
import { ServicosTable } from "@/components/tenant/servicos-table";
import { ServicosWelcomeExperience } from "@/components/tenant/servicos-welcome-experience";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { requireTenantUser } from "@/lib/auth-guards";
import type { NichoValue } from "@/lib/nicho";
import { isNichoEstetica, isNichoValue } from "@/lib/nicho";
import { rotuloNovoServico, vocabDe } from "@/lib/nicho-vocabulario";
import { shouldShowPlanosWelcome } from "@/lib/planos-welcome-config";
import { modulosEfetivos, type ModuloId } from "@/lib/modulos-unidade";
import { prisma } from "@/lib/prisma";
import { shouldShowProdutosWelcome } from "@/lib/produtos-welcome-config";
import { shouldShowServicosWelcome } from "@/lib/servicos-welcome-config";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getWelcomeJourneyProgress } from "@/lib/welcome-journey-progress";
import { buildScopeWhere, resolveDisplayUnidade, resolveQueryScope } from "@/lib/unidade-scope";
import { isUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { headers } from "next/headers";
import type { Session } from "next-auth";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Package, Repeat } from "lucide-react";

const TABS_VALIDAS = new Set<CatalogoTab>([
  "servicos",
  "pacotes",
  "produtos",
  "portfolio",
]);

function resolveTab(raw?: string, mostrarPortfolio = false): CatalogoTab {
  if (raw === "portfolio" && !mostrarPortfolio) return "servicos";
  if (raw && TABS_VALIDAS.has(raw as CatalogoTab)) return raw as CatalogoTab;
  return "servicos";
}

/**
 * Serviços (/catalogo) e Clube (/clube) dividem esta tela: o Clube é a antiga
 * aba Pacotes, com endereço e item de menu próprios.
 */
export async function CatalogoRoute({
  tenant,
  tab: tabRaw,
  clube = false,
}: {
  tenant: string;
  tab?: string;
  clube?: boolean;
}) {
  const { account, session } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(
    tenant,
    headersList,
    headersList.get("host"),
  );

  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const unidade = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id },
        select: {
          subSegmento: true,
          nicho: true,
          modoOperacao: true,
          modulosAtivos: true,
        },
      })
    : null;
  const nicho: NichoValue = isNichoValue(unidade?.nicho)
    ? unidade.nicho
    : isNichoValue(account.nicho)
      ? account.nicho
      : "BARBEARIA";
  const subSegmento = unidade?.subSegmento ?? null;
  // Com módulos: Produtos e Pacotes só aparecem com o módulo ligado
  // (barbearia: "produtos"/"planos"; pet shop e estética: "produtos"/"pacotes").
  const modulos = unidade ? modulosEfetivos(unidade) : null;
  const moduloLigado = (id: string) => !modulos || modulos.includes(id as ModuloId);
  const isPet = unidade?.nicho === "PETSHOP";
  const mostrarProdutos = moduloLigado("produtos");
  const mostrarPacotes = moduloLigado(
    isPet || unidade?.nicho === "ESTETICA" ? "pacotes" : "planos",
  );
  const mostrarPortfolio = isNichoEstetica(nicho);

  const [totalServicos, totalPlanos, totalProdutos, diagnostico] =
    await Promise.all([
      prisma.servico.count({ where: scopeWhere }),
      prisma.plano.count({ where: scopeWhere }),
      mostrarProdutos
        ? prisma.produto.count({ where: scopeWhere })
        : Promise.resolve(0),
      isUnidadeDiagnostico(account.id, unidadeId),
    ]);
  const catalogoVazio =
    totalServicos === 0 && totalPlanos === 0 && totalProdutos === 0;

  // Endereço antigo do Clube: /catalogo?tab=pacotes vira /clube.
  if (!clube && tabRaw === "pacotes") {
    redirect(resolveTenantHref(basePath, "/clube"));
  }
  const tabPedida = clube ? "pacotes" : resolveTab(tabRaw, mostrarPortfolio);
  if (
    (tabPedida === "produtos" && !mostrarProdutos) ||
    (tabPedida === "pacotes" && !mostrarPacotes)
  ) {
    redirect(resolveTenantHref(basePath, "/catalogo?tab=servicos"));
  }
  const tabEfetiva = tabPedida;
  // Conta vinda do diagnóstico: sem jornada/welcome, cada aba mostra empty state simples.
  const mostrarWelcome =
    !diagnostico && catalogoVazio && tabEfetiva !== "portfolio";

  const vocab = vocabDe(nicho, subSegmento);
  // Clube (antiga aba Pacotes) é item próprio do menu: página sem as abas de
  // Serviços.
  const isClube = tabEfetiva === "pacotes";
  const mostrarAcaoNovoServico =
    !mostrarWelcome &&
    tabEfetiva === "servicos" &&
    (diagnostico || !shouldShowServicosWelcome(totalServicos));

  const cabecalho = (
    <PageHeader
      title={isClube ? "Clube" : "Serviços"}
      actions={
        mostrarAcaoNovoServico ? (
          <Button href={resolveTenantHref(basePath, "/catalogo/servicos/novo")}>
            {rotuloNovoServico(vocab)}
          </Button>
        ) : tabEfetiva === "produtos" && !mostrarWelcome ? (
          <Button href={resolveTenantHref(basePath, "/catalogo/produtos/novo")}>
            Novo produto
          </Button>
        ) : null
      }
      tabs={
        isClube ? null : (
          <CatalogoTabs
            basePath={basePath}
            tabAtiva={tabEfetiva}
            mostrarProdutos={mostrarProdutos}
            mostrarPortfolio={mostrarPortfolio}
            servicosLabel={vocab.servicos}
          />
        )
      }
      className="mb-6"
    />
  );

  return (
    <main>
      <section>
        {/* Clube com planos: o cabeçalho (com abas e ações) vem da PlanosPage. */}
        {isClube && !mostrarWelcome ? null : cabecalho}

        {mostrarWelcome ? (
          <CatalogoWelcomeExperience
            basePath={basePath}
            nicho={nicho}
            subSegmento={subSegmento}
          />
        ) : (
          <>
            {tabEfetiva === "servicos" ? (
              <ServicosTabContent
                session={session}
                tenant={tenant}
                accountId={account.id}
                nicho={nicho}
                basePath={basePath}
                scopeWhere={scopeWhere}
                diagnostico={diagnostico}
              />
            ) : null}

            {isClube ? (
              <PacotesTabContent
                session={session}
                accountId={account.id}
                cabecalho={cabecalho}
                tenant={tenant}

                nicho={nicho}
                basePath={basePath}
                scopeWhere={scopeWhere}
                diagnostico={diagnostico}
              />
            ) : null}

            {tabEfetiva === "produtos" ? (
              <ProdutosTabContent
                tenant={tenant}

                nicho={nicho}
                basePath={basePath}
                scopeWhere={scopeWhere}
                diagnostico={diagnostico}
              />
            ) : null}

            {tabEfetiva === "portfolio" && mostrarPortfolio ? (
              <PortfolioCatalogoClient
                tenantSlug={tenant}
                servicosLabel={vocab.servicos}
              />
            ) : null}
          </>
        )}
      </section>
    </main>
  );
}

async function ServicosTabContent({
  tenant,
  accountId,
  nicho,
  basePath,
  scopeWhere,
  diagnostico,
}: {
  session: Session | null;
  tenant: string;
  accountId: string;
  nicho: NichoValue;
  basePath: string;
  scopeWhere: ReturnType<typeof buildScopeWhere>;
  diagnostico: boolean;
}) {
  const [servicos, journeyProgress] = await Promise.all([
    prisma.servico.findMany({
      where: scopeWhere,
      orderBy: { nome: "asc" },
    }),
    getWelcomeJourneyProgress(accountId),
  ]);

  const servicosMapeados = servicos.map((servico) => ({
    id: servico.id,
    nome: servico.nome,
    descricao: servico.descricao,
    categoria: servico.categoria,
    iconeSlug: servico.iconeSlug,
    imagemUrl: servico.imagemUrl,
    duracaoMinutos: servico.duracaoMinutos,
    tipo: servico.tipo,
    preco: servico.preco.toString(),
    ativo: servico.ativo,
  }));

  if (!diagnostico && shouldShowServicosWelcome(servicos.length)) {
    return (
      <ServicosWelcomeExperience
        basePath={basePath}
        nicho={nicho}
        servicos={servicosMapeados}
        journeyProgress={journeyProgress}
      />
    );
  }

  return (
    <ServicosTable
      tenantSlug={tenant}
      basePath={basePath}
      servicos={servicosMapeados}
    />
  );
}

async function PacotesTabContent({
  cabecalho,
  tenant,
  nicho,
  basePath,
  scopeWhere,
  diagnostico,
  accountId,
}: {
  session: Session | null;
  accountId: string;
  cabecalho: ReactNode;
  tenant: string;
  nicho: NichoValue;
  basePath: string;
  scopeWhere: ReturnType<typeof buildScopeWhere>;
  diagnostico: boolean;
}) {
  const totalPlanos = await prisma.plano.count({ where: scopeWhere });
  const showWelcome = shouldShowPlanosWelcome(totalPlanos);

  if (showWelcome && diagnostico) {
    return (
      <>
        {cabecalho}
        <ModuloVazioBloco
          icone={<Repeat />}
          titulo="Clube"
          texto="Crie planos mensais (ex: 4 cortes por R$120). Seus clientes assinam e você garante receita fixa todo mês."
        >
          <ModuloVazioLink
            href={resolveTenantHref(basePath, "/catalogo/pacotes/novo")}
          >
            Novo plano do clube
          </ModuloVazioLink>
        </ModuloVazioBloco>
      </>
    );
  }

  if (showWelcome) {
    return (
      <>
        {cabecalho}
        <PacotesWelcomeClient
          tenantSlug={tenant}
          nicho={nicho}
          basePath={basePath}
        />
      </>
    );
  }

  return (
    <PlanosPage
      tenantSlug={tenant}
      basePath={basePath}
    />
  );
}

async function ProdutosTabContent({
  tenant,
  nicho,
  basePath,
  scopeWhere,
  diagnostico,
}: {
  tenant: string;
  nicho: NichoValue;
  basePath: string;
  scopeWhere: ReturnType<typeof buildScopeWhere>;
  diagnostico: boolean;
}) {
  const totalProdutos = await prisma.produto.count({ where: scopeWhere });
  const showWelcome = shouldShowProdutosWelcome(totalProdutos);

  if (showWelcome && diagnostico) {
    return (
      <div>
        <ModuloVazioBloco
          icone={<Package />}
          titulo="Produtos"
          texto="Cadastre pomadas, ceras, shampoos. Quando registrar um atendimento, pode adicionar produto junto — receita extra no mesmo corte."
        >
          <ModuloVazioLink
            href={resolveTenantHref(basePath, "/catalogo/produtos/novo")}
          >
            Cadastrar primeiro produto
          </ModuloVazioLink>
        </ModuloVazioBloco>
      </div>
    );
  }

  if (showWelcome) {
    return (
      <ProdutosWelcomeClient
        tenantSlug={tenant}
        nicho={nicho}
        basePath={basePath}
      />
    );
  }

  return (
    <ProdutosPage
      tenantSlug={tenant}
      basePath={basePath}
    />
  );
}
