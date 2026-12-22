import { Atualizacoes } from "@/components/admin/atualizacoes";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { conexao, consultarLoja } from "@/lib/atualizacoes";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { MARCA } from "@/marca";
import { VERSAO } from "@/versao";

export const dynamic = "force-dynamic";
export const metadata = { title: "Atualizações" };

export default async function AtualizacoesPage() {
  await requireSuperAdmin();
  const c = await conexao();
  const situacao = await consultarLoja(c);
  // Abre a montagem já com a marca deste sistema. Vai depois do #, que não sai do navegador.
  const { empresa, cor, letra, titulo, apoio, responsavel, email, dominio, cidade, whatsapp, instagram, nichos } = MARCA;
  const bonus = Object.entries(MARCA.bonus).filter(([, tem]) => tem).map(([id]) => id);
  const marca = { empresa, cor, letra, titulo, apoio, responsavel, email, dominio, cidade, whatsapp, instagram, nichos, bonus };
  const montar = c ? `${c.url}/montar#${new URLSearchParams({ acesso: c.acesso, atualizar: "1", marca: JSON.stringify(marca) })}` : "";

  return (
    <AdminPageShell title="Atualizações" description="O que saiu de novo e o seu bônus. Só você vê esta tela.">
      <Atualizacoes situacao={situacao} versao={VERSAO.id} montar={montar} />
    </AdminPageShell>
  );
}
