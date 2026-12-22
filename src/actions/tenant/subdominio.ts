"use server";

import { linkPainelNoSubdominio } from "@/actions/auth/painel-handoff";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { SLUG_EM_USO, erroFormatoSlug } from "@/lib/subdominio-slug";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";
import { z } from "zod";

type Resultado = { success: boolean; message: string };

async function unidadeDoTenant(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return null;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId: account.id },
    select: {
      id: true,
      principal: true,
      subdominio: { select: { id: true, slug: true } },
    },
  });
  return unidade ? { ...unidade, accountId: account.id } : null;
}

/** Disponibilidade pro campo de endereço (validação em tempo real). */
export async function verificarSlug(
  tenantSlug: string,
  slug: string,
): Promise<{ disponivel: boolean; message: string | null }> {
  await requireTenantUserAction(tenantSlug);
  const erro = erroFormatoSlug(slug);
  if (erro) return { disponivel: false, message: erro };
  if (slug === tenantSlug) return { disponivel: true, message: null };
  const existe = await prisma.subdominio.findUnique({
    where: { slug },
    select: { id: true },
  });
  return existe
    ? { disponivel: false, message: SLUG_EM_USO }
    : { disponivel: true, message: null };
}

/**
 * Troca o slug do subdomínio da unidade. O painel mora em /app/{slug}, então
 * quem chamou precisa navegar pro endereço novo (devolvido em `slug`).
 */
export async function salvarSlug(
  tenantSlug: string,
  slug: string,
  /**
   * Caminho do painel no endereço novo: devolve em `link` o acesso já logado.
   * Vem na mesma chamada porque, trocado o endereço, ação nenhuma roda mais
   * a partir do host antigo.
   */
  destinoPainel?: string,
): Promise<Resultado & { slug?: string; link?: string | null }> {
  const erro = erroFormatoSlug(slug);
  if (erro) return { success: false, message: erro };
  const unidade = await unidadeDoTenant(tenantSlug);
  if (!unidade?.subdominio) {
    return { success: false, message: "Unidade não encontrada." };
  }
  if (unidade.subdominio.slug === slug) {
    return { success: true, message: "Endereço salvo.", slug };
  }

  const existe = await prisma.subdominio.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (existe) return { success: false, message: SLUG_EM_USO };

  try {
    await prisma.subdominio.update({
      where: { id: unidade.subdominio.id },
      data: { slug },
    });
  } catch {
    // Corrida com outro cadastro no mesmo slug (índice único).
    return { success: false, message: SLUG_EM_USO };
  }
  // Sem revalidatePath: re-renderizaria a página atual no endereço antigo
  // (já sem dono) e piscaria "página não encontrada". Quem chama navega.
  const link = destinoPainel
    ? await linkPainelNoSubdominio(slug, destinoPainel).catch(() => null)
    : undefined;
  return { success: true, message: "Endereço salvo.", slug, link };
}

const nomeSchema = z
  .string()
  .trim()
  .min(2, "Coloque o nome da barbearia.")
  .max(60, "Nome muito longo.");

/** 1ª tela da primeira entrada: o nome da barbearia (troca o "Minha Barbearia"). */
export async function salvarNomeUnidade(
  tenantSlug: string,
  nome: string,
): Promise<Resultado> {
  const parsed = nomeSchema.safeParse(nome);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0].message };
  }
  const unidade = await unidadeDoTenant(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };

  await prisma.$transaction(async (tx) => {
    await tx.unidade.update({
      where: { id: unidade.id },
      data: { nome: parsed.data },
    });
    // Conta de uma unidade só: o nome da conta acompanha (e-mails, admin).
    if (unidade.principal) {
      const total = await tx.unidade.count({
        where: { accountId: unidade.accountId },
      });
      if (total === 1) {
        await tx.account.update({
          where: { id: unidade.accountId },
          data: { nome: parsed.data },
        });
      }
    }
  });
  revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
  return { success: true, message: "Nome salvo." };
}
