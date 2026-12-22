import { OperacoesShell } from "@/components/admin/operacoes-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";

export default async function AdminOperacoesPage() {
  await requireSuperAdmin();
  return <OperacoesShell />;
}
