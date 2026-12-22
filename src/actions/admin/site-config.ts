"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { SITE_CONFIG_ID } from "@/lib/site-config";
import {
  buildUploadPublicUrl,
  isUploadPathForSubdir,
  resolveUploadDiskPath,
} from "@/lib/uploads";
import { siteConfigSchema } from "@/lib/validations/site-config";
import { isConvertibleToWebp, optimizeImageToWebp } from "@/lib/image-processing";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";

export type SiteConfigActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "site");
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_BRAND_IMAGE_TYPES = new Set([
  "image/png",
  "image/webp",
  "image/svg+xml",
]);

const ALLOWED_FUNDO_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const LOGO_SLOTS = [
  { field: "logoTextoBranco", prefix: "logo-texto-branco", fileKey: "logoTextoBranco", removeKey: "removerLogoTextoBranco" },
  { field: "logoTextoPreto", prefix: "logo-texto-preto", fileKey: "logoTextoPreto", removeKey: "removerLogoTextoPreto" },
  { field: "iconeAzul", prefix: "icone-azul", fileKey: "iconeAzul", removeKey: "removerIconeAzul" },
  { field: "iconeBranco", prefix: "icone-branco", fileKey: "iconeBranco", removeKey: "removerIconeBranco" },
  { field: "iconePreto", prefix: "icone-preto", fileKey: "iconePreto", removeKey: "removerIconePreto" },
  { field: "favicon", prefix: "favicon", fileKey: "favicon", removeKey: "removerFavicon" },
] as const;

const FUNDO_SLOTS = [
  { field: "fundoBarbearia", prefix: "fundo-barbearia", fileKey: "fundoBarbearia", removeKey: "removerFundoBarbearia" },
  { field: "fundoAcademia", prefix: "fundo-academia", fileKey: "fundoAcademia", removeKey: "removerFundoAcademia" },
  { field: "fundoPetshop", prefix: "fundo-petshop", fileKey: "fundoPetshop", removeKey: "removerFundoPetshop" },
  { field: "fundoEstetica", prefix: "fundo-estetica", fileKey: "fundoEstetica", removeKey: "removerFundoEstetica" },
] as const;

function parseSiteConfigFormData(formData: FormData) {
  return {
    heroLinha1: formData.get("heroLinha1") ?? "",
    heroLinha2: formData.get("heroLinha2") ?? "",
    heroLinha3: formData.get("heroLinha3") ?? "",
    heroTextoApoio: formData.get("heroTextoApoio") ?? "",
    heroProvaSocial: formData.get("heroProvaSocial") ?? "",
    heroTransicaoSegundos: formData.get("heroTransicaoSegundos") ?? "7",
    heroUsarFundosNicho: formData.get("heroUsarFundosNicho") ?? "false",
    ...Object.fromEntries(
      LOGO_SLOTS.map((slot) => [slot.removeKey, formData.get(slot.removeKey) ?? "false"]),
    ),
    ...Object.fromEntries(
      FUNDO_SLOTS.map((slot) => [slot.removeKey, formData.get(slot.removeKey) ?? "false"]),
    ),
  };
}

function getImageExtension(file: File): string {
  switch (file.type) {
    case "image/svg+xml":
      return "svg";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "png";
  }
}

async function saveSiteImage(
  file: File,
  prefix: string,
  allowedTypes: Set<string>,
  invalidTypeMessage: string,
  options: { maxWidth?: number } = {},
): Promise<string> {
  if (!allowedTypes.has(file.type)) {
    throw new Error(invalidTypeMessage);
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Imagem muito grande. O limite é 5 MB.");
  }

  await mkdir(UPLOAD_DIR, { recursive: true });

  let buffer: Buffer<ArrayBufferLike> = Buffer.from(await file.arrayBuffer());
  let extension = getImageExtension(file);

  if (file.type === "image/svg+xml") {
    const svg = buffer.toString("utf8");
    if (/<script/i.test(svg) || /on\w+\s*=/i.test(svg) || /javascript:/i.test(svg)) {
      throw new Error("SVG inválido.");
    }
  } else if (isConvertibleToWebp(file.type)) {
    const optimized = await optimizeImageToWebp(buffer, {
      maxWidth: options.maxWidth,
    });
    buffer = optimized.buffer;
    extension = optimized.extension;
  }

  const filename = `${prefix}-${Date.now()}.${extension}`;
  await writeFile(path.join(UPLOAD_DIR, filename), buffer);

  return buildUploadPublicUrl(`site/${filename}`);
}

async function saveLogoImage(file: File, prefix: string): Promise<string> {
  return saveSiteImage(
    file,
    prefix,
    ALLOWED_BRAND_IMAGE_TYPES,
    "Formato de imagem não suportado. Use PNG, WebP ou SVG.",
    { maxWidth: 600 },
  );
}

