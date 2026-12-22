import { StaffSuporteShell } from "@/components/staff/staff-suporte-shell";
import { auth } from "@/lib/auth";
import { carregarChamadosStaff } from "@/lib/staff-suporte-data";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export default async function AtendimentoPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  let userId = session.user.id;
  let cargo: "SUPORTE" = "SUPORTE";

  if (session.user.role === "ATENDENTE") {
    const profissional = await prisma.profissionalPlataforma.findFirst({
      where: { userId: session.user.id, ativo: true },
      select: { cargo: true, userId: true },
    });
    if (!profissional || profissional.cargo !== "SUPORTE") {
      redirect("/login");
    }
    userId = profissional.userId;
  }

  const data = await carregarChamadosStaff({ cargo, userId });

  return (
    <StaffSuporteShell
      cargo="SUPORTE"
      basePath="/atendimento/chamados"
      painelLabel="Suporte"
      versao={data.versao}
      recebidos={data.recebidos}
      meus={data.meus}
    />
  );
}
