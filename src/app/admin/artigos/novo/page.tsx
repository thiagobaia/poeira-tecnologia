import { ArtigoEditor } from "@/components/admin/artigo-editor";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import Link from "next/link";

export default function NovoArtigoPage() {
  return (
    <AdminPageShell
      title="Novo artigo"
      actions={
        <Link
          href="/admin/artigos"
          className="text-sm text-muted transition-colors hover:text-foreground"
        >
          ← Voltar para Artigos
        </Link>
      }
    >
      <ArtigoEditor />
    </AdminPageShell>
  );
}
