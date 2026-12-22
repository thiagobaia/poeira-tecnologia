import { redirect } from "next/navigation"

/** Alias amigável para a aba Meu plano do dashboard. */
export default function MeuPlanoPage() {
  redirect("/dashboard?aba=plano")
}
