import { descricaoPadraoEstetica } from "@/lib/estetica";
import { prisma } from "@/lib/prisma";
import { nomeNegocioExemplo } from "@/lib/nicho";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import {
  DEFAULT_CLASSICO_PALETA,
  DEFAULT_PALETA_SLUG,
  DEFAULT_TEMA_SLUG,
  resolveClassicoPaleta,
  resolvePaletaSlug,
  type ClassicoPaletaSlug,
  resolveTemaSlug,
  type PaletaSlug,
  type TemaSlug,
} from "@/lib/tenant-site-themes";
import { WHATSAPP_TEMPLATE_DEFAULTS } from "@/lib/whatsapp-templates";

export { FRASE_MANIFESTO_DEFAULT } from "@/lib/tenant-site-constants";

export type TenantSiteConfigData = {
  sobre: string | null;
  fraseManifesto: string | null;
  fotoCapa: string | null;
  fotosHero: string[];
  /** Fotos que o tenant marcou para a galeria "Nosso trabalho" da one-page. */
  galeriaFotosPublicas: string[];
  efeitoTransicao: string;
  tempoTransicaoSegundos: number;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  logo: string | null;
  endereco: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  latitude: number | null;
  longitude: number | null;
  enderecoFormatado: string | null;
  telefone: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  youtube: string | null;
  siteUrl: string | null;
  whatsappConfirmarTemplate: string;
  whatsappCancelarTemplate: string;
  whatsappRemarcarTemplate: string;
  whatsappConectado: boolean;
  whatsappNumero: string | null;
  whatsappConectadoEm: Date | null;
  temaSlug: TemaSlug;
  paletaSlug: PaletaSlug;
  corAccent: string | null;
  /** Paleta do Clássico (latão/navalha/aço), guardada no mesmo campo paletaSlug. */
  paletaClassico: ClassicoPaletaSlug;
  baseClara: boolean;
  mostrarProfissionais: boolean;
  mostrarServicos: boolean;
  mostrarAvaliacoes: boolean;
  mostrarEndereco: boolean;
  mostrarTelefone: boolean;
  mostrarWhatsapp: boolean;
  mostrarRedesSociais: boolean;
  mostrarProdutos: boolean;
  mostrarPlanos: boolean;
};

export const TENANT_SITE_CONFIG_DEFAULTS: TenantSiteConfigData = {
  sobre: null,
  fraseManifesto: null,
  fotoCapa: null,
  fotosHero: [],
  galeriaFotosPublicas: [],
  efeitoTransicao: "fade",
  tempoTransicaoSegundos: 5,
  efeitoFotoViva: "kenburns-classico",
  efeitoFotoVivaAtivo: true,
  logo: null,
  endereco: null,
  cep: null,
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  estado: null,
  latitude: null,
  longitude: null,
  enderecoFormatado: null,
  telefone: null,
  instagram: null,
  facebook: null,
  tiktok: null,
  youtube: null,
  siteUrl: null,
  whatsappConfirmarTemplate: WHATSAPP_TEMPLATE_DEFAULTS.confirmar,
  whatsappCancelarTemplate: WHATSAPP_TEMPLATE_DEFAULTS.cancelar,
  whatsappRemarcarTemplate: WHATSAPP_TEMPLATE_DEFAULTS.remarcar,
  whatsappConectado: false,
  whatsappNumero: null,
  whatsappConectadoEm: null,
  temaSlug: DEFAULT_TEMA_SLUG,
  paletaSlug: DEFAULT_PALETA_SLUG,
  corAccent: null,
  paletaClassico: DEFAULT_CLASSICO_PALETA,
  baseClara: false,
  mostrarProfissionais: true,
  mostrarServicos: true,
  mostrarAvaliacoes: true,
  mostrarEndereco: true,
  mostrarTelefone: true,
  mostrarWhatsapp: true,
  mostrarRedesSociais: true,
  mostrarProdutos: true,
  mostrarPlanos: true,
};

