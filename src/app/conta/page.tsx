import { requireClientAdmin } from "@/lib/auth-guards";
import { painelDaPessoa } from "@/lib/painel-da-pessoa";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** /conta não é um painel: cada pessoa vai pro painel dela (negócio, afiliado ou Central). */
export default async function ContaIndexPage() {
  const session = await requireClientAdmin("/conta");
  const painel = await painelDaPessoa({ userId: session.user.id, accountId: session.user.accountId });
  redirect(painel.href);
}
