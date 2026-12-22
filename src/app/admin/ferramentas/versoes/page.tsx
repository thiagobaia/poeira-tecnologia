import { redirect } from "next/navigation";

/**
 * Rota mantida apenas por compatibilidade — o gerenciamento de versões
 * agora vive dentro da edição de cada ferramenta (aba Versões).
 */
export default function AdminFerramentasVersoesRedirect() {
  redirect("/admin/ferramentas");
}
