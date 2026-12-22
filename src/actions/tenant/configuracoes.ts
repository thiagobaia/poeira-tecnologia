"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { formatarDataCurta, toDateKeyBR } from "@/lib/agenda-date";
import {
  ensureSessaoAtiva,
  enviarMensagemViaBaileys,
  getEstado,
} from "@/lib/baileys-sessions";
import { contaTemPaleta, contaTemTema } from "@/lib/pacotes-acesso";
import { DEFAULT_PALETA_SLUG, defaultTemaDoNicho } from "@/lib/tenant-site-themes";
import { prisma } from "@/lib/prisma";
import { enviarOficial, oficialAtivo } from "@/lib/whatsapp-oficial";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  montarMensagemWhatsAppAgendamento,
  WHATSAPP_TEMPLATE_DEFAULTS,
  type WhatsAppTemplateTipo,
} from "@/lib/whatsapp-templates";
import { normalizeBrazilWhatsappNumber } from "@/lib/whatsapp";
import {
  isUploadPathForSubdir,
  removeUploadedImage,
  saveUploadedImage,
} from "@/lib/uploads";
import { isProtectedGalleryPath } from "@/lib/galeria";
import {
  negocioBaseSchema,
  negocioSchema,
  parseNegocioFormData,
  parseWhatsappTemplatesFormData,
  whatsappTemplatesSchema,
} from "@/lib/validations/configuracoes";
import {
  horariosFuncionamentoSchema,
  parseHorariosFromFormData,
  timeStringToDate,
} from "@/lib/validations/profissional";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import {
  montarValoresFiscais,
  regimeTemCamposFiscais,
} from "@/lib/fiscal/campos-regime";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import {
  horarioConfigSchema,
  parseHorarioConfigFormData,
} from "@/lib/validations/horario-config";

export type ConfiguracaoActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type EnviarTesteWhatsAppResult = {
  sucesso: boolean;
  mensagemEnviada?: string;
  erro?: string;
};

const TIPOS_TESTE_WHATSAPP = ["confirmar", "cancelar", "remarcar"] as const;

function isWhatsAppTemplateTipo(value: string): value is WhatsAppTemplateTipo {
  return (TIPOS_TESTE_WHATSAPP as readonly string[]).includes(value);
}

const UPLOAD_SUBDIR = "tenant-site";

function revalidateConfiguracoes(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  revalidateTenantPublicPaths(tenantSlug);
}

async function handleSiteImageUpload(
  formData: FormData,
  fieldName: "logo" | "fotoCapa",
  remover: boolean,
  atual: string | null,
): Promise<string | null> {
  const file = formData.get(fieldName);

  if (file instanceof File && file.size > 0) {
    if (atual) {
      await removeUploadedImage(atual, UPLOAD_SUBDIR);
    }

    return saveUploadedImage(file, UPLOAD_SUBDIR, fieldName);
  }

  if (remover && atual) {
    await removeUploadedImage(atual, UPLOAD_SUBDIR);
    return null;
  }

  return atual;
}

/** Logo enviada antes (upload do editor): só aceita arquivo do próprio site. */
async function trocarLogoPorUrl(url: string, atual: string | null): Promise<string | null> {
  if (url === (atual ?? "")) return atual;
  if (url && !isUploadPathForSubdir(url, UPLOAD_SUBDIR)) return atual;
  if (atual && atual !== url) await removeUploadedImage(atual, UPLOAD_SUBDIR);
  return url || null;
}

