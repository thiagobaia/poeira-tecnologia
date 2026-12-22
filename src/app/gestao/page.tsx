import { StaffCargoHome } from "@/components/layout/staff-cargo-home";

export default function GestaoPage() {
  return (
    <StaffCargoHome
      cargo="ADMIN"
      descricao="Painel do cargo Admin interno (diferente do Super Admin em /admin)."
    />
  );
}
