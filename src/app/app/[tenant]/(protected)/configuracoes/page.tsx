import { lerAutomaticas } from "@/lib/conversas/automaticas-config";
import { grupoDaAba } from "@/lib/configuracoes-grupos";
import { NegocioProntoCard } from "@/components/tenant/negocio-pronto-card";
import { getNegocioPronto } from "@/lib/negocio-pronto";
import { getResultadoMesProfissionais } from "@/lib/profissionais-mes";
import { buildTenantOrigin } from "@/lib/tenant";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { headers } from "next/headers";
import { ConfiguracoesView } from "@/components/tenant/configuracoes-view";
import { requireTenantUser } from "@/lib/auth-guards";
import { modulosComGif } from "@/lib/modulos-gif";
import { modulosEfetivos } from "@/lib/modulos-unidade";
import { formatarData, formatarDataHora } from "@/lib/format";
import { getInstitutionalPrecosUrl } from "@/lib/institutional-urls";
import { getHorarioConfig } from "@/lib/horario-config";
import { parsePerguntasAnamnese } from "@/lib/anamnese-tipos";
import { seedDocumentosEstetica } from "@/lib/estetica-documentos";
import { isNichoEstetica, isNichoPetshop, isNichoValue } from "@/lib/nicho";
import {
  paletasComStatus,
  temasComStatus,
} from "@/lib/pacotes-acesso";
import {
  getHorariosFuncionamento,
  getSobrePadrao,
  getTenantSiteConfig,
} from "@/lib/tenant-site-config";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import { listarGaleriaNichoPorSegmento } from "@/lib/galeria";
import type { AccountStatus } from "@/generated/prisma/client";

type ConfiguracoesPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ aba?: string; tab?: string }>;
};

const STATUS_CONTA_LABELS: Record<AccountStatus, string> = {
  TRIAL: "Trial",
  ATIVO: "Ativo",
  VENCIDO: "Vencido",
  CANCELADO: "Cancelado",
};