async function resolveFotosHero(
  formData: FormData,
  remover: boolean,
  atual: string[],
): Promise<string[]> {
  if (remover) {
    for (const path of atual) {
      if (!isProtectedGalleryPath(path)) {
        await removeUploadedImage(path, UPLOAD_SUBDIR);
      }
    }
    return [];
  }

  let fotos = parseFotosHeroFromFormData(formData);

  const file = formData.get("fotoCapa");
  if (file instanceof File && file.size > 0) {
    const saved = await saveUploadedImage(file, UPLOAD_SUBDIR, "fotoCapa");
    if (!fotos.includes(saved) && fotos.length < 8) {
      fotos = [...fotos, saved];
    }
  }

  for (const path of atual) {
    if (!isProtectedGalleryPath(path) && !fotos.includes(path)) {
      await removeUploadedImage(path, UPLOAD_SUBDIR);
    }
  }

  return fotos.slice(0, 8);
}

function parseFotosHeroFromFormData(formData: FormData): string[] {
  const raw = formData.get("fotosHero")?.toString().trim() ?? "[]";

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 8);
  } catch {
    return [];
  }
}

function optionalUpdateValue<T>(value: T | undefined): T | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }

  return value;
}

function montarEnderecoFormatado(data: {
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
}): string | undefined {
  const { logradouro, numero, complemento, bairro, cidade, estado } = data;
  if (!logradouro && !bairro && !cidade) {
    return undefined;
  }

  const linha1 = [logradouro, numero].filter(Boolean).join(", ");
  const linha1Completa = complemento ? `${linha1} - ${complemento}` : linha1;
  const linha2 = [bairro, [cidade, estado].filter(Boolean).join(" - ")]
    .filter(Boolean)
    .join(", ");

  return [linha1Completa, linha2].filter(Boolean).join(" - ");
}

function buildHorariosFuncionamentoData(
  horarios: Array<{
    diaSemana: string;
    ativo: boolean;
    horaInicio: string;
    horaFim: string;
  }>,
) {
  return horarios
    .filter((horario) => horario.ativo)
    .map((horario) => ({
      diaSemana: horario.diaSemana as
        "SEG" | "TER" | "QUA" | "QUI" | "SEX" | "SAB" | "DOM",
      horaInicio: timeStringToDate(horario.horaInicio),
      horaFim: timeStringToDate(horario.horaFim),
    }));
}

type DadosNegocio = z.infer<typeof negocioSchema>;
type DadosVisuaisSite = Pick<
  DadosNegocio,
  | "removerFotoCapa"
  | "galeriaFotosPublicas"
  | "efeitoTransicao"
  | "tempoTransicaoSegundos"
  | "efeitoFotoViva"
  | "efeitoFotoVivaAtivo"
  | "temaSlug"
  | "paletaSlug"
  | "corAccent"
  | "baseClara"
  | "mostrarProfissionais"
  | "mostrarServicos"
  | "mostrarAvaliacoes"
  | "mostrarEndereco"
  | "mostrarTelefone"
  | "mostrarWhatsapp"
  | "mostrarRedesSociais"
  | "mostrarProdutos"
  | "mostrarPlanos"
>;

