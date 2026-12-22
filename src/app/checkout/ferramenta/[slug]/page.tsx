import { chave } from "@/lib/chaves";
import { CheckoutFerramentaShell } from "@/components/checkout/checkout-ferramenta-shell";
import { CheckoutHeader } from "@/components/checkout/checkout-header";
import { vincularAfiliadoDaContaLogada } from "@/lib/afiliado-cookie-sessao";
import { requireClientAdmin } from "@/lib/auth-guards";
import { ensureClienteAccount } from "@/lib/ensure-account";
import { ferramentaEhGratuita } from "@/lib/ferramentas";
import { concederFerramentaGratuita } from "@/lib/ferramentas-pagamento";
import { prisma } from "@/lib/prisma";
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ volta?: string }> };

export default async function CheckoutFerramentaPage({ params, searchParams }: Props) {
  const { slug } = await params;
  // Veio da loja da Central: voltar e "pronto" ficam na Central (nada de página pública).
  const daCentral = (await searchParams).volta === "central";
  const voltar = `/ferramentas/${slug}`;
  const minhas = "/conta/ferramentas/minhas";
  const session = await requireClientAdmin(`/checkout/ferramenta/${slug}${daCentral ? "?volta=central" : ""}`);
  const accountId = session.user.accountId
    ?? (await ensureClienteAccount(session.user.id));
  if (!accountId) redirect(voltar);
  await vincularAfiliadoDaContaLogada(accountId);

  const [ferramenta, account, logos] = await Promise.all([
    prisma.ferramenta.findUnique({
      where: { slug, ativa: true },
      select: { id: true, nome: true, preco: true },
    }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: { email: true, cpf: true },
    }),
    resolveSiteBrandLogos(await getSiteConfig()),
  ]);

  if (!ferramenta || !account) notFound();

  const jaPaga = await prisma.compraFerramenta.findFirst({
    where: {
      accountId,
      ferramentaId: ferramenta.id,
      status: "PAGO",
    },
    select: { id: true },
  });
  if (jaPaga) {
    redirect(minhas);
  }

  if (ferramentaEhGratuita(ferramenta.preco.toString())) {
    await concederFerramentaGratuita({
      accountId,
      ferramentaId: ferramenta.id,
    });
    redirect(minhas);
  }

  const mpPublicKey = chave("NEXT_PUBLIC_MP_PUBLIC_KEY")?.trim();
  if (!mpPublicKey) {
    redirect(voltar);
  }

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <CheckoutHeader logos={logos} voltarHref={voltar} voltarTexto={daCentral ? "Voltar ao projeto" : "Voltar à ferramenta"} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <CheckoutFerramentaShell
          slug={slug}
          nome={ferramenta.nome}
          valor={Number(ferramenta.preco)}
          accountEmail={account.email}
          accountCpf={account.cpf}
          mpPublicKey={mpPublicKey}
          daCentral={daCentral}
        />
      </main>
    </div>
  );
}
