"use server";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import {
  normalizarUsuario,
  redesSociaisSchema,
  type RedeSocial,
} from "@/lib/redes-sociais-plataforma";
import { SITE_CONFIG_DEFAULTS, SITE_CONFIG_ID } from "@/lib/site-config";
import { revalidatePath } from "next/cache";

export type RedesSociaisState = { success: boolean; message: string };

/** Salva as redes do rodapé do site da Poeira Tecnologia e atualiza as páginas em cache. */
export async function salvarRedesSociais(redes: RedeSocial[]): Promise<RedesSociaisState> {
  await requireSuperAdminAction();

  const limpas = redes
    .map((r) => ({ rede: r.rede, usuario: normalizarUsuario(r.rede, r.usuario ?? "") }))
    .filter((r) => r.usuario);
  const parsed = redesSociaisSchema.safeParse(limpas);
  if (!parsed.success) {
    return { success: false, message: "Confira as redes: alguma está com o usuário inválido." };
  }

  const defaults: Partial<typeof SITE_CONFIG_DEFAULTS> = { ...SITE_CONFIG_DEFAULTS };
  delete defaults.redesSociais;
  await prisma.siteConfig.upsert({
    where: { id: SITE_CONFIG_ID },
    update: { redesSociais: parsed.data },
    create: { ...(defaults as Omit<typeof SITE_CONFIG_DEFAULTS, "redesSociais">), id: SITE_CONFIG_ID, redesSociais: parsed.data },
  });

  // O rodapé aparece em todas as páginas públicas (estáticas com ISR).
  revalidatePath("/", "layout");
  return { success: true, message: "Redes sociais salvas." };
}