/** Campos da página pública: fotos do hero, efeitos, aparência e visibilidade. */
async function dadosVisuaisDoSite(
  formData: FormData,
  data: DadosVisuaisSite,
  fotosAtuais: string[],
) {
  const fotosHero = await resolveFotosHero(
    formData,
    data.removerFotoCapa,
    fotosAtuais,
  );
  return {
    ...(optionalUpdateValue(data.temaSlug) !== undefined
      ? { temaSlug: data.temaSlug }
      : {}),
    ...(optionalUpdateValue(data.paletaSlug) !== undefined
      ? { paletaSlug: data.paletaSlug }
      : {}),
    ...(data.corAccent !== undefined ? { corAccent: data.corAccent } : {}),
    ...(data.baseClara !== undefined ? { baseClara: data.baseClara } : {}),
    ...(optionalUpdateValue(data.efeitoTransicao) !== undefined
      ? { efeitoTransicao: data.efeitoTransicao }
      : {}),
    ...(data.tempoTransicaoSegundos !== undefined
      ? { tempoTransicaoSegundos: data.tempoTransicaoSegundos }
      : {}),
    ...(optionalUpdateValue(data.efeitoFotoViva) !== undefined
      ? { efeitoFotoViva: data.efeitoFotoViva }
      : {}),
    ...(data.efeitoFotoVivaAtivo !== undefined
      ? { efeitoFotoVivaAtivo: data.efeitoFotoVivaAtivo }
      : {}),
    ...(data.mostrarProfissionais !== undefined
      ? { mostrarProfissionais: data.mostrarProfissionais }
      : {}),
    ...(data.mostrarServicos !== undefined
      ? { mostrarServicos: data.mostrarServicos }
      : {}),
    ...(data.mostrarAvaliacoes !== undefined
      ? { mostrarAvaliacoes: data.mostrarAvaliacoes }
      : {}),
    ...(data.mostrarEndereco !== undefined
      ? { mostrarEndereco: data.mostrarEndereco }
      : {}),
    ...(data.mostrarTelefone !== undefined
      ? { mostrarTelefone: data.mostrarTelefone }
      : {}),
    ...(data.mostrarWhatsapp !== undefined
      ? { mostrarWhatsapp: data.mostrarWhatsapp }
      : {}),
    ...(data.mostrarRedesSociais !== undefined
      ? { mostrarRedesSociais: data.mostrarRedesSociais }
      : {}),
    ...(data.mostrarProdutos !== undefined
      ? { mostrarProdutos: data.mostrarProdutos }
      : {}),
    ...(data.mostrarPlanos !== undefined
      ? { mostrarPlanos: data.mostrarPlanos }
      : {}),
    fotoCapa: fotosHero[0] ?? null,
    fotosHero,
    // Vitrine "Nosso trabalho": só o que o tenant marcou explicitamente.
    galeriaFotosPublicas: (data.galeriaFotosPublicas ?? []).filter(
      (url) => url.trim().length > 0,
    ),
  };
}

/**
 * Só barra a *troca* pra tema/paleta bloqueados. O padrão do nicho e o que já
 * está salvo sempre passam — o Trial não libera tema nenhum, e sem isso a
 * conta nova não conseguia salvar nada no site.
 */
async function validarAcessoAparencia(
  accountId: string,
  unidadeId: string,
  data: Pick<DadosNegocio, "temaSlug" | "paletaSlug">,
): Promise<ConfiguracaoActionState | null> {
  const [atual, unidade] = await Promise.all([
    prisma.tenantSiteConfig.findUnique({
      where: { unidadeId },
      select: { temaSlug: true, paletaSlug: true },
    }),
    prisma.unidade.findUnique({ where: { id: unidadeId }, select: { nicho: true } }),
  ]);
  const temaLivre = (slug: string) =>
    slug === defaultTemaDoNicho(unidade?.nicho) || slug === atual?.temaSlug;
  if (
    data.temaSlug &&
    !temaLivre(data.temaSlug) &&
    !(await contaTemTema(accountId, data.temaSlug))
  ) {
    return {
      success: false,
      message: "Este tema é exclusivo e não está disponível no seu plano.",
      fieldErrors: {
        temaSlug: ["Tema bloqueado. Desbloqueie o pacote para usar."],
      },
    };
  }
  // Paletas, cor própria e base invertida: liberadas para todos os planos.
  return null;
}

const meuSiteSchema = negocioBaseSchema.pick({
  sobre: true,
  fraseManifesto: true,
  removerLogo: true,
  removerFotoCapa: true,
  fotosHero: true,
  galeriaFotosPublicas: true,
  efeitoTransicao: true,
  tempoTransicaoSegundos: true,
  efeitoFotoViva: true,
  efeitoFotoVivaAtivo: true,
  temaSlug: true,
  paletaSlug: true,
  corAccent: true,
  baseClara: true,
  mostrarProfissionais: true,
  mostrarServicos: true,
  mostrarAvaliacoes: true,
  mostrarEndereco: true,
  mostrarTelefone: true,
  mostrarWhatsapp: true,
  mostrarRedesSociais: true,
  mostrarProdutos: true,
  mostrarPlanos: true,
});