async function saveFundoImage(file: File, prefix: string): Promise<string> {
  return saveSiteImage(
    file,
    prefix,
    ALLOWED_FUNDO_IMAGE_TYPES,
    "Formato de imagem não suportado. Use JPG, PNG ou WebP.",
    { maxWidth: 1920 },
  );
}

async function removeSiteImageFile(imagePath: string | null | undefined) {
  if (!isUploadPathForSubdir(imagePath, "site")) {
    return;
  }

  const diskPath = resolveUploadDiskPath(imagePath!);

  if (!diskPath) {
    return;
  }

  try {
    await unlink(diskPath);
  } catch {
    // Arquivo já removido ou inexistente.
  }
}

function parseRemoveFlag(value: FormDataEntryValue | null): boolean {
  return value === "true";
}

export async function salvarSiteConfig(
  _prevState: SiteConfigActionState,
  formData: FormData,
): Promise<SiteConfigActionState> {
  await requireSuperAdminAction();

  const parsed = siteConfigSchema.safeParse(parseSiteConfigFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const existing = await prisma.siteConfig.findUnique({
    where: { id: SITE_CONFIG_ID },
  });

  const logoValues: Record<(typeof LOGO_SLOTS)[number]["field"], string | null> = {
    logoTextoBranco: existing?.logoTextoBranco ?? null,
    logoTextoPreto: existing?.logoTextoPreto ?? null,
    iconeAzul: existing?.iconeAzul ?? null,
    iconeBranco: existing?.iconeBranco ?? null,
    iconePreto: existing?.iconePreto ?? null,
    favicon: existing?.favicon ?? null,
  };

  const fundoValues: Record<(typeof FUNDO_SLOTS)[number]["field"], string | null> = {
    fundoBarbearia: existing?.fundoBarbearia ?? null,
    fundoAcademia: existing?.fundoAcademia ?? null,
    fundoPetshop: existing?.fundoPetshop ?? null,
    fundoEstetica: existing?.fundoEstetica ?? null,
  };

  try {
    for (const slot of LOGO_SLOTS) {
      const currentValue = logoValues[slot.field];

      if (parseRemoveFlag(formData.get(slot.removeKey))) {
        await removeSiteImageFile(currentValue);
        logoValues[slot.field] = null;
        continue;
      }

      const file = formData.get(slot.fileKey);
      if (file instanceof File && file.size > 0) {
        await removeSiteImageFile(currentValue);
        logoValues[slot.field] =
          slot.field === "favicon"
            ? await saveSiteImage(
                file,
                slot.prefix,
                ALLOWED_BRAND_IMAGE_TYPES,
                "Formato de imagem não suportado. Use PNG, WebP ou SVG.",
              )
            : await saveLogoImage(file, slot.prefix);
      }
    }

    for (const slot of FUNDO_SLOTS) {
      const currentValue = fundoValues[slot.field];

      if (parseRemoveFlag(formData.get(slot.removeKey))) {
        await removeSiteImageFile(currentValue);
        fundoValues[slot.field] = null;
        continue;
      }

      const file = formData.get(slot.fileKey);
      if (file instanceof File && file.size > 0) {
        await removeSiteImageFile(currentValue);
        fundoValues[slot.field] = await saveFundoImage(file, slot.prefix);
      }
    }

    // Campos do hero não são mais editáveis (home tem copy fixa): só entram na criação.
    const heroData = {
      heroLinha1: parsed.data.heroLinha1,
      heroLinha2: parsed.data.heroLinha2,
      heroLinha3: parsed.data.heroLinha3,
      heroTextoApoio: parsed.data.heroTextoApoio,
      heroProvaSocial: parsed.data.heroProvaSocial,
      heroTransicaoSegundos: parsed.data.heroTransicaoSegundos,
      heroUsarFundosNicho: parsed.data.heroUsarFundosNicho,
    };

    const data = {
      corDestaque: existing?.corDestaque ?? "#D4A04E",
      imagemHero: existing?.imagemHero ?? null,
      ...logoValues,
      ...fundoValues,
    };

    await prisma.siteConfig.upsert({
      where: { id: SITE_CONFIG_ID },
      create: { id: SITE_CONFIG_ID, ...heroData, ...data },
      update: data,
    });

    revalidatePath("/");
    revalidatePath("/cadastro");
    revalidatePath("/admin/site");
    revalidatePath("/admin/configuracoes");

    return {
      success: true,
      message: "Configurações do site salvas com sucesso!",
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível salvar as configurações. Tente novamente.";

    return {
      success: false,
      message,
    };
  }
}
