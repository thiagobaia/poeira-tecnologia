import { AdminAfiliadosSaques } from "@/components/admin/admin-afiliados-saques";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";

/** Saque pedido é dinheiro devido: continua no admin mesmo sem a área de afiliados. */
export default async function AdminSaquesPage() {
  await requireSuperAdmin();

  return (
    <AdminPageShell title="Saques" description="Saques pedidos por afiliados, esperando pagamento.">
      <AdminAfiliadosSaques status="SOLICITADO" />
    </AdminPageShell>
  );
}
