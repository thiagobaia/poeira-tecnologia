import { ComoFuncionaPainel } from "@/components/aprendizado/como-funciona-painel";
import { requireClientAdmin } from "@/lib/auth-guards";

export default async function ComoFuncionaServicosPage() {
  await requireClientAdmin("/conta/servicos/como-funciona");

  return <ComoFuncionaPainel painel="SERVICOS" />;
}
