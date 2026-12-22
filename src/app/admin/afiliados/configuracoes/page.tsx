import { AdminAfiliadosConfiguracoes } from "@/components/admin/admin-afiliados-configuracoes";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminAfiliadosConfiguracoesPage() {
  await requireSuperAdmin();

  const niveis = await prisma.nivelComissao.findMany({ orderBy: { nivel: "asc" } });

  return (
    <AdminPageShell
      title="Configurações"
      description="Níveis de comissão do programa de afiliados. Nome, porcentagem e mínimo de clientes por nível."
    >
      <AdminAfiliadosConfiguracoes
        niveis={niveis.map((n) => ({
          id: n.id,
          nivel: n.nivel,
          nome: n.nome,
          percentual: n.percentual.toString(),
          clientesMinimos: n.clientesMinimos,
        }))}
      />
    </AdminPageShell>
  );
}
