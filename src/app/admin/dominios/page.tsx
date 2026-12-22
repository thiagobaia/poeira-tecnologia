import { AdminContasNav } from "@/components/admin/admin-contas-nav";
import { AdminDominiosShell } from "@/components/admin/admin-dominios-shell";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";

export default async function AdminDominiosPage() {
  await requireSuperAdmin();
  return (
    <AdminPageShell
      title="Domínios"
      description="Diagnóstico e operação de todos os domínios próprios conectados."
    >
      <AdminContasNav pathname="/admin/dominios" />
      <AdminDominiosShell />
    </AdminPageShell>
  );
}