/** Módulo Meu Site: salva só a página pública (logo, textos, aparência, fotos, visibilidade). */
export async function salvarMeuSite(
  tenantSlug: string,
  _prevState: ConfiguracaoActionState,
  formData: FormData,
): Promise<ConfiguracaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = meuSiteSchema.safeParse(parseNegocioFormData(formData));
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const data = parsed.data;

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);
    if (!unidadeId) {
      return { success: false, message: "Nenhuma unidade selecionada." };
    }
    const bloqueio = await validarAcessoAparencia(account.id, unidadeId, data);
    if (bloqueio) return bloqueio;

    const configAtual = await prisma.tenantSiteConfig.findUnique({
      where: { unidadeId },
      select: { fotosHero: true, logo: true },
    });
    // Editor do Meu Site: a logo já sobe pronta e chega como URL.
    const logoUrl = formData.get("logoUrl")?.toString().trim();
    const logo =
      logoUrl !== undefined && formData.has("logoUrl")
        ? await trocarLogoPorUrl(logoUrl, configAtual?.logo ?? null)
        : await handleSiteImageUpload(
            formData,
            "logo",
            data.removerLogo,
            configAtual?.logo ?? null,
          );
    const siteData = {
      logo,
      // Campo presente no form = salva, inclusive vazio (limpa).
      ...(formData.has("sobre") ? { sobre: data.sobre ?? null } : {}),
      ...(formData.has("fraseManifesto")
        ? { fraseManifesto: data.fraseManifesto ?? null }
        : {}),
      ...(await dadosVisuaisDoSite(formData, data, configAtual?.fotosHero ?? [])),
    };
    await prisma.tenantSiteConfig.upsert({
      where: { unidadeId },
      update: siteData,
      create: { unidadeId, accountId: account.id, ...siteData },
    });

    revalidateConfiguracoes(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, "/meu-site"));
    return { success: true, message: "Site salvo com sucesso!" };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Não foi possível salvar o site. Tente novamente.",
    };
  }
}

