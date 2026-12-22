import "server-only";

import { Prisma } from "@/generated/prisma/client";
import {
  ARTIGO_CONTEUDO_MIN,
  ARTIGO_RESUMO_MAX,
  ARTIGO_RESUMO_MIN,
  CATEGORIAS_ARTIGO,
  SLUG_ARTIGO_REGEX,
  STATUS_ARTIGO,
  TITULO_COM_DATA_REGEX,
  calcularTempoLeitura,
  textoDeHtml,
  type StatusArtigoValue,
} from "@/lib/artigos";
import { sanitizarConteudoArtigo } from "@/lib/artigos-server";
import { prisma } from "@/lib/prisma";
import { isUploadPathForSubdir, removeUploadedImage } from "@/lib/uploads";
import { revalidatePath } from "next/cache";
import { z } from "zod";

/**
 * Salvar um artigo do blog: as regras de rascunho, publicação e agendamento.
 * Usado pelo editor do admin (action) e pela API dos agentes (/api/v1/blog).
 */

export type SalvarArtigoInput = {
  id?: string;
  titulo: string;
  slug: string;
  resumo: string;
  conteudo: string;
  imagemCapa: string | null;
  imagemCapaAlt: string | null;
  /** Crédito da capa (Pexels/Unsplash). Omitido = mantém o que o artigo já tinha, se a capa não mudou. */
  imagemCapaCreditoAutor?: string | null;
  imagemCapaCreditoLink?: string | null;
  categoria: string;
  tags: string[];
  status: StatusArtigoValue;
  /** ISO string (com fuso) — obrigatório quando status = AGENDADO. */
  agendadoPara: string | null;
};

export type SalvarArtigoResult = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  artigo?: {
    id: string;
    slug: string;
    slugTravado: boolean;
    status: StatusArtigoValue;
    publicadoEm: string | null;
    agendadoPara: string | null;
    tempoLeitura: number | null;
  };
};

const artigoSchema = z.object({
  id: z.string().min(1).optional(),
  titulo: z
    .string()
    .trim()
    .min(1, "Informe o título.")
    .max(150, "Título muito longo (máx. 150 caracteres).")
    .refine(
      (titulo) => !TITULO_COM_DATA_REGEX.test(titulo),
      "O título não pode conter ano ou sequência de 4 dígitos.",
    ),
  slug: z
    .string()
    .trim()
    .min(1, "Informe o slug.")
    .max(100, "Slug muito longo.")
    .regex(SLUG_ARTIGO_REGEX, "Use só letras minúsculas, números e hífens."),
  resumo: z
    .string()
    .trim()
    .min(ARTIGO_RESUMO_MIN, `O resumo precisa de ao menos ${ARTIGO_RESUMO_MIN} caracteres.`)
    .max(ARTIGO_RESUMO_MAX, `O resumo pode ter no máximo ${ARTIGO_RESUMO_MAX} caracteres.`),
  conteudo: z.string().max(500_000, "Conteúdo muito longo."),
  imagemCapa: z
    .string()
    .trim()
    .nullable()
    .transform((value) => value || null)
    .refine(
      (value) => !value || isUploadPathForSubdir(value, "artigos"),
      "Imagem de capa inválida.",
    ),
  imagemCapaAlt: z
    .string()
    .trim()
    .max(200, "Texto alternativo muito longo.")
    .nullable()
    .transform((value) => value || null),
  categoria: z.enum(CATEGORIAS_ARTIGO, { message: "Selecione a categoria." }),
  tags: z
    .array(z.string().trim().min(1).max(40, "Tag muito longa."))
    .max(15, "Máximo de 15 tags.")
    .transform((tags) => Array.from(new Set(tags))),
  status: z.enum(STATUS_ARTIGO),
  agendadoPara: z.string().nullable(),
});

