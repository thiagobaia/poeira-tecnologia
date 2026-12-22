import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-app-path";
import { revalidatePath } from "next/cache";

/** Invalida o painel do cliente e as páginas públicas dos tenants da conta. */
export async function revalidateUnidadePublicViews(accountId: string) {
  revalidatePath("/dashboard", "layout");

  const subdominios = await prisma.subdominio.findMany({
    where: { accountId },
    select: { slug: true },
  });

  for (const { slug } of subdominios) {
    revalidatePath(getTenantAppPath(slug, ""), "layout");
  }
}

/** Revalida página pública + layout do painel do tenant (slug conhecido). */
export function revalidateTenantPublicPaths(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
  revalidatePath("/dashboard", "layout");
}