export async function salvarNegocio(
  tenantSlug: string,
  _prevState: ConfiguracaoActionState,
  formData: FormData,
): Promise<ConfiguracaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const apenasNegocio = formData.get("escopo") === "negocio";
  const parsed = negocioSchema.safeParse(parseNegocioFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);
    if (!unidadeId) {
      return {
        success: false,
        message: "Nenhuma unidade selecionada.",
      };
    }

    if (!apenasNegocio) {
      const bloqueio = await validarAcessoAparencia(account.id, unidadeId, data);
      if (bloqueio) return bloqueio;
    }

    const configAtual = await prisma.tenantSiteConfig.findUnique({
      where: { unidadeId },
    });

    const logo = await handleSiteImageUpload(
      formData,
      "logo",
      data.removerLogo,
      configAtual?.logo ?? null,
    );
    const enderecoFormatado = montarEnderecoFormatado(data);

    const enderecoFields = data.limparEndereco
      ? {
          cep: null,
          logradouro: null,
          numero: null,
          complemento: null,
          bairro: null,
          cidade: null,
          estado: null,
          latitude: null,
          longitude: null,
          endereco: null,
          enderecoFormatado: null,
        }
      : {
          ...(optionalUpdateValue(data.cep) !== undefined
            ? { cep: data.cep }
            : {}),
          ...(optionalUpdateValue(data.logradouro) !== undefined
            ? { logradouro: data.logradouro }
            : {}),
          ...(optionalUpdateValue(data.numero) !== undefined
            ? { numero: data.numero }
            : {}),
          ...(optionalUpdateValue(data.complemento) !== undefined
            ? { complemento: data.complemento }
            : {}),
          ...(optionalUpdateValue(data.bairro) !== undefined
            ? { bairro: data.bairro }
            : {}),
          ...(optionalUpdateValue(data.cidade) !== undefined
            ? { cidade: data.cidade }
            : {}),
          ...(optionalUpdateValue(data.estado) !== undefined
            ? { estado: data.estado }
            : {}),
          ...(optionalUpdateValue(data.latitude) !== undefined
            ? { latitude: data.latitude }
            : {}),
          ...(optionalUpdateValue(data.longitude) !== undefined
            ? { longitude: data.longitude }
            : {}),
          ...(enderecoFormatado !== undefined
            ? { endereco: enderecoFormatado, enderecoFormatado }
            : {}),
        };

    const siteConfigData = {
      ...(optionalUpdateValue(data.sobre) !== undefined
        ? { sobre: data.sobre }
        : {}),
      ...(optionalUpdateValue(data.fraseManifesto) !== undefined
        ? { fraseManifesto: data.fraseManifesto }
        : {}),
      ...enderecoFields,
      ...(optionalUpdateValue(data.telefone) !== undefined
        ? { telefone: data.telefone }
        : {}),
      ...(optionalUpdateValue(data.instagram) !== undefined
        ? { instagram: data.instagram }
        : {}),
      ...(optionalUpdateValue(data.facebook) !== undefined
        ? { facebook: data.facebook }
        : {}),
      ...(optionalUpdateValue(data.tiktok) !== undefined
        ? { tiktok: data.tiktok }
        : {}),
      ...(optionalUpdateValue(data.youtube) !== undefined
        ? { youtube: data.youtube }
        : {}),
      ...(optionalUpdateValue(data.siteUrl) !== undefined
        ? { siteUrl: data.siteUrl }
        : {}),
      logo,
      // Escopo "negocio" (conta com o módulo Meu Site): aparência, fotos e
      // visibilidade são salvos em /meu-site — aqui ficam intocados.
      ...(apenasNegocio
        ? {}
        : {
            ...(await dadosVisuaisDoSite(
              formData,
              data,
              configAtual?.fotosHero ?? [],
            )),
          }),
    };

    const accountData = {
      ...(data.limparEndereco
        ? { cidade: null }
        : optionalUpdateValue(data.cidade) !== undefined
          ? { cidade: data.cidade }
          : {}),
    };

    const unidadeData = {
      nome: data.nome,
      ...(optionalUpdateValue(data.tipoJuridico) !== undefined
        ? { tipoJuridico: data.tipoJuridico }
        : {}),
      ...(optionalUpdateValue(data.cnpj) !== undefined
        ? { cnpj: data.cnpj }
        : {}),
      ...(optionalUpdateValue(data.cpfProprietario) !== undefined
        ? { cpfProprietario: data.cpfProprietario }
        : {}),
      ...(optionalUpdateValue(data.nomeProprietario) !== undefined
        ? { nomeProprietario: data.nomeProprietario }
        : {}),
      ...(optionalUpdateValue(data.regimeTributario) !== undefined
        ? { regimeTributario: data.regimeTributario }
        : {}),
    };

    const anoFiscal = data.ano ?? new Date().getFullYear();
    const valoresFiscais = regimeTemCamposFiscais(data.regimeTributario)
      ? montarValoresFiscais(data.regimeTributario, data.valoresFiscais)
      : null;

    const parametroFiscalOps =
      valoresFiscais !== null
        ? [
            prisma.parametroFiscal.upsert({
              where: {
                unidadeId_ano: {
                  unidadeId,
                  ano: anoFiscal,
                },
              },
              update: { valores: valoresFiscais },
              create: {
                unidadeId,
                ano: anoFiscal,
                valores: valoresFiscais,
              },
            }),
          ]
        : [];

    await prisma.$transaction([
      ...(Object.keys(accountData).length > 0
        ? [
            prisma.account.update({
              where: { id: account.id },
              data: accountData,
            }),
          ]
        : []),
      prisma.tenantSiteConfig.upsert({
        where: { unidadeId },
        update: siteConfigData,
        create: {
          unidadeId,
          accountId: account.id,
          ...siteConfigData,
        },
      }),
      prisma.unidade.update({
        where: { id: unidadeId },
        data: unidadeData,
      }),
      ...parametroFiscalOps,
    ]);

    revalidateConfiguracoes(tenantSlug);

    return { success: true, message: "Dados do negócio salvos com sucesso!" };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível salvar os dados. Tente novamente.";

    return { success: false, message };
  }
}

