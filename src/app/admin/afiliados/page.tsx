import { AdminAfiliadosOverview } from "@/components/admin/admin-afiliados-overview";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { carregarAfiliadosOverview } from "@/lib/admin-afiliados-overview";

export default async function AdminAfiliadosPage() {
  await requireSuperAdmin();
  const overview = await carregarAfiliadosOverview();

  return (
    <AdminPageShell
      title="Afiliados"
      description="Quem indica seus planos, quanto trouxe e os saques pra aprovar."
    >
      <AdminAfiliadosOverview overview={overview} />
    </AdminPageShell>
  );
}
