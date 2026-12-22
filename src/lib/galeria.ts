import { prisma } from "@/lib/prisma";
import {
  GALERIA_MAX_FOTOS,
  GALERIA_SEGMENTOS_ORDEM,
  GALERIA_UPLOAD_SUBDIR,
  GALERIA_UPLOAD_SUBDIR_LEGACY,
  galeriaPadraoBarbeariaUrls,
  isGaleriaPadraoBarbeariaPath,
  type GaleriaNichoFotoItem,
} from "@/lib/galeria-paths";
import { isNichoValue, type NichoValue } from "@/lib/nicho";
import {
  isUploadPathForSubdir,
  removeUploadedImage,
  saveUploadedImage,
} from "@/lib/uploads";

export {
  GALERIA_MAX_FOTOS,
  GALERIA_PADRAO_BARBEARIA_COUNT,
  GALERIA_SEGMENTOS_ORDEM,
  GALERIA_UPLOAD_SUBDIR,
  galeriaPadraoBarbeariaUrls,
  isGaleriaPadraoBarbeariaPath,
} from "@/lib/galeria-paths";

export type GaleriaNichoFoto = {
  id: string;
  url: string;
  ordem: number;
  segmento: NichoValue;
  ativa: boolean;
};

function toNicho(segmento: string): NichoValue | null {
  return isNichoValue(segmento) ? segmento : null;
}

const GALERIA_MIME_PERMITIDOS = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function toGaleriaNichoFotoItem(
  foto: Pick<GaleriaNichoFoto, "id" | "url" | "ordem">,
): GaleriaNichoFotoItem {
  return {
    id: foto.id,
    url: foto.url,
    ordem: foto.ordem,
  };
}

export type UploadGaleriaNichoResultado = {
  success: boolean;
  message: string;
  fotos: GaleriaNichoFotoItem[];
};

export async function garantirGaleriaNichoPadrao(): Promise<void> {
  const count = await prisma.galeriaNicho.count({
    where: { segmento: "BARBEARIA" },
  });
  if (count > 0) return;

  const urls = galeriaPadraoBarbeariaUrls();
  await prisma.galeriaNicho.createMany({
    data: urls.map((url, index) => ({
      segmento: "BARBEARIA",
      url,
      ordem: index,
      ativa: true,
    })),
    skipDuplicates: true,
  });
}

export async function listarGaleriaNichoPorSegmento(
  segmento: NichoValue,
  onlyAtivas = true,
): Promise<GaleriaNichoFoto[]> {
  await garantirGaleriaNichoPadrao();

  const fotos = await prisma.galeriaNicho.findMany({
    where: {
      segmento,
      ...(onlyAtivas ? { ativa: true } : {}),
    },
    orderBy: [{ ordem: "asc" }, { createdAt: "asc" }],
    select: { id: true, url: true, ordem: true, segmento: true, ativa: true },
  });

  return fotos.flatMap((foto) => {
    const nicho = toNicho(foto.segmento);
    if (!nicho) return [];
    return [{ ...foto, segmento: nicho }];
  });
}

export async function listarGaleriaNichoAgrupada(): Promise<
  Record<NichoValue, GaleriaNichoFoto[]>
> {
  const grouped = Object.fromEntries(
    GALERIA_SEGMENTOS_ORDEM.map((nicho) => [nicho, [] as GaleriaNichoFoto[]]),
  ) as Record<NichoValue, GaleriaNichoFoto[]>;

  try {
    await garantirGaleriaNichoPadrao();

    const fotos = await prisma.galeriaNicho.findMany({
      where: { ativa: true },
      orderBy: [{ ordem: "asc" }, { createdAt: "asc" }],
      select: { id: true, url: true, ordem: true, segmento: true, ativa: true },
    });

    for (const foto of fotos) {
      const nicho = toNicho(foto.segmento);
      if (!nicho || typeof foto.url !== "string" || !foto.url.trim()) continue;
      grouped[nicho].push({ ...foto, segmento: nicho });
    }
  } catch (error) {
    console.error("Falha ao listar galeria por nicho:", error);
  }

  return grouped;
}

export async function listarGaleriaUrlsPorNicho(
  nicho: string | null | undefined,
): Promise<string[]> {
  const segmento = isNichoValue(nicho) ? nicho : "BARBEARIA";
  const fotos = await listarGaleriaNichoPorSegmento(segmento, true);
  return fotos.map((foto) => foto.url).filter((url) => url.trim().length > 0);
}

export async function contarGaleriaNicho(segmento: NichoValue): Promise<number> {
  return prisma.galeriaNicho.count({ where: { segmento } });
}

