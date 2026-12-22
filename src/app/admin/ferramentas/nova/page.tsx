import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { FerramentaForm } from "@/components/admin/ferramenta-form";
import Link from "next/link";

export default function NovaFerramentaPage() {
  return (
    <AdminPageShell
      title="Nova ferramenta"
      description="Cadastre um produto digital para a vitrine."
      actions={
        <Link
          href="/admin/ferramentas"
          className="text-[15px] text-muted hover:text-foreground"
        >
          ← Voltar
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <FerramentaForm mode="create" />
      </AdminCard>
    </AdminPageShell>
  );
}
