import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Página indisponível",
  robots: { index: false, follow: false },
};

/** Demo do contato frio que passou do prazo: só o nome do negócio. */
export default async function PaginaIndisponivel({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant } = await params;
  const sub = await prisma.subdominio.findUnique({
    where: { slug: tenant },
    select: { account: { select: { nome: true } } },
  });
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f7f5f2] px-6 text-center">
      {sub?.account ? <h1 className="text-3xl font-bold text-[#1a1c1e]">{sub.account.nome}</h1> : null}
      <p className="text-base text-[#5a626b]">Página indisponível.</p>
    </main>
  );
}
