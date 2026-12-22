import { somenteDigitos } from "@/lib/document-mask";

/** Telefone BR válido: 10 (fixo) ou 11 (celular) dígitos, sem DDI. */
export function validarTelefoneBR(value: string): boolean {
  const digits = somenteDigitos(value);

  if (digits.length === 10 || digits.length === 11) {
    return true;
  }

  if (digits.length === 12 || digits.length === 13) {
    const local = digits.startsWith("55") ? digits.slice(2) : digits.slice(-11);
    return local.length === 10 || local.length === 11;
  }

  return false;
}

export type CampoValidacaoEstado = "idle" | "valid" | "invalid";

export function validacaoTelefoneEstado(value: string): CampoValidacaoEstado {
  const trimmed = value.trim();
  if (!trimmed) {
    return "idle";
  }
  return validarTelefoneBR(trimmed) ? "valid" : "invalid";
}