export async function salvarHorarioFuncionamento(
  tenantSlug: string,
  _prevState: ConfiguracaoActionState,
  formData: FormData,
): Promise<ConfiguracaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const horarios = parseHorariosFromFormData(formData);
  const parsed = horariosFuncionamentoSchema.safeParse(horarios);

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os horários informados.",
    };
  }

  const horariosData = buildHorariosFuncionamentoData(parsed.data);
  const unidadeId = await getUnidadeIdForCreate(account.id);

  const deleteWhere = unidadeId
    ? {
        accountId: account.id,
        OR: [{ unidadeId }, { unidadeId: null }],
      }
    : { accountId: account.id };

  try {
    await prisma.$transaction([
      prisma.horarioFuncionamento.deleteMany({
        where: deleteWhere,
      }),
      ...(horariosData.length > 0
        ? [
            prisma.horarioFuncionamento.createMany({
              data: horariosData.map((horario) => ({
                accountId: account.id,
                unidadeId,
                ...horario,
              })),
            }),
          ]
        : []),
    ]);

    revalidateConfiguracoes(tenantSlug);

    return {
      success: true,
      message: "Horário de funcionamento salvo com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar o horário de funcionamento.",
    };
  }
}

export async function salvarHorarioConfig(
  tenantSlug: string,
  _prevState: ConfiguracaoActionState,
  formData: FormData,
): Promise<ConfiguracaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = horarioConfigSchema.safeParse(
    parseHorarioConfigFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique as regras de agendamento.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);
    if (!unidadeId) {
      return {
        success: false,
        message: "Nenhuma unidade selecionada.",
      };
    }

    const horarioData = {
      intervaloEntreAtendimentos: data.intervaloEntreAtendimentos,
      antecedenciaMinimaHoras: data.antecedenciaMinimaHoras,
      limiteMaximoDias: data.limiteMaximoDias,
      toleranciaAtrasoMinutos: data.toleranciaAtrasoMinutos,
      duracaoMaximaMinutos: data.duracaoMaximaMinutos,
      horarioAlmocoAtivo: data.horarioAlmocoAtivo,
      horarioAlmocoInicio: data.horarioAlmocoAtivo
        ? data.horarioAlmocoInicio
        : null,
      horarioAlmocoFim: data.horarioAlmocoAtivo ? data.horarioAlmocoFim : null,
      ...(typeof data.intervaloRetornoDias === "number"
        ? { intervaloRetornoDias: data.intervaloRetornoDias }
        : {}),
    };

    await prisma.horarioConfig.upsert({
      where: { unidadeId },
      create: {
        unidadeId,
        accountId: account.id,
        ...horarioData,
      },
      update: horarioData,
    });

    revalidateConfiguracoes(tenantSlug);

    return {
      success: true,
      message: "Regras de agendamento salvas com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar as regras de agendamento.",
    };
  }
}

export async function salvarWhatsappTemplates(
  tenantSlug: string,
  _prevState: ConfiguracaoActionState,
  formData: FormData,
): Promise<ConfiguracaoActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const parsed = whatsappTemplatesSchema.safeParse(
    parseWhatsappTemplatesFormData(formData),
  );

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os templates informados.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const unidadeId = await getUnidadeIdForCreate(account.id);
    if (!unidadeId) {
      return {
        success: false,
        message: "Nenhuma unidade selecionada.",
      };
    }

    await prisma.tenantSiteConfig.upsert({
      where: { unidadeId },
      create: {
        unidadeId,
        accountId: account.id,
        ...data,
      },
      update: data,
    });

    revalidateConfiguracoes(tenantSlug);

    return { success: true, message: "Templates de WhatsApp salvos!" };
  } catch {
    return {
      success: false,
      message: "Não foi possível salvar os templates.",
    };
  }
}

