import type { CargoPlataforma, UserRole } from "@/generated/prisma/client";
import { getCargoHomePath } from "@/lib/cargo-nav";

export function getPostLoginPath(
  role: UserRole,
  cargo?: CargoPlataforma | null,
): string {
  if (role === "SUPER_ADMIN") return "/admin";
  if (role === "ATENDENTE") {
    if (cargo) return getCargoHomePath(cargo);
    // Sem cargo no perfil: área segura neutra (não assume Suporte).
    return "/login";
  }
  // Qualquer outra conta (CLIENT_ADMIN, AFILIADO, etc.) entra no /dashboard.
  // O painel mostra vazio se ainda não houver nicho — a rota não prende no role.
  return "/dashboard";
}
