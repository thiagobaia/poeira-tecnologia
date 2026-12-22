import { BarbeariaPublicPage } from "@/components/tenant-public/barbearia-public-page";
import { PreviaAoVivo } from "@/components/tenant-public/previa-ao-vivo";
import { DicaSiteDono } from "@/components/tenant-public/dica-site-dono";
import { UnidadeSeletorPublic } from "@/components/tenant-public/unidade-seletor-public";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  resolveDisplayUnidade,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { tituloPaginaPublica } from "@/lib/nicho";
import { UNIDADE_COOKIE_NAME } from "@/lib/unidade-cookie";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { listarGaleriaUrlsPorNicho } from "@/lib/galeria";
import { listarItensPortfolioPublicos } from "@/lib/portfolio-public";
import {
  getHorariosFuncionamento,
  getSobrePadrao,
  getTenantSiteConfig,
  sobrePublicoDoNicho,
} from "@/lib/tenant-site-config";
import {
  formatarHorarioFuncionamento,
  montarFuncionamentoPublico,
} from "@/lib/horario-funcionamento";
import { getNichoLabel, isNichoValue } from "@/lib/nicho";
import { formatarMoeda } from "@/lib/format";
import {
  resolveClassicoPaleta,
  resolvePaletaSlug,
  resolveTemaSlug,
} from "@/lib/tenant-site-themes";
import { calcEmPromocao, calcPrecoAtual } from "@/lib/produtos-helpers";
import {
  getTenantLoginPath,
  getTenantPainelPath,
  resolveTenantAccount,
} from "@/lib/tenant-auth";
import { isUploadPathForSubdir, resolveUploadDiskPath } from "@/lib/uploads";
import type { Metadata } from "next";
import path from "node:path";
import sharp from "sharp";
import { cookies, headers } from "next/headers";

const DIA_SCHEMA = {
  SEG: "Monday",
  TER: "Tuesday",
  QUA: "Wednesday",
  QUI: "Thursday",
  SEX: "Friday",
  SAB: "Saturday",
  DOM: "Sunday",
} as const;

/** Largura em px de uma imagem servida pelo próprio site; null se não der pra ler. */
async function larguraImagemLocal(url: string): Promise<number | null> {
  if (!url.startsWith("/")) return null;
  const caminho =
    resolveUploadDiskPath(url) ?? path.join(process.cwd(), "public", url.split("?")[0]);
  try {
    const meta = await sharp(caminho).metadata();
    return meta.width ?? null;
  } catch {
    return null;
  }
}

export type TenantRouteProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{
    unidade?: string;
    "boas-vindas"?: string;
    origem?: string;
    /** Prévia do editor de aparência (só vale com o dono logado). */
    previa?: string;
    paleta?: string;
    cor?: string;
    base?: string;
  }>;
};

/** schema.org do nicho; Clássico usa para o JSON-LD. */
function tipoSchemaDoNicho(nicho: string | null | undefined) {
  switch (nicho) {
    case "BARBEARIA":
      return "BarberShop";
    case "ESTETICA":
      return "BeautySalon";
    case "PETSHOP":
      return "PetStore";
    case "ACADEMIA":
      return "ExerciseGym";
    default:
      return "LocalBusiness";
  }
}

function nichoLabel(nicho: string | null | undefined) {
  return isNichoValue(nicho) ? getNichoLabel(nicho) : "Barbearia";
}

function origemDoHost(host: string | null) {
  if (!host) return null;
  const protocolo = host.startsWith("localhost") || host.includes(".localhost") ? "http" : "https";
  return `${protocolo}://${host}`;
}

