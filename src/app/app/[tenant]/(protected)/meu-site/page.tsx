import { MeuSiteEditor } from "@/components/tenant/meu-site/meu-site-editor";
import { requireTenantUser } from "@/lib/auth-guards";
import {
  estadoContaCanonico,
  mensagemDominioSeProvisorio,
} from "@/lib/estado-conta-canonico";
import { carregarContextoFlagsCanonico } from "@/lib/estado-conta-canonico-server";
import { listarGaleriaNichoPorSegmento } from "@/lib/galeria";
import { getInstitutionalDashboardUrl } from "@/lib/institutional-urls";
import { modulosEfetivos } from "@/lib/modulos-unidade";
import { isNichoValue } from "@/lib/nicho";
import { vocabDe } from "@/lib/nicho-vocabulario";
import {
  contaTemDominioProprio,
  getCapacidadeDominios,
  paletasComStatus,
  temasComStatus,
} from "@/lib/pacotes-acesso";
import { nomesPlanosComDominioProprio } from "@/lib/pacotes-elegibilidade-server";
import { prisma } from "@/lib/prisma";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { getTenantSiteConfig } from "@/lib/tenant-site-config";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

type MeuSitePageProps = {
  params: Promise<{ tenant: string }>;
};

/** "Coloque uma foto da sua barbearia (pet shop / espaço)". */
const FOTO_DO_NEGOCIO: Record<string, string> = {
  BARBEARIA: "da sua barbearia",
  PETSHOP: "do seu pet shop",
  ESTETICA: "do seu espaço",
};

/**
 * Meu Site: editor em tela dividida — seções do site à esquerda, prévia ao
 * vivo à direita, salvamento automático. Antes da primeira escolha do painel
 * (barbearia sem modo de operação), volta pro painel.
 */
export default async function MeuSitePage({ params }: MeuSitePageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const { unidadeId } = await resolveQueryScope(account.id);
  const unidade = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id },
        select: {
          nome: true,
          nicho: true,
          subSegmento: true,
          modoOperacao: true,
          modulosAtivos: true,
          subdominio: { select: { slug: true } },
        },
      })
    : null;

  if (!unidade || ((unidade.nicho ?? account.nicho) === "BARBEARIA" && !unidade.modoOperacao)) {
    redirect(resolveTenantHref(basePath, "/painel"));
  }

  const nicho = isNichoValue(unidade.nicho ?? account.nicho)
    ? (unidade.nicho ?? account.nicho)
    : "BARBEARIA";

  const [
    siteConfig,
    temasStatus,
    paletasStatus,
    galeria,
    subscriptions,
    flagsCtx,
    capacidadeDominio,
    temDominioEfetivo,
    planosComDominio,
  ] = await Promise.all([
    getTenantSiteConfig(account.id),
    temasComStatus(account.id, unidade.nicho),
    paletasComStatus(account.id),
    listarGaleriaNichoPorSegmento(nicho),
    prisma.subscription.findMany({
      where: { accountId: account.id },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 50,
    }),
    carregarContextoFlagsCanonico(account.id),
    getCapacidadeDominios(account.id),
    contaTemDominioProprio(account.id),
    nomesPlanosComDominioProprio(),
  ]);

  // Domínio próprio: mesmas regras da aba de domínio do painel da conta.
  const estado = estadoContaCanonico(
    { status: account.status, trialExpiraEm: account.trialExpiraEm },
    subscriptions,
    undefined,
    flagsCtx,
  );
  const planoIncluiDominio = Boolean(
    subscriptions[0]?.plan.temDominioCustom ?? capacidadeDominio.planoIncluiDominio,
  );
  const mensagemBloqueio =
    mensagemDominioSeProvisorio(estado.estado) && planoIncluiDominio
      ? mensagemDominioSeProvisorio(estado.estado)
      : null;
  const temDominioProprio =
    estado.temAcessoDominio ||
    (temDominioEfetivo && estado.estado === "ATIVO" && estado.temAcessoGeral);

  const v = vocabDe(nicho, unidade.subSegmento);
  const modulos = modulosEfetivos(unidade) ?? ["produtos", "planos"];
  const slug = unidade.subdominio?.slug ?? tenant;

  return (
    <main>
      <MeuSiteEditor
        tenantSlug={tenant}
        nicho={unidade.nicho}
        negocioNome={FOTO_DO_NEGOCIO[nicho] ?? "do seu negócio"}
        frasePadrao={v.fraseManifestoPadrao}
        modulosAtivos={modulos}
        // Prévia na unidade ativa (contas com várias unidades abrem o seletor).
        siteHref={`${resolveTenantHref(basePath, "/")}?unidade=${unidadeId}`}
        inicial={{
          nome: unidade.nome ?? account.nome,
          fraseManifesto: siteConfig.fraseManifesto ?? "",
          sobre: siteConfig.sobre ?? "",
          logo: siteConfig.logo,
          fotosHero:
            siteConfig.fotosHero.length > 0
              ? siteConfig.fotosHero
              : siteConfig.fotoCapa
                ? [siteConfig.fotoCapa]
                : [],
          galeriaFotosPublicas: siteConfig.galeriaFotosPublicas,
          efeitoTransicao: siteConfig.efeitoTransicao,
          tempoTransicaoSegundos: siteConfig.tempoTransicaoSegundos,
          efeitoFotoViva: siteConfig.efeitoFotoViva,
          efeitoFotoVivaAtivo: siteConfig.efeitoFotoVivaAtivo,
          temaSlug: siteConfig.temaSlug,
          paletaSlug: siteConfig.paletaSlug,
          corAccent: siteConfig.corAccent,
          baseClara: siteConfig.baseClara,
          mostrarServicos: siteConfig.mostrarServicos,
          mostrarProfissionais: siteConfig.mostrarProfissionais,
          mostrarAvaliacoes: siteConfig.mostrarAvaliacoes,
          mostrarEndereco: siteConfig.mostrarEndereco,
          mostrarTelefone: siteConfig.mostrarTelefone,
          mostrarWhatsapp: siteConfig.mostrarWhatsapp,
          mostrarRedesSociais: siteConfig.mostrarRedesSociais,
          mostrarProdutos: siteConfig.mostrarProdutos,
          mostrarPlanos: siteConfig.mostrarPlanos,
        }}
        fotosExemplo={galeria.map((foto) => foto.url)}
        temasStatus={temasStatus}
        paletasStatus={paletasStatus}
        enderecoTexto={siteConfig.enderecoFormatado ?? siteConfig.endereco ?? null}
        links={{
          servicos: resolveTenantHref(basePath, "/catalogo"),
          equipe: resolveTenantHref(basePath, "/profissionais"),
          avaliacoes: resolveTenantHref(basePath, "/avaliacoes"),
          endereco: resolveTenantHref(basePath, "/configuracoes?aba=negocio"),
        }}
        dominio={{
          slug,
          temDominioProprio,
          mensagemBloqueio,
          planosComDominio,
          capacidade: {
            dominiosUsados: capacidadeDominio.dominiosUsados,
            dominiosDisponiveis: capacidadeDominio.dominiosDisponiveis,
            tetoCompra: capacidadeDominio.tetoCompra,
          },
          pacotesUrl: `${getInstitutionalDashboardUrl()}?aba=pacotes&tipo=DOMINIO`,
        }}
      />
    </main>
  );
}
