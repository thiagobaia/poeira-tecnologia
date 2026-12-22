import { AdminContasNav } from "@/components/admin/admin-contas-nav";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { PacotesLista } from "@/components/admin/pacotes-lista";
import { Button } from "@/components/ui/button";
import { Vazio } from "@/components/admin-novo/kit";
import { Sparkles } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth-guards";
import type { TipoPacoteValue } from "@/lib/validations/pacote";
import { prisma } from "@/lib/prisma";

export default async function AdminPacotesPage() {
  await requireSuperAdmin();

  const pacotes = await prisma.pacote.findMany({
    orderBy: [{ tipo: "asc" }, { nome: "asc" }],
  });

  const pacotesSerializados = pacotes.map((pacote) => ({
    id: pacote.id,
    nome: pacote.nome,
    descricao: pacote.descricao,
    tipo: pacote.tipo as TipoPacoteValue,
    preco: pacote.preco.toString(),
    ativo: pacote.ativo,
  }));

  return (
    <AdminPageShell
      title="Pacotes"
      description="Extras que o cliente compra por cima do plano: tema novo, paleta de cores, unidade a mais, domínio próprio."
      actions={
        <Button href="/admin/pacotes/novo" className="shrink-0">
          Novo pacote
        </Button>
      }
    >
      <AdminContasNav pathname="/admin/pacotes" />
      {pacotes.length === 0 ? (
        <Vazio
          icone={<Sparkles className="size-5" aria-hidden />}
          titulo="Venda extras pros seus clientes"
          texto="Quem já assina pode querer mais: outra cara pro site, uma segunda unidade, o próprio endereço .com.br. Cada pacote vira uma compra de um clique no painel dele."
          passos={["Escolha o tipo: tema, paleta, unidade ou domínio", "Defina o preço", "O cliente vê e compra no painel dele"]}
          acao={{ href: "/admin/pacotes/novo", rotulo: "Criar pacote" }}
        />
      ) : (
        <PacotesLista pacotes={pacotesSerializados} />
      )}

    </AdminPageShell>
  );
}
