import { StaffSuporteShell } from "@/components/staff/staff-suporte-shell";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import { carregarChamadosStaff } from "@/lib/staff-suporte-data";

export default async function ComercialSuportePage() {
  const sessao = await requireComercialOuAdmin();
  const data = await carregarChamadosStaff({
    cargo: "COMERCIAL",
    userId: sessao.userId,
  });

  return (
    <StaffSuporteShell
      cargo="COMERCIAL"
      basePath="/comercial/suporte"
      painelLabel="Comercial"
      versao={data.versao}
      recebidos={data.recebidos}
      meus={data.meus}
    />
  );
}
