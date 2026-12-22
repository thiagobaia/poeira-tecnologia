import { CrmView } from "@/components/crm-plataforma/crm-view";
import { requireSuperAdmin } from "@/lib/auth-guards";

export const metadata = { title: "Atendimento" };

export default async function AdminAtendimentoPage() {
  await requireSuperAdmin();
  return <CrmView />;
}
