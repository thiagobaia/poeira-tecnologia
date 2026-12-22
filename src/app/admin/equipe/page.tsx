import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { ProfissionaisPlataformaShell } from "@/components/atendimento/profissionais-plataforma-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminEquipePage() {
  await requireSuperAdmin();

  const profissionais = await prisma.profissionalPlataforma.findMany({
    include: { user: { select: { email: true, createdAt: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AdminPageShell
      title="Equipe"
      description="Time interno da Poeira Tecnologia — suporte, financeiro, marketing e desenvolvimento."
    >
      <ProfissionaisPlataformaShell profissionais={profissionais} embedded />
    </AdminPageShell>
  );
}
