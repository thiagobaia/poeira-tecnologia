import Link from "next/link";

import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { RecursoChave } from "@/components/admin/recurso-chave";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { RECURSOS, recursosLigados } from "@/lib/recursos";
import { MARCA } from "@/marca";

export const dynamic = "force-dynamic";

export default async function RecursosPage() {
  await requireSuperAdmin();
  const ligados = await recursosLigados();

  return (
    <AdminPageShell
      title="Recursos do site"
      description="Ligue o que você quer oferecer. Ligado aparece no menu do admin, na one page e ganha a página pública. Desligado some de tudo."
    >
      <div className="grid gap-4 md:grid-cols-2">
        {RECURSOS.map((r) => {
          const veio = Boolean(MARCA.bonus[r.id]);
          const ligado = ligados[r.id];
          return (
            <AdminCard key={r.id} static className="flex flex-col gap-4 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-semibold text-foreground">{r.nome}</h2>
                  <p className="mt-1 text-sm text-muted">{r.texto}</p>
                </div>
                {veio ? <RecursoChave id={r.id} nome={r.nome} ligado={ligado} /> : null}
              </div>
              {veio ? (
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
                  {ligado ? <Link href={r.admin} className="underline underline-offset-4">Gerenciar no admin</Link> : null}
                  {ligado && r.publico ? (
                    <a href={r.publico} target="_blank" rel="noreferrer" className="underline underline-offset-4">Ver a página pública</a>
                  ) : null}
                  {!ligado ? <span className="text-muted">Desligado: fora do menu e do site.</span> : null}
                </div>
              ) : (
                <p className="text-sm text-muted">Não veio no seu pacote.</p>
              )}
            </AdminCard>
          );
        })}
      </div>
    </AdminPageShell>
  );
}