/** Metadata do Clássico: "Nome · Barbearia em Cidade · Agende online". */
async function metadataClassico(
  unidade: { id: string; nome: string; nicho: string | null; cidade: string | null },
  fotoTopo: string | null,
): Promise<Metadata> {
  const host = (await headers()).get("host");
  const origem = origemDoHost(host);
  const label = nichoLabel(unidade.nicho);
  const title = unidade.cidade
    ? `${unidade.nome} · ${label} em ${unidade.cidade} · Agende online`
    : `${unidade.nome} · ${label} · Agende online`;
  const servicos = await prisma.servico.findMany({
    where: { unidadeId: unidade.id, ativo: true },
    orderBy: [{ categoria: "asc" }, { nome: "asc" }],
    take: 4,
    select: { nome: true, preco: true },
  });
  const listaServicos = servicos
    .map((sv) => `${sv.nome} ${formatarMoeda(sv.preco.toString()).replace(/,00$/, "")}`)
    .join(", ");
  const description = [
    `Agende online em ${unidade.nome}${unidade.cidade ? `, ${unidade.cidade}` : ""}.`,
    listaServicos ? `${listaServicos}.` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    title: { absolute: title },
    description,
    alternates: origem ? { canonical: `${origem}/` } : undefined,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "pt_BR",
      ...(origem ? { url: `${origem}/` } : {}),
      ...(fotoTopo && origem
        ? { images: [{ url: new URL(fotoTopo, origem).toString() }] }
        : {}),
    },
  };
}

/** Demo do contato frio: fora do Google (noindex) até virar conta de verdade. */
export async function gerarMetadataTenant(props: TenantRouteProps): Promise<Metadata> {
  const metadata = await gerarMetadataTenantBase(props);
  const { tenant } = await props.params;
  const account = await resolveTenantAccount(tenant);
  return account.isDemo ? { ...metadata, robots: { index: false, follow: false } } : metadata;
}

async function gerarMetadataTenantBase({
  params,
  searchParams,
}: TenantRouteProps): Promise<Metadata> {
  const { tenant } = await params;
  const { unidade: unidadeIdParam } = await searchParams;
  const account = await resolveTenantAccount(tenant);
  const unidadeDoSlug = await prisma.unidade.findFirst({
    where: {
      accountId: account.id,
      ativa: true,
      subdominio: { slug: tenant },
    },
    select: {
      id: true,
      nome: true,
      nicho: true,
      subSegmento: true,
      cidade: true,
      tenantSiteConfigs: { select: { temaSlug: true, fotoCapa: true, fotosHero: true } },
    },
  });
  if (unidadeDoSlug && !unidadeIdParam) {
    const configConta = unidadeDoSlug.tenantSiteConfigs
      ? null
      : await getTenantSiteConfig(account.id);
    const tema = resolveTemaSlug(
      unidadeDoSlug.tenantSiteConfigs?.temaSlug ?? configConta?.temaSlug,
      unidadeDoSlug.nicho,
    );
    if (tema === "classico") {
      const fotoCapa = unidadeDoSlug.tenantSiteConfigs?.fotoCapa ?? configConta?.fotoCapa;
      const fotosHero = unidadeDoSlug.tenantSiteConfigs?.fotosHero ?? configConta?.fotosHero ?? [];
      return metadataClassico(
        unidadeDoSlug,
        fotoCapa?.trim() || fotosHero.find((u) => u.trim()) || null,
      );
    }
  }
  const fallback = {
    nome: unidadeDoSlug?.nome ?? account.nome,
    nicho: unidadeDoSlug?.nicho ?? account.nicho,
    subSegmento: unidadeDoSlug?.subSegmento ?? null,
  };
  const resolved = unidadeIdParam
    ? await resolveDisplayUnidade(account.id, fallback, unidadeIdParam)
    : fallback;
  const title = tituloPaginaPublica(
    resolved.nome,
    resolved.nicho,
    resolved.subSegmento,
  );

  return {
    title,
    description:
      resolved.nicho && resolved.nicho !== "BARBEARIA"
        ? sobrePublicoDoNicho(
            null,
            resolved.nome,
            resolved.nicho,
            resolved.subSegmento,
          )
        : `Conheça ${resolved.nome} — profissionais, serviços e informações.`,
  };
}

