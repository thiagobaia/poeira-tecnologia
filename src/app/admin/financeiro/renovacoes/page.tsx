import { AdminFinanceiroRenovacoes } from "@/components/admin/admin-financeiro-renovacoes";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { listarRenovacoesAdmin } from "@/lib/admin-financeiro";
import { requireSuperAdmin } from "@/lib/auth-guards";

const PAGE_SIZE = 25;

type Props = { searchParams: Promise<{ page?: string }> };

export default async function AdminFinanceiroRenovacoesPage({ searchParams }: Props) {
  await requireSuperAdmin();
  const { page: pageRaw } = await searchParams;
  const page = Math.max(1, Number(pageRaw ?? "1") || 1);
  const { itens, total } = await listarRenovacoesAdmin(page, PAGE_SIZE);

  return (
    <AdminPageShell
      title="Renovações"
      description="Assinaturas, próxima cobrança e falhas de renovação."
    >
      <AdminFinanceiroRenovacoes
        itens={itens}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
      />
    </AdminPageShell>
  );
}
