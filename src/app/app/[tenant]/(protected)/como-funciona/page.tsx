import { ComoFuncionaPainel } from "@/components/aprendizado/como-funciona-painel";
import { requireTenantUser } from "@/lib/auth-guards";
import { isNichoValue } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { resolveQueryScope } from "@/lib/unidade-scope";

type ComoFuncionaPageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function ComoFuncionaPage({
  params,
}: ComoFuncionaPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const { unidadeId } = await resolveQueryScope(account.id);

  const unidade = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id, ativa: true },
        select: { nicho: true, subSegmento: true },
      })
    : null;

  const nicho = isNichoValue(unidade?.nicho)
    ? unidade.nicho
    : isNichoValue(account.nicho)
      ? account.nicho
      : "BARBEARIA";

  return (
    <ComoFuncionaPainel
      painel="TENANT"
      nicho={nicho}
      subSegmento={unidade?.subSegmento}
    />
  );
}