export function revalidarArtigos(...slugs: (string | null | undefined)[]) {
  revalidatePath("/admin/artigos");
  revalidatePath("/artigos");
  // Páginas e categorias da listagem (/artigos/pagina/2, /artigos/categoria/...).
  revalidatePath("/artigos/pagina/[pagina]", "page");
  revalidatePath("/artigos/categoria/[categoria]", "page");
  revalidatePath("/artigos/categoria/[categoria]/pagina/[pagina]", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/llms.txt");
  for (const slug of slugs) {
    if (slug) revalidatePath(`/artigos/${slug}`);
  }
}

function erro(
  message: string,
  fieldErrors?: Record<string, string[]>,
): SalvarArtigoResult {
  return { success: false, message, fieldErrors };
}

function creditoDaCapa(
  input: SalvarArtigoInput,
  existente: { imagemCapa: string | null; imagemCapaCreditoAutor: string | null; imagemCapaCreditoLink: string | null } | null,
  capa: string | null,
) {
  if (!capa) return { imagemCapaCreditoAutor: null, imagemCapaCreditoLink: null };
  const mesmaCapa = existente?.imagemCapa === capa;
  const pick = (novo: string | null | undefined, antigo: string | null | undefined) =>
    novo !== undefined ? novo || null : mesmaCapa ? (antigo ?? null) : null;
  return {
    imagemCapaCreditoAutor: pick(input.imagemCapaCreditoAutor, existente?.imagemCapaCreditoAutor),
    imagemCapaCreditoLink: pick(input.imagemCapaCreditoLink, existente?.imagemCapaCreditoLink),
  };
}

export async function salvarArtigoComo(
  input: SalvarArtigoInput,
  autorId: string,
): Promise<SalvarArtigoResult> {
  const existente = input.id
    ? await prisma.artigo.findUnique({ where: { id: input.id } })
    : null;
  if (input.id && !existente) return erro("Artigo não encontrado.");

  // Slug travado: ignora qualquer slug vindo do client.
  const parsed = artigoSchema.safeParse({
    ...input,
    slug: existente?.slugTravado ? existente.slug : input.slug,
  });

  if (!parsed.success) {
    return erro("Verifique os campos destacados.", parsed.error.flatten().fieldErrors);
  }

  const data = parsed.data;
  const conteudo = sanitizarConteudoArtigo(data.conteudo);
  const fieldErrors: Record<string, string[]> = {};

  if (data.imagemCapa && !data.imagemCapaAlt) {
    fieldErrors.imagemCapaAlt = ["Descreva a imagem de capa (texto alternativo)."];
  }

  let status: StatusArtigoValue = data.status;
  let agendadoPara: Date | null = null;

  if (status === "AGENDADO") {
    const data_ = data.agendadoPara ? new Date(data.agendadoPara) : null;
    if (!data_ || Number.isNaN(data_.getTime())) {
      fieldErrors.agendadoPara = ["Informe a data e hora da publicação."];
    } else if (data_.getTime() <= Date.now()) {
      // Data já passou: publica agora.
      status = "PUBLICADO";
    } else {
      agendadoPara = data_;
    }
  }

  if (status !== "RASCUNHO") {
    if (textoDeHtml(conteudo).length < ARTIGO_CONTEUDO_MIN) {
      fieldErrors.conteudo = [
        `O conteúdo precisa de ao menos ${ARTIGO_CONTEUDO_MIN} caracteres para publicar.`,
      ];
    }
    if (!data.imagemCapa) {
      fieldErrors.imagemCapa = ["Envie a imagem de capa para publicar."];
    }
  }

  const slugEmUso = await prisma.artigo.findFirst({
    where: { slug: data.slug, ...(existente ? { NOT: { id: existente.id } } : {}) },
    select: { id: true },
  });
  if (slugEmUso) {
    fieldErrors.slug = ["Já existe um artigo com este slug."];
  }

  if (Object.keys(fieldErrors).length > 0) {
    return erro("Verifique os campos destacados.", fieldErrors);
  }

  const publicando = status === "PUBLICADO";
  const valores = {
    titulo: data.titulo,
    slug: data.slug,
    resumo: data.resumo,
    conteudo,
    imagemCapa: data.imagemCapa,
    imagemCapaAlt: data.imagemCapa ? data.imagemCapaAlt : null,
    ...creditoDaCapa(input, existente, data.imagemCapa),
    categoria: data.categoria,
    tags: data.tags,
    status,
    agendadoPara,
    tempoLeitura: calcularTempoLeitura(conteudo),
    slugTravado: (existente?.slugTravado ?? false) || publicando,
    publicadoEm: publicando
      ? (existente?.publicadoEm ?? new Date())
      : (existente?.publicadoEm ?? null),
  };

  try {
    const artigo = existente
      ? await prisma.artigo.update({ where: { id: existente.id }, data: valores })
      : await prisma.artigo.create({ data: { ...valores, autorId } });

    if (existente?.imagemCapa && existente.imagemCapa !== artigo.imagemCapa) {
      await removeUploadedImage(existente.imagemCapa, "artigos");
    }

    revalidarArtigos(artigo.slug, existente?.slug);

    const mensagens: Record<StatusArtigoValue, string> = {
      RASCUNHO: "Rascunho salvo.",
      PUBLICADO: existente?.status === "PUBLICADO" ? "Artigo atualizado." : "Artigo publicado!",
      AGENDADO: "Publicação agendada.",
    };

    return {
      success: true,
      message: mensagens[artigo.status],
      artigo: {
        id: artigo.id,
        slug: artigo.slug,
        slugTravado: artigo.slugTravado,
        status: artigo.status,
        publicadoEm: artigo.publicadoEm?.toISOString() ?? null,
        agendadoPara: artigo.agendadoPara?.toISOString() ?? null,
        tempoLeitura: artigo.tempoLeitura,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return erro("Verifique os campos destacados.", {
        slug: ["Já existe um artigo com este slug."],
      });
    }
    console.error("[artigos] falha ao salvar", error);
    return erro("Não foi possível salvar o artigo.");
  }
}