export async function enviarTesteWhatsApp(
  tenantSlug: string,
  tipo: string,
  numeroDestino?: string,
): Promise<EnviarTesteWhatsAppResult> {
  const { account } = await requireTenantUserAction(tenantSlug);

  if (!isWhatsAppTemplateTipo(tipo)) {
    return { sucesso: false, erro: "Tipo de mensagem inválido." };
  }

  const unidadeId = await getUnidadeIdForCreate(account.id);
  const config = unidadeId
    ? await prisma.tenantSiteConfig.findUnique({
        where: { unidadeId },
        select: {
          whatsappConectado: true,
          whatsappNumero: true,
          whatsappConfirmarTemplate: true,
          whatsappCancelarTemplate: true,
          whatsappRemarcarTemplate: true,
        },
      })
    : null;

  if (!unidadeId || !config?.whatsappConectado) {
    return { sucesso: false, erro: "Conecte o WhatsApp primeiro." };
  }

  const oficial = await oficialAtivo(unidadeId);
  let estado = oficial ? ("CONECTADO" as const) : getEstado(unidadeId);
  if (!oficial && estado !== "CONECTADO") {
    estado = await ensureSessaoAtiva(unidadeId);
  }

  if (estado !== "CONECTADO") {
    return {
      sucesso: false,
      erro: "WhatsApp não está conectado. Reconecte e tente novamente.",
    };
  }

  const destinoInformado = numeroDestino?.trim() ?? "";
  // PASSO 5 (debug): vazio → enviarMensagemViaBaileys usa socket.user?.id
  const telefone = destinoInformado;

  if (!telefone && estado !== "CONECTADO") {
    return {
      sucesso: false,
      erro: "Informe um número de destino ou conecte um número ao WhatsApp.",
    };
  }

  if (telefone) {
    try {
      normalizeBrazilWhatsappNumber(telefone);
    } catch {
      return { sucesso: false, erro: "Número de destino inválido." };
    }
  }

  const hoje = toDateKeyBR(new Date());
  const mensagem = montarMensagemWhatsAppAgendamento(
    tipo,
    {
      confirmar:
        config.whatsappConfirmarTemplate ??
        WHATSAPP_TEMPLATE_DEFAULTS.confirmar,
      cancelar:
        config.whatsappCancelarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.cancelar,
      remarcar:
        config.whatsappRemarcarTemplate ?? WHATSAPP_TEMPLATE_DEFAULTS.remarcar,
    },
    {
      nome: "Cliente Teste",
      servico: "Corte Masculino",
      data: formatarDataCurta(hoje),
      hora: "10:00",
      telefone,
    },
  );

  if (oficial) {
    if (!telefone) return { sucesso: false, erro: "Informe o número que vai receber o teste." };
    const r = await enviarOficial(oficial, normalizeBrazilWhatsappNumber(telefone), mensagem);
    return r.ok ? { sucesso: true, mensagemEnviada: mensagem } : { sucesso: false, erro: r.erro };
  }

  try {
    const enviado = await enviarMensagemViaBaileys(
      unidadeId,
      telefone,
      mensagem,
    );

    if (!enviado) {
      return {
        sucesso: false,
        erro: "Não foi possível enviar a mensagem. Verifique o número e tente novamente.",
      };
    }

    return { sucesso: true, mensagemEnviada: mensagem };
  } catch (error) {
    const erro =
      error instanceof Error
        ? error.message
        : "Erro inesperado ao enviar a mensagem de teste.";

    return { sucesso: false, erro };
  }
}
