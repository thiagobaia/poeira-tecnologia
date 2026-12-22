import { ComoFuncionaPainel } from "@/components/aprendizado/como-funciona-painel";
import { requireClientAdmin } from "@/lib/auth-guards";

export default async function ComoFuncionaFerramentasPage() {
  await requireClientAdmin("/conta/ferramentas/como-funciona");

  return <ComoFuncionaPainel painel="FERRAMENTAS" />;
}
