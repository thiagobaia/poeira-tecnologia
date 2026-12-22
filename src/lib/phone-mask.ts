export function formatarTelefoneExibicao(telefone: string): string {
  const digits = telefone.replace(/\D/g, "");
  if (!digits) {
    return telefone;
  }

  if (digits.length === 12 || digits.length === 13) {
    const local = digits.startsWith("55") ? digits.slice(2) : digits.slice(-11);
    return mascaraTelefoneBR(local);
  }

  return mascaraTelefoneBR(digits);
}

export function mascaraTelefoneBR(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);

  if (digits.length === 0) {
    return "";
  }

  if (digits.length <= 2) {
    return `(${digits}`;
  }

  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }

  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }

  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}
