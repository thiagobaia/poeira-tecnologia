import { redirect } from "next/navigation";

export default function AdminPerfilRedirect() {
  redirect("/admin/configuracoes?tab=minha-conta");
}
