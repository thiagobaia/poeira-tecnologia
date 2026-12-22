"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { AVALIACAO_PADRAO, LEMBRETE_PADRAO } from "@/lib/conversas/automaticas-texto";
import { lerChavePix } from "@/lib/pix";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const texto = z.string().trim().min(10, "A mensagem está curta demais.").max(800, "A mensagem pode ter até 800 letras.");
const entrada = z.object({
  lembreteLigado: z.boolean(),
  lembreteTexto: texto,
  avaliacaoLigada: z.boolean(),
  avaliacaoTexto: texto,
  pixChave: z.string().trim().max(77),
  pixNome: z.string().trim().max(60),
});

export async function salvarAutomaticas(tenantSlug: string, dados: z.input<typeof entrada>): Promise<{ ok: boolean; mensagem: string; pixChave?: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const lido = entrada.safeParse(dados);
  if (!lido.success) return { ok: false, mensagem: lido.error.issues[0]?.message ?? "Confira os campos." };
  const d = lido.data;
  const pix = d.pixChave ? lerChavePix(d.pixChave) : null;
  if (d.pixChave && !pix) return { ok: false, mensagem: "Essa chave Pix não parece certa. Celular vai com DDD." };
  const unidadeId = await getUnidadeIdForCreate(account.id);
  if (!unidadeId) return { ok: false, mensagem: "Escolha uma unidade primeiro." };

  // Texto igual ao padrão não é gravado: se o padrão melhorar, a pessoa ganha junto.
  const data = {
    lembreteLigado: d.lembreteLigado,
    lembreteTexto: d.lembreteTexto === LEMBRETE_PADRAO ? null : d.lembreteTexto,
    avaliacaoLigada: d.avaliacaoLigada,
    avaliacaoTexto: d.avaliacaoTexto === AVALIACAO_PADRAO ? null : d.avaliacaoTexto,
    pixChave: pix?.chave ?? null,
    pixNome: d.pixNome || null,
  };
  await prisma.tenantSiteConfig.upsert({ where: { unidadeId }, create: { unidadeId, accountId: account.id, ...data }, update: data });
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  return { ok: true, mensagem: pix ? `Salvo. Chave Pix: ${pix.tipo}.` : "Salvo.", pixChave: pix?.chave ?? "" };
}