export async function PaginaPublicaTenant({
  params,
  searchParams,
  abrirAgendamento = false,
}: TenantRouteProps & { abrirAgendamento?: boolean }) {
  const { tenant } = await params;
  const busca = await searchParams;
  const { unidade: unidadeIdParam, "boas-vindas": boasVindasParam } = busca;
  const account = await resolveTenantAccount(tenant);
  const headersList = await headers();
  const host = headersList.get("host");

  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const cookieStore = await cookies();
  const cookieUnidadeId = cookieStore.get(UNIDADE_COOKIE_NAME)?.value ?? null;

  const todasUnidades = await prisma.unidade.findMany({
    where: { accountId: account.id, ativa: true },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      nome: true,
      nicho: true,
      subSegmento: true,
      principal: true,
      cidade: true,
      endereco: true,
      subdominio: { select: { id: true, slug: true } },
      tenantSiteConfigs: { select: { logo: true, corAccent: true } },
      dicaSitePublicoVistaEm: true,
      modoOperacao: true,
      modulosAtivos: true,
    },
  });

  const unidadesCompartilhadas = todasUnidades.filter(
    (u) => u.subdominio?.slug === tenant,
  );

  const temMultiplasUnidades = unidadesCompartilhadas.length > 1;

  let unidadeAtivaId: string | null = null;

  if (temMultiplasUnidades) {
    const unidadeId = unidadeIdParam || cookieUnidadeId;
    if (unidadeId) {
      const unidadeValida = unidadesCompartilhadas.find(
        (u) => u.id === unidadeId,
      );
      if (unidadeValida) unidadeAtivaId = unidadeValida.id;
    }
  } else {
    unidadeAtivaId = unidadesCompartilhadas[0]?.id ?? scopeId;
  }

  if (temMultiplasUnidades && !unidadeAtivaId) {
    const principalLocal =
      unidadesCompartilhadas.find((u) => u.principal) ?? unidadesCompartilhadas[0];
    return (
      <UnidadeSeletorPublic
        unidades={unidadesCompartilhadas.map((u) => ({
          id: u.id,
          nome: u.nome,
          nicho: u.nicho,
          cidade: u.cidade,
          endereco: u.endereco,
          principal: u.principal,
          logo: u.tenantSiteConfigs?.logo ?? null,
        }))}
        nomeRede={account.nome}
        logoUrl={principalLocal?.tenantSiteConfigs?.logo ?? null}
        corAccent={principalLocal?.tenantSiteConfigs?.corAccent ?? null}
      />
    );
  }

  const unidadeAtiva =
    (unidadeAtivaId
      ? todasUnidades.find((u) => u.id === unidadeAtivaId)
      : null) ?? null;

  const displayNome = unidadeAtiva?.nome ?? account.nome;
  const displayNicho = unidadeAtiva?.nicho ?? account.nicho;
  const displaySubSegmento = unidadeAtiva?.subSegmento ?? null;

  const scopeWhereFinal = unidadeAtivaId
    ? { unidadeId: unidadeAtivaId }
    : buildScopeWhere(scopeId, scopeType);

  const siteConfig = await getTenantSiteConfig(account.id);

  const siteConfigUnidade = unidadeAtivaId
    ? await prisma.tenantSiteConfig.findUnique({
        where: { unidadeId: unidadeAtivaId },
      })
    : null;

  const siteConfigFinal = siteConfigUnidade
    ? {
        ...siteConfig,
        sobre: siteConfigUnidade.sobre,
        fraseManifesto: siteConfigUnidade.fraseManifesto,
        fotoCapa: siteConfigUnidade.fotoCapa,
        fotosHero: siteConfigUnidade.fotosHero ?? [],
        galeriaFotosPublicas: siteConfigUnidade.galeriaFotosPublicas ?? [],
        efeitoTransicao: siteConfigUnidade.efeitoTransicao,
        tempoTransicaoSegundos: siteConfigUnidade.tempoTransicaoSegundos,
        efeitoFotoViva: siteConfigUnidade.efeitoFotoViva,
        efeitoFotoVivaAtivo: siteConfigUnidade.efeitoFotoVivaAtivo,
        logo: siteConfigUnidade.logo,
        endereco: siteConfigUnidade.endereco,
        latitude: siteConfigUnidade.latitude,
        longitude: siteConfigUnidade.longitude,
        enderecoFormatado: siteConfigUnidade.enderecoFormatado,
        telefone: siteConfigUnidade.telefone,
        instagram: siteConfigUnidade.instagram,
        facebook: siteConfigUnidade.facebook,
        tiktok: siteConfigUnidade.tiktok,
        youtube: siteConfigUnidade.youtube,
        siteUrl: siteConfigUnidade.siteUrl,
        temaSlug: resolveTemaSlug(siteConfigUnidade.temaSlug, displayNicho),
        paletaSlug: resolvePaletaSlug(siteConfigUnidade.paletaSlug),
        corAccent: siteConfigUnidade.corAccent,
        paletaClassico: resolveClassicoPaleta(siteConfigUnidade.paletaSlug).slug,
        baseClara: siteConfigUnidade.baseClara,
        bairro: siteConfigUnidade.bairro,
        cidade: siteConfigUnidade.cidade,
        mostrarProfissionais: siteConfigUnidade.mostrarProfissionais,
        mostrarServicos: siteConfigUnidade.mostrarServicos,
        mostrarAvaliacoes: siteConfigUnidade.mostrarAvaliacoes,
        mostrarEndereco: siteConfigUnidade.mostrarEndereco,
        mostrarTelefone: siteConfigUnidade.mostrarTelefone,
        mostrarWhatsapp: siteConfigUnidade.mostrarWhatsapp,
        mostrarRedesSociais: siteConfigUnidade.mostrarRedesSociais,
        mostrarProdutos: siteConfigUnidade.mostrarProdutos,
        mostrarPlanos: siteConfigUnidade.mostrarPlanos,
      }
    : siteConfig;

  // Barbearia com módulos: produtos e planos só vão pro site com o módulo
  // ligado e a seção marcada como visível no Meu Site.
  const moduloLigado = (id: string) =>
    !unidadeAtiva?.modoOperacao || unidadeAtiva.modulosAtivos.includes(id);
  const exibirProdutos = siteConfigFinal.mostrarProdutos && moduloLigado("produtos");
  const exibirPlanos = siteConfigFinal.mostrarPlanos && moduloLigado("planos");

  const [
    horarios,
    profissionais,
    servicos,
    avaliacoes,
    produtosRaw,
    planosRaw,
    faqsRaw,
    notaAgregada,
    horariosDaUnidade,
    contaContato,
  ] =
    await Promise.all([
      getHorariosFuncionamento(account.id),
      prisma.profissional.findMany({
        where: { ...scopeWhereFinal, ativo: true },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          nome: true,
          foto: true,
          especialidade: true,
        },
      }),
      prisma.servico.findMany({
        where: { ...scopeWhereFinal, ativo: true },
        orderBy: [{ categoria: "asc" }, { nome: "asc" }],
        select: {
          id: true,
          nome: true,
          descricao: true,
          categoria: true,
          iconeSlug: true,
          imagemUrl: true,
          duracaoMinutos: true,
          capacidadePorHorario: true,
          tipo: true,
          preco: true,
          comboItens: { select: { servicoId: true } },
        },
      }),
      prisma.avaliacao.findMany({
        // Só a nota, sem texto, viraria um cartão vazio no site.
        where: { ...scopeWhereFinal, visivel: true, comentario: { not: "" } },
        orderBy: { criadaEm: "desc" },
        take: 20,
        select: {
          id: true,
          autorNome: true,
          nota: true,
          comentario: true,
          resposta: true,
          criadaEm: true,
        },
      }),
      prisma.produto.findMany({
        where: { ...scopeWhereFinal, ativo: true },
        orderBy: [{ destaque: "desc" }, { nome: "asc" }],
        include: { categoria: { select: { nome: true } } },
      }),
      prisma.plano.findMany({
        where: { ...scopeWhereFinal, ativo: true },
        orderBy: { nome: "asc" },
        include: {
          servicos: {
            include: { servico: { select: { id: true, nome: true } } },
          },
        },
      }),
      prisma.faqNegocio.findMany({
        where: {
          accountId: account.id,
          ativo: true,
          ...(unidadeAtivaId
            ? {
                OR: [{ unidadeId: unidadeAtivaId }, { unidadeId: null }],
              }
            : {}),
        },
        orderBy: [{ ordem: "asc" }, { criadoEm: "asc" }],
        select: {
          id: true,
          pergunta: true,
          resposta: true,
        },
      }),
      prisma.avaliacao.aggregate({
        where: { ...scopeWhereFinal, visivel: true },
        _avg: { nota: true },
        _count: { _all: true },
      }),
      prisma.horarioFuncionamento.count({ where: scopeWhereFinal }),
      prisma.account.findUnique({
        where: { id: account.id },
        select: { telefone: true },
      }),
    ]);

  // Sem serviço com preço ou sem horário não há o que agendar: o site leva o
  // cliente pro WhatsApp do negócio em vez de abrir um agendamento vazio.
  const agendaAberta =
    horariosDaUnidade > 0 && servicos.some((s) => Number(s.preco) > 0);
  const whatsappAgendamento =
    siteConfigFinal.telefone?.trim() || contaContato?.telefone?.trim() || null;

  const loginPath = getTenantLoginPath(tenant, headersList, host);
  const painelPath = getTenantPainelPath(tenant, headersList, host);

  const [galeriaUrls, portfolioItens] = await Promise.all([
    listarGaleriaUrlsPorNicho(displayNicho),
    listarItensPortfolioPublicos(account.id, unidadeAtivaId),
  ]);
  const fotosHero =
    siteConfigFinal.fotosHero.length > 0
      ? siteConfigFinal.fotosHero
      : galeriaUrls;
  // "Nosso trabalho": só fotos enviadas pelo dono (nunca as fotos de exemplo
  // do segmento). Sem nenhuma, o tema esconde a seção.
  const galeriaFotos = siteConfigFinal.galeriaFotosPublicas.filter((url) =>
    isUploadPathForSubdir(url, "tenant-site"),
  );

  // Primeira vez do dono no próprio site: guia até o primeiro login dele na
  // unidade. Vale pra quem chega pelo "Acessar" do painel Poeira Tecnologia (ainda sem
  // sessão neste endereço) ou já logado como dono.
  const session = await auth();
  const logadoComoDono = session?.user?.accountId === account.id;
  const donoPrimeiraVez =
    unidadeAtiva != null &&
    unidadeAtiva.dicaSitePublicoVistaEm == null &&
    (logadoComoDono || boasVindasParam === "1");

  // Prévia do editor de aparência: só o dono vê, nada é salvo.
  const previa = logadoComoDono && busca.previa === "1";
  // Editor do Meu Site: a página vira prévia ao vivo (mudanças por postMessage).
  const previaEditor = logadoComoDono && busca.previa === "editor";
  const paletaClassico = previa && busca.paleta ? busca.paleta : siteConfigFinal.paletaClassico;
  const corAccentFinal = previa ? (busca.cor?.trim() ? `#${busca.cor.replace(/^#/, "")}` : null) : siteConfigFinal.corAccent;
  const baseClara = previa ? busca.base === "clara" : siteConfigFinal.baseClara;
  const temaFinal = previa ? "classico" : siteConfigFinal.temaSlug;

  const funcionamento = montarFuncionamentoPublico(horarios);
  const notaResumo =
    notaAgregada._count._all > 0 && notaAgregada._avg.nota != null
      ? { media: notaAgregada._avg.nota, total: notaAgregada._count._all }
      : null;
  const sobreGuardado = siteConfigFinal.sobre?.trim() ?? "";
  const sobreEhPadrao =
    !sobreGuardado ||
    [displayNome, account.nome].some(
      (n) => sobreGuardado === getSobrePadrao(n, displayNicho, displaySubSegmento),
    );
  const temaAtivo = resolveTemaSlug(temaFinal, displayNicho);
  const origemSite = origemDoHost(host);
  const fotoTopo =
    siteConfigFinal.fotoCapa?.trim() ||
    siteConfigFinal.fotosHero.find((u) => u.trim()) ||
    null;
  const larguraFotoTopo =
    temaAtivo === "classico" && fotoTopo ? await larguraImagemLocal(fotoTopo) : null;
  const mostrarEnderecoLd = siteConfigFinal.mostrarEndereco;
  const enderecoLd = siteConfigFinal.enderecoFormatado ?? siteConfigFinal.endereco;
  const jsonLd =
    temaAtivo === "classico" && !account.isDemo
      ? [
          {
            "@context": "https://schema.org",
            "@type": tipoSchemaDoNicho(displayNicho),
            name: displayNome,
            ...(origemSite ? { url: `${origemSite}/` } : {}),
            ...(fotoTopo && origemSite ? { image: new URL(fotoTopo, origemSite).toString() } : {}),
            ...(siteConfigFinal.mostrarTelefone && siteConfigFinal.telefone
              ? { telephone: siteConfigFinal.telefone }
              : {}),
            ...(mostrarEnderecoLd && enderecoLd
              ? {
                  address: {
                    "@type": "PostalAddress",
                    streetAddress: enderecoLd,
                    ...(unidadeAtiva?.cidade ? { addressLocality: unidadeAtiva.cidade } : {}),
                    addressCountry: "BR",
                  },
                }
              : {}),
            ...(mostrarEnderecoLd &&
            siteConfigFinal.latitude != null &&
            siteConfigFinal.longitude != null
              ? {
                  geo: {
                    "@type": "GeoCoordinates",
                    latitude: siteConfigFinal.latitude,
                    longitude: siteConfigFinal.longitude,
                  },
                }
              : {}),
            ...(funcionamento
              ? {
                  openingHoursSpecification: funcionamento.dias.flatMap((dia) =>
                    dia.faixas.map((f) => ({
                      "@type": "OpeningHoursSpecification",
                      dayOfWeek: `https://schema.org/${DIA_SCHEMA[dia.dia]}`,
                      opens: f.inicio,
                      closes: f.fim,
                    })),
                  ),
                }
              : {}),
            ...(origemSite
              ? {
                  potentialAction: {
                    "@type": "ReserveAction",
                    target: `${origemSite}/agendar`,
                  },
                }
              : {}),
          },
          ...(faqsRaw.length > 0
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: faqsRaw.map((faq) => ({
                    "@type": "Question",
                    name: faq.pergunta,
                    acceptedAnswer: { "@type": "Answer", text: faq.resposta },
                  })),
                },
              ]
            : []),
        ]
      : null;

  const pagina = (
        <BarbeariaPublicPage
          nome={displayNome}
          sobre={sobrePublicoDoNicho(
            siteConfigFinal.sobre,
            displayNome,
            displayNicho,
            displaySubSegmento,
          )}
          fraseManifesto={siteConfigFinal.fraseManifesto?.trim() || vocabDe(displayNicho, displaySubSegmento).fraseManifestoPadrao}
          logo={siteConfigFinal.logo}
          fotoCapa={siteConfigFinal.fotoCapa}
          fotosHero={fotosHero}
          efeitoTransicao={siteConfigFinal.efeitoTransicao}
          tempoTransicaoSegundos={siteConfigFinal.tempoTransicaoSegundos}
          efeitoFotoViva={siteConfigFinal.efeitoFotoViva}
          efeitoFotoVivaAtivo={siteConfigFinal.efeitoFotoVivaAtivo}
          endereco={siteConfigFinal.endereco}
          latitude={siteConfigFinal.latitude}
          longitude={siteConfigFinal.longitude}
          enderecoFormatado={siteConfigFinal.enderecoFormatado}
          telefone={siteConfigFinal.telefone}
          instagram={siteConfigFinal.instagram}
          facebook={siteConfigFinal.facebook}
          tiktok={siteConfigFinal.tiktok}
          youtube={siteConfigFinal.youtube}
          siteUrl={siteConfigFinal.siteUrl}
          horarioFuncionamento={formatarHorarioFuncionamento(horarios)}
          loginPath={loginPath}
          tenantSlug={tenant}
          temaSlug={temaFinal}
          paletaSlug={siteConfigFinal.paletaSlug}
          corAccent={corAccentFinal}
          paletaClassico={paletaClassico}
          baseClara={baseClara}
          bairro={siteConfigFinal.bairro}
          fotoTopoLarga={larguraFotoTopo === null || larguraFotoTopo >= 1200}
          profissionais={profissionais.map((pro) => ({
            ...pro,
            notaMedia:
              avaliacoes.length > 0
                ? avaliacoes.reduce((acc, a) => acc + a.nota, 0) / avaliacoes.length
                : null,
            totalAvaliacoes: avaliacoes.length,
          }))}
          servicos={servicos.map((servico) => ({
            id: servico.id,
            nome: servico.nome,
            descricao: servico.descricao,
            categoria: servico.categoria,
            iconeSlug: servico.iconeSlug,
            imagemUrl: servico.imagemUrl,
            duracaoMinutos: servico.duracaoMinutos,
            capacidadePorHorario: servico.capacidadePorHorario,
            tipo: servico.tipo,
            preco: servico.preco.toString(),
            comboServicoIds: servico.comboItens.map((item) => item.servicoId),
          }))}
          produtos={(exibirProdutos ? produtosRaw : []).map((p) => ({
            id: p.id,
            nome: p.nome,
            foto: p.foto,
            categoriaNome: p.categoria?.nome ?? null,
            precoVenda: Number(p.precoVenda),
            precoAtual: calcPrecoAtual(p),
            emPromocao: calcEmPromocao(p),
            linkexterno: p.linkexterno,
            destaque: p.destaque,
          }))}
          planos={(exibirPlanos ? planosRaw : []).map((pl) => ({
            id: pl.id,
            nome: pl.nome,
            descricao: pl.descricao,
            preco: Number(pl.preco),
            duracaoDias: pl.duracaoDias,
            limiteUsos: pl.limiteUsos,
            servicos: pl.servicos.map((ps) => ({
              id: ps.servico.id,
              nome: ps.servico.nome,
            })),
          }))}
          avaliacoes={avaliacoes}
          faqs={faqsRaw}
          portfolioItens={portfolioItens}
          galeriaFotos={galeriaFotos}
          mostrarProfissionais={siteConfigFinal.mostrarProfissionais}
          mostrarServicos={siteConfigFinal.mostrarServicos}
          mostrarAvaliacoes={siteConfigFinal.mostrarAvaliacoes}
          mostrarEndereco={siteConfigFinal.mostrarEndereco}
          mostrarTelefone={siteConfigFinal.mostrarTelefone}
          mostrarWhatsapp={siteConfigFinal.mostrarWhatsapp}
          mostrarRedesSociais={siteConfigFinal.mostrarRedesSociais}
          unidadesDisponiveis={
            temMultiplasUnidades
              ? unidadesCompartilhadas.map((u) => ({
                  id: u.id,
                  nome: u.nome,
                  nicho: u.nicho,
                  cidade: u.cidade,
                  endereco: u.endereco,
                  principal: u.principal,
                  logo: u.tenantSiteConfigs?.logo ?? null,
                }))
              : []
          }
          unidadeAtivaId={unidadeAtivaId}
          unidadeNicho={displayNicho}
          unidadeSubSegmento={displaySubSegmento}
          painelPath={painelPath}
          logoRede={siteConfig.logo}
          funcionamento={funcionamento}
          notaResumo={notaResumo}
          cidade={unidadeAtiva?.cidade ?? null}
          fotosDoNegocio={siteConfigFinal.fotosHero}
          sobreEhPadrao={sobreEhPadrao}
          abrirAgendamento={abrirAgendamento && agendaAberta}
          agendaAberta={agendaAberta}
          whatsappAgendamento={whatsappAgendamento}
        />
  );

  return (
    <>
      {jsonLd
        ? jsonLd.map((bloco, i) => (
            <script
              key={i}
              type="application/ld+json"
              dangerouslySetInnerHTML={{
                __html: JSON.stringify(bloco).replace(/</g, "\\u003c"),
              }}
            />
          ))
        : null}
      {donoPrimeiraVez && unidadeAtiva && !previa && !previaEditor ? (
        <DicaSiteDono
          tenantSlug={tenant}
          unidadeId={unidadeAtiva.id}
          clientes={vocabDe(displayNicho, displaySubSegmento).clientes.toLowerCase()}
          negocioPrep={vocabDe(displayNicho, displaySubSegmento).negocioPrep}
          loginPath={loginPath}
          logado={logadoComoDono}
        />
      ) : null}
      {previaEditor ? <PreviaAoVivo base={pagina.props} /> : pagina}
    </>
  );
}
