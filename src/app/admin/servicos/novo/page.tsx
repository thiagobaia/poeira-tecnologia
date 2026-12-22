import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { ServicoPlataformaForm } from "@/components/admin/servico-plataforma-form";
import Link from "next/link";

export default function NovoServicoPlataformaPage() {
  return (
    <AdminPageShell
      title="Novo serviço"
      description="Cadastre um item da vitrine pública. O preço fica só no contrato."
      actions={
        <Link href="/admin/servicos" className="text-[15px] text-muted hover:text-foreground">
          ← Voltar
        </Link>
      }
    >
      <AdminCard static className="p-5">
        <ServicoPlataformaForm mode="create" />
      </AdminCard>
    </AdminPageShell>
  );
}