export async function criarGaleriaNichoFoto(
  segmento: NichoValue,
  url: string,
): Promise<GaleriaNichoFoto> {
  const trimmed = url.trim();
  const count = await prisma.galeriaNicho.count({ where: { segmento } });
  if (count >= GALERIA_MAX_FOTOS) {
    throw new Error(`A galeria aceita no máximo ${GALERIA_MAX_FOTOS} fotos.`);
  }

  const maxOrdem = await prisma.galeriaNicho.aggregate({
    where: { segmento },
    _max: { ordem: true },
  });

  const foto = await prisma.galeriaNicho.create({
    data: {
      segmento,
      url: trimmed,
      ordem: (maxOrdem._max.ordem ?? -1) + 1,
      ativa: true,
    },
    select: { id: true, url: true, ordem: true, segmento: true, ativa: true },
  });

  const nicho = toNicho(foto.segmento) ?? segmento;
  return { ...foto, segmento: nicho };
}

export async function processarUploadGaleriaNicho(
  segmento: NichoValue,
  files: File[],
): Promise<UploadGaleriaNichoResultado> {
  const validos = files.filter((file) => file.size > 0);
  if (validos.length === 0) {
    return {
      success: false,
      message: "Selecione uma imagem para enviar.",
      fotos: [],
    };
  }

  const remaining = GALERIA_MAX_FOTOS - (await contarGaleriaNicho(segmento));
  if (remaining <= 0) {
    return {
      success: false,
      message: `A galeria aceita no máximo ${GALERIA_MAX_FOTOS} fotos por segmento.`,
      fotos: [],
    };
  }

  const toUpload = validos.slice(0, remaining);
  let uploaded = 0;

  try {
    for (const file of toUpload) {
      if (!GALERIA_MIME_PERMITIDOS.has(file.type)) {
        return {
          success: false,
          message: "Formato não suportado. Use JPG, PNG ou WebP.",
          fotos: [],
        };
      }
      const url = await saveUploadedImage(
        file,
        GALERIA_UPLOAD_SUBDIR,
        "galeria-nicho",
      );
      await criarGaleriaNichoFoto(segmento, url);
      uploaded += 1;
    }
  } catch (error) {
    const fotos = (await listarGaleriaNichoPorSegmento(segmento, false)).map(
      toGaleriaNichoFotoItem,
    );
    return {
      success: uploaded > 0,
      message:
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a foto.",
      fotos,
    };
  }

  const fotos = (await listarGaleriaNichoPorSegmento(segmento, false)).map(
    toGaleriaNichoFotoItem,
  );

  if (validos.length > remaining) {
    return {
      success: true,
      message: `${uploaded} foto(s) enviada(s). Limite de ${GALERIA_MAX_FOTOS} atingido.`,
      fotos,
    };
  }

  return {
    success: true,
    message:
      uploaded === 1
        ? "Foto adicionada à galeria."
        : `${uploaded} fotos adicionadas à galeria.`,
    fotos,
  };
}

export async function removerArquivoGaleriaNicho(url: string) {
  if (isGaleriaPadraoBarbeariaPath(url)) return;

  if (isUploadPathForSubdir(url, GALERIA_UPLOAD_SUBDIR)) {
    await removeUploadedImage(url, GALERIA_UPLOAD_SUBDIR);
    return;
  }

  if (isUploadPathForSubdir(url, GALERIA_UPLOAD_SUBDIR_LEGACY)) {
    await removeUploadedImage(url, GALERIA_UPLOAD_SUBDIR_LEGACY);
  }
}

export async function removerUrlDosHeroGlobal(url: string) {
  const configs = await prisma.tenantSiteConfig.findMany({
    where: {
      OR: [
        { fotosHero: { has: url } },
        { fotoCapa: url },
        { galeriaFotosPublicas: { has: url } },
      ],
    },
    select: {
      unidadeId: true,
      fotosHero: true,
      fotoCapa: true,
      galeriaFotosPublicas: true,
    },
  });

  for (const config of configs) {
    const fotosHero = config.fotosHero.filter((item) => item !== url);
    const galeriaFotosPublicas = config.galeriaFotosPublicas.filter(
      (item) => item !== url,
    );
    if (
      fotosHero.length === config.fotosHero.length &&
      galeriaFotosPublicas.length === config.galeriaFotosPublicas.length &&
      config.fotoCapa !== url
    ) {
      continue;
    }

    await prisma.tenantSiteConfig.update({
      where: { unidadeId: config.unidadeId },
      data: {
        fotosHero,
        galeriaFotosPublicas,
        fotoCapa:
          config.fotoCapa === url ? (fotosHero[0] ?? null) : config.fotoCapa,
      },
    });
  }
}

export function isProtectedGalleryPath(path: string) {
  return (
    isGaleriaPadraoBarbeariaPath(path) ||
    isUploadPathForSubdir(path, GALERIA_UPLOAD_SUBDIR) ||
    isUploadPathForSubdir(path, GALERIA_UPLOAD_SUBDIR_LEGACY)
  );
}
