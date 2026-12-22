import { AdminAfiliadosMateriais } from "@/components/admin/admin-afiliados-materiais";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";

export default async function AdminAfiliadosMateriaisPage() {
  await requireSuperAdmin();

  const materiais = await prisma.afiliadoMaterial.findMany({
    orderBy: [{ ordem: "asc" }, { criadoEm: "desc" }],
  });

  return (
    <AdminPageShell
      title="Materiais"
      description="Banners, imagens e textos prontos que os afiliados usam na divulgação."
    >
      <AdminAfiliadosMateriais
        materiais={materiais.map((m) => ({
          id: m.id,
          titulo: m.titulo,
          descricao: m.descricao,
          tipo: m.tipo,
          texto: m.texto,
          url: m.url,
          ativo: m.ativo,
          ordem: m.ordem,
          criadoEm: m.criadoEm.toISOString(),
        }))}
      />
    </AdminPageShell>
  );
}
