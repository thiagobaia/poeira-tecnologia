import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { PlanoForm } from "@/components/admin/plano-form";
import Link from "next/link";

export default function NovoPlanoPage() {
  return (
    <AdminPageShell
      title="Novo plano"
      description="Preencha as abas para configurar o novo plano de assinatura."
      actions={
        <Link
          href="/admin/planos"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para planos
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <PlanoForm mode="create" />
      </AdminCard>
    </AdminPageShell>
  );
}
