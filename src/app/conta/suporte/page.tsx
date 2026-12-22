import { requireClientAdmin } from "@/lib/auth-guards";
import { getContaNavFlags } from "@/lib/conta-nav-flags";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ContaSuporteRedirectPage() {
  const session = await requireClientAdmin("/conta/suporte");
  const accountId = session.user.accountId;
  if (!accountId) redirect("/conta");
  const flags = await getContaNavFlags(accountId);

  if (flags.temFerramentas) redirect("/conta/ferramentas/suporte");
  if (flags.temContratos) redirect("/conta/servicos/suporte");
  redirect("/conta");
}
