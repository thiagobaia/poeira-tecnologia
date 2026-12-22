import { AdminAprendizadoModuloForm } from "@/components/admin/admin-aprendizado-modulo-form";
import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import {
  hrefAdminAprendizado,
  isAprendizadoNichoAberto,
} from "@/lib/learning-paineis";
import { isNichoValue, type NichoValue } from "@/lib/nicho";
import Link from "next/link";
import { redirect } from "next/navigation";

type NovoModuloAprendizadoPageProps = {
  searchParams: Promise<{ nicho?: string }>;
};

export default async function NovoModuloAprendizadoPage({
  searchParams,
}: NovoModuloAprendizadoPageProps) {
  const { nicho: nichoParam } = await searchParams;
  const nicho: NichoValue = isNichoValue(nichoParam) ? nichoParam : "BARBEARIA";

  if (!isAprendizadoNichoAberto(nicho)) {
    redirect(hrefAdminAprendizado({ nicho }));
  }

  return (
    <AdminPageShell
      title="Novo módulo"
      description="Depois de criar, você poderá adicionar os vídeos do módulo."
      actions={
        <Link
          href={hrefAdminAprendizado({ nicho })}
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para Como funciona
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <AdminAprendizadoModuloForm mode="create" nicho={nicho} />
      </AdminCard>
    </AdminPageShell>
  );
}