export async function getTenantSiteConfig(
  accountId: string,
): Promise<TenantSiteConfigData> {
  try {
    const unidadeId = await getUnidadeIdForCreate(accountId);
    if (!unidadeId) {
      return TENANT_SITE_CONFIG_DEFAULTS;
    }

    const [config, unidade] = await Promise.all([
      prisma.tenantSiteConfig.findUnique({
        where: { unidadeId },
      }),
      prisma.unidade.findUnique({
        where: { id: unidadeId },
        select: { nicho: true },
      }),
    ]);

    if (!config) {
      return {
        ...TENANT_SITE_CONFIG_DEFAULTS,
        temaSlug: resolveTemaSlug(null, unidade?.nicho),
      };
    }

    return {
      sobre: config.sobre,
      fraseManifesto: config.fraseManifesto,
      fotoCapa: config.fotoCapa,
      fotosHero: config.fotosHero ?? [],
      galeriaFotosPublicas: config.galeriaFotosPublicas ?? [],
      efeitoTransicao: config.efeitoTransicao,
      tempoTransicaoSegundos: config.tempoTransicaoSegundos,
      efeitoFotoViva: config.efeitoFotoViva,
      efeitoFotoVivaAtivo: config.efeitoFotoVivaAtivo,
      logo: config.logo,
      endereco: config.endereco,
      cep: config.cep,
      logradouro: config.logradouro,
      numero: config.numero,
      complemento: config.complemento,
      bairro: config.bairro,
      cidade: config.cidade,
      estado: config.estado,
      latitude: config.latitude,
      longitude: config.longitude,
      enderecoFormatado: config.enderecoFormatado,
      telefone: config.telefone,
      instagram: config.instagram,
      facebook: config.facebook,
      tiktok: config.tiktok,
      youtube: config.youtube,
      siteUrl: config.siteUrl,
      whatsappConfirmarTemplate:
        config.whatsappConfirmarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.confirmar,
      whatsappCancelarTemplate:
        config.whatsappCancelarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.cancelar,
      whatsappRemarcarTemplate:
        config.whatsappRemarcarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.remarcar,
      whatsappConectado: config.whatsappConectado,
      whatsappNumero: config.whatsappNumero,
      whatsappConectadoEm: config.whatsappConectadoEm,
      temaSlug: resolveTemaSlug(config.temaSlug, unidade?.nicho),
      paletaSlug: resolvePaletaSlug(config.paletaSlug),
      paletaClassico: resolveClassicoPaleta(config.paletaSlug).slug,
      baseClara: config.baseClara,
      corAccent: config.corAccent,
      mostrarProfissionais: config.mostrarProfissionais,
      mostrarServicos: config.mostrarServicos,
      mostrarAvaliacoes: config.mostrarAvaliacoes,
      mostrarEndereco: config.mostrarEndereco,
      mostrarTelefone: config.mostrarTelefone,
      mostrarWhatsapp: config.mostrarWhatsapp,
      mostrarRedesSociais: config.mostrarRedesSociais,
      mostrarProdutos: config.mostrarProdutos,
      mostrarPlanos: config.mostrarPlanos,
    };
  } catch {
    return TENANT_SITE_CONFIG_DEFAULTS;
  }
}

export function getSobrePadrao(
  nomeNegocio: string,
  nicho?: string | null,
  subSegmento?: string | null,
) {
  const nome = nomeNegocio.trim() || nomeNegocioExemplo(nicho);
  if (nicho === "ESTETICA") {
    return descricaoPadraoEstetica(nome, subSegmento);
  }
  switch (nicho) {
    case "PETSHOP":
      return `Bem-vindo ao ${nome}. Cuidamos do seu pet com carinho e atenção — agende o banho e venha nos visitar.`;
    case "ACADEMIA":
      return `Bem-vindo à ${nome}. Treine com acompanhamento — agende uma aula e venha nos conhecer.`;
    default:
      return `Bem-vindo à ${nome}. Cuidamos do seu visual com atenção aos detalhes — agende seu horário e venha nos visitar.`;
  }
}

/** Evita copy antiga de barbearia em estética quando o cadastro ainda tem o texto padrão. */
export function sobrePublicoDoNicho(
  sobre: string | null | undefined,
  nomeNegocio: string,
  nicho?: string | null,
  subSegmento?: string | null,
) {
  const padrao = getSobrePadrao(nomeNegocio, nicho, subSegmento);
  const stored = sobre?.trim();
  if (!stored) return padrao;
  if (nicho === "ESTETICA" && stored.includes("Cuidamos do seu visual")) {
    return padrao;
  }
  return stored;
}

export async function getHorariosFuncionamento(accountId: string) {
  const unidadeId = await getUnidadeIdForCreate(accountId);

  return prisma.horarioFuncionamento.findMany({
    where: unidadeId
      ? {
          accountId,
          OR: [{ unidadeId }, { unidadeId: null }],
        }
      : { accountId },
    orderBy: { diaSemana: "asc" },
  });
}
