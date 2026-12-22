import { enviarEmailBoasVindas } from "@/lib/email";
import { prisma } from "@/lib/prisma";

/**
 * Conta do quiz: o boas-vindas espera o fim da primeira entrada, quando o
 * endereço ({slug}.poeira.tech) já é o definitivo.
 */
export async function enviarBoasVindasPosPrimeiraEntrada(unidadeId: string) {
  const unidade = await prisma.unidade.findUnique({
    where: { id: unidadeId },
    select: {
      nome: true,
      subdominio: { select: { slug: true } },
      account: {
        select: {
          email: true,
          trialExpiraEm: true,
          users: {
            where: { role: "CLIENT_ADMIN" },
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { nome: true, email: true },
          },
          subscriptions: {
            orderBy: { criadaEm: "desc" },
            take: 1,
            select: { plan: { select: { nome: true } } },
          },
        },
      },
    },
  });
  const slug = unidade?.subdominio?.slug;
  if (!unidade || !slug) return;
  const dono = unidade.account.users[0];
  const dias = unidade.account.trialExpiraEm
    ? Math.max(
        1,
        Math.ceil((unidade.account.trialExpiraEm.getTime() - Date.now()) / 86_400_000),
      )
    : undefined;
  await enviarEmailBoasVindas({
    para: dono?.email ?? unidade.account.email,
    nome: dono?.nome?.trim().split(/\s+/)[0] || unidade.nome,
    negocio: unidade.nome,
    subdominio: slug,
    nomePlano: unidade.account.subscriptions[0]?.plan.nome ?? "Trial",
    trialDias: dias,
  });
}
