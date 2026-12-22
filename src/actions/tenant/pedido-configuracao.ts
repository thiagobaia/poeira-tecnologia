"use server";

import { notificarAdmin } from "@/lib/admin-notificacoes";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

/** Dono clicou em "Chamar no WhatsApp" na faixa "a gente configura pra você". */
export async function registrarPedidoConfiguracao(tenantSlug: string): Promise<void> {
  const { session, account } = await requireTenantUserAction(tenantSlug);
  if (session.user.acessoAdmin) return;

  const unidade = await prisma.unidade.findFirst({
    where: { accountId: account.id, ativa: true, subdominio: { slug: tenantSlug } },
    orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    select: { nome: true },
  });
  const nome = unidade?.nome ?? account.nome;
  const dia = new Date().toISOString().slice(0, 10);

  await notificarAdmin({
    tipo: "PEDIU_CONFIGURACAO",
    titulo: `Pediu configuração: ${nome}`,
    descricao: account.email,
    url: `/admin/contas?busca=${encodeURIComponent(account.email)}`,
    chave: `pediu-configuracao:${account.id}:${dia}`,
  });
}
