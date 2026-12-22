import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { PacoteForm } from "@/components/admin/pacote-form";
import Link from "next/link";

export default function NovoPacotePage() {
  return (
    <AdminPageShell
      title="Novo pacote"
      description="Preencha os dados do novo pacote."
      actions={
        <Link
          href="/admin/pacotes"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para pacotes
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <PacoteForm mode="create" />
      </AdminCard>
    </AdminPageShell>
  );
}
