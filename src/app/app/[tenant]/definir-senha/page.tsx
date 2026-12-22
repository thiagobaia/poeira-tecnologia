import { DefinirSenhaForm } from "@/components/tenant/definir-senha-form";
import { requireTenantUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Defina sua senha",
  robots: { index: false, follow: false },
};

/** Conta do contato frio: troca da senha temporária antes de qualquer tela. */
export default async function DefinirSenhaPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant } = await params;
  const { session, account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const painel = resolveTenantHref(basePath, "/painel");
  const usuario = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { mustChangePassword: true },
  });
  if (!usuario?.mustChangePassword) redirect(painel);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-sm">
        <p className="text-sm font-semibold text-accent">{account.nome}</p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">Defina sua senha</h1>
        <p className="mt-2 text-sm text-aco">
          Você entrou com uma senha temporária. Escolha a sua pra continuar.
        </p>
        <DefinirSenhaForm destino={`${painel}?chegou=1`} />
      </div>
    </main>
  );
}