function calcularDiasRestantesTrial(trialExpiraEm: Date | null) {
  if (!trialExpiraEm) {
    return null;
  }

  const diff = trialExpiraEm.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default async function ConfiguracoesPage({
  params,
  searchParams,
}: ConfiguracoesPageProps) {
  const { tenant } = await params;
  const { aba, tab } = await searchParams;
  const abaBruta = aba ?? tab;
  const { account, session } = await requireTenantUser(tenant);

  const unidadeId = await getUnidadeIdForCreate(account.id);
  const unidade = unidadeId
    ? await prisma.unidade.findUnique({
        where: { id: unidadeId },
        select: {
          nome: true,
          tipoJuridico: true,
          cnpj: true,
          cpfProprietario: true,
          nomeProprietario: true,
          regimeTributario: true,
          nicho: true,
          subSegmento: true,
          modoOperacao: true,
          modulosAtivos: true,
          vagasHospedagem: true,
          vagasCreche: true,
        },
      })
    : null;

  const modulosDaUnidade = unidade ? modulosEfetivos(unidade) : null;

  const anoAtual = new Date().getFullYear();
  const anosFiscais = [anoAtual - 2, anoAtual - 1, anoAtual, anoAtual + 1];

  const [siteConfig, horarios, horarioConfig, subscription, usuario, parametrosFiscais, temasStatus, paletasStatus, faqs] =
    await Promise.all([
    getTenantSiteConfig(account.id),
    getHorariosFuncionamento(account.id),
    getHorarioConfig(account.id),
    prisma.subscription.findFirst({
      where: { accountId: account.id, status: "ATIVA" },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        nome: true,
        sobrenome: true,
        email: true,
        telefone: true,
        fotoPerfil: true,
        ultimoLogin: true,
        notificacoesEmail: true,
      },
    }),
    unidadeId
      ? prisma.parametroFiscal.findMany({
          where: {
            unidadeId,
            ano: { in: anosFiscais },
          },
          select: {
            ano: true,
            valores: true,
          },
        })
      : Promise.resolve([]),
    temasComStatus(account.id, unidade?.nicho),
    paletasComStatus(account.id),
    prisma.faqNegocio.findMany({
      where: {
        accountId: account.id,
        ...(unidadeId
          ? { OR: [{ unidadeId }, { unidadeId: null }] }
          : {}),
      },
      orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
      select: {
        id: true,
        pergunta: true,
        resposta: true,
        ordem: true,
        ativo: true,
      },
    }),
  ]);

  const parametrosFiscaisPorAno = Object.fromEntries(
    parametrosFiscais.map((item) => [
      String(item.ano),
      item.valores as Record<string, number>,
    ]),
  );

  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const siteUrl = buildTenantOrigin(tenant, headersList.get("host"));
  const [negocioPronto, resultadoMes] = await Promise.all([
    unidadeId ? getNegocioPronto(unidadeId) : null,
    getResultadoMesProfissionais(account.id),
  ]);

  const isEstetica = isNichoEstetica(unidade?.nicho);
  if (isEstetica) {
    await seedDocumentosEstetica(
      prisma,
      account.id,
      "ESTETICA",
      unidade?.subSegmento ?? null,
    );
  }
  const [anamneseTemplates, termoTemplates] = isEstetica
    ? await Promise.all([
        prisma.anamneseTemplate.findMany({
          where: { accountId: account.id },
          orderBy: [{ ativo: "desc" }, { nome: "asc" }],
          select: { id: true, nome: true, ativo: true, perguntas: true },
        }),
        prisma.termoTemplate.findMany({
          where: { accountId: account.id },
          orderBy: [{ ativo: "desc" }, { titulo: "asc" }],
          select: { id: true, titulo: true, conteudo: true, ativo: true },
        }),
      ])
    : [[], []];

  return (
    <main>
      <section>
        <div>
          <ConfiguracoesView
            titulo="Configurações"
            tenantSlug={tenant}
            precosUrl={getInstitutionalPrecosUrl()}
            initialAba={grupoDaAba(abaBruta)}
            basePath={basePath}
            topo={
              negocioPronto ? (
                <NegocioProntoCard tenantSlug={tenant} dados={negocioPronto} siteUrl={siteUrl} sempre />
              ) : null
            }
            profissionais={(negocioPronto?.profissionais ?? []).map((p) => ({ value: p.id, label: p.nome }))}
            comissoes={negocioPronto ?? undefined}
            comissoesMes={Object.fromEntries(resultadoMes)}
            modulos={
              modulosDaUnidade
                ? {
                    modoOperacao: unidade?.modoOperacao ?? null,
                    ativos: modulosDaUnidade,
                    gifs: modulosComGif(unidade?.nicho),
                  }
                : null
            }
            vagas={
              unidade?.subSegmento === "HOTEL_CRECHE" ||
              modulosDaUnidade?.includes("hospedagem")
                ? { hospedagem: unidade!.vagasHospedagem, creche: unidade!.vagasCreche }
                : null
            }
            negocio={{
              nome: unidade?.nome ?? account.nome,
              sobre: siteConfig.sobre ?? getSobrePadrao(unidade?.nome ?? account.nome, unidade?.nicho),
              fraseManifesto: siteConfig.fraseManifesto,
              endereco: siteConfig.endereco,
              cep: siteConfig.cep,
              logradouro: siteConfig.logradouro,
              numero: siteConfig.numero,
              complemento: siteConfig.complemento,
              bairro: siteConfig.bairro,
              cidade: siteConfig.cidade,
              estado: siteConfig.estado,
              latitude: siteConfig.latitude,
              longitude: siteConfig.longitude,
              enderecoFormatado: siteConfig.enderecoFormatado,
              telefone: siteConfig.telefone,
              instagram: siteConfig.instagram,
              facebook: siteConfig.facebook,
              tiktok: siteConfig.tiktok,
              youtube: siteConfig.youtube,
              siteUrl: siteConfig.siteUrl,
              logo: siteConfig.logo,
              fotoCapa: siteConfig.fotoCapa,
              fotosHero: siteConfig.fotosHero,
              galeriaFotosPublicas: siteConfig.galeriaFotosPublicas,
              galeriaFotos: (
                await listarGaleriaNichoPorSegmento(
                  isNichoValue(unidade?.nicho ?? account.nicho)
                    ? (unidade?.nicho ?? account.nicho)
                    : "BARBEARIA",
                )
              ).map((foto) => ({
                id: foto.id,
                url: foto.url,
              })),
              efeitoTransicao: siteConfig.efeitoTransicao,
              tempoTransicaoSegundos: siteConfig.tempoTransicaoSegundos,
              efeitoFotoViva: siteConfig.efeitoFotoViva,
              efeitoFotoVivaAtivo: siteConfig.efeitoFotoVivaAtivo,
              temaSlug: siteConfig.temaSlug,
              paletaSlug: siteConfig.paletaSlug,
              corAccent: siteConfig.corAccent,
              temasStatus,
              paletasStatus,
              mostrarProfissionais: siteConfig.mostrarProfissionais,
              mostrarServicos: siteConfig.mostrarServicos,
              mostrarAvaliacoes: siteConfig.mostrarAvaliacoes,
              mostrarEndereco: siteConfig.mostrarEndereco,
              mostrarTelefone: siteConfig.mostrarTelefone,
              mostrarWhatsapp: siteConfig.mostrarWhatsapp,
              mostrarRedesSociais: siteConfig.mostrarRedesSociais,
              tipoJuridico: unidade?.tipoJuridico ?? null,
              cnpj: unidade?.cnpj ?? null,
              cpfProprietario: unidade?.cpfProprietario ?? null,
              nomeProprietario: unidade?.nomeProprietario ?? null,
              regimeTributario: unidade?.regimeTributario ?? null,
              parametrosFiscaisPorAno,
              anoFiscalPadrao: anoAtual,
            }}
            horarios={horarios}
            horarioConfig={horarioConfig}
            isPetshop={isNichoPetshop(unidade?.nicho)}
            nicho={unidade?.nicho}
            subSegmento={unidade?.subSegmento ?? null}
            whatsapp={{
              confirmar: siteConfig.whatsappConfirmarTemplate,
              cancelar: siteConfig.whatsappCancelarTemplate,
              remarcar: siteConfig.whatsappRemarcarTemplate,
              automaticas: await lerAutomaticas(unidadeId),
              conexao: {
                conectado: siteConfig.whatsappConectado,
                numero: siteConfig.whatsappNumero,
                conectadoEm: siteConfig.whatsappConectadoEm?.toISOString() ?? null,
              },
            }}
            plano={{
              statusConta: account.status,
              statusContaLabel: STATUS_CONTA_LABELS[account.status],
              trialExpiraEm: account.trialExpiraEm
                ? formatarData(account.trialExpiraEm)
                : null,
              diasRestantesTrial: calcularDiasRestantesTrial(account.trialExpiraEm),
              planoNome: subscription?.plan.nome ?? null,
              planoPreco: subscription?.plan.preco.toString() ?? null,
              subscriptionStatus: subscription?.status ?? null,
            }}
            conta={{
              nome: usuario?.nome ?? session.user.name ?? "",
              sobrenome: usuario?.sobrenome ?? null,
              email: usuario?.email ?? session.user.email ?? "",
              telefone: usuario?.telefone ?? null,
              fotoPerfil: usuario?.fotoPerfil ?? null,
              ultimoLogin: usuario?.ultimoLogin
                ? formatarDataHora(usuario.ultimoLogin)
                : null,
              notificacoesEmail: usuario?.notificacoesEmail ?? true,
            }}
            faqs={faqs}
            anamneseTemplates={anamneseTemplates.map((item) => ({
              id: item.id,
              nome: item.nome,
              ativo: item.ativo,
              perguntas: parsePerguntasAnamnese(item.perguntas),
            }))}
            termoTemplates={termoTemplates}
          />
        </div>
      </section>
    </main>
  );
}
