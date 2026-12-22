/** Remove formatação e retorna apenas os 11 dígitos, ou string vazia. */
export function normalizarCpf(cpf: string): string {
  return cpf.replace(/\D/g, "");
}

/** Valida CPF com algoritmo de dígito verificador (aceita com ou sem máscara). */
export function validarCpf(cpf: string): boolean {
  const digits = normalizarCpf(cpf);

  if (digits.length !== 11) {
    return false;
  }

  if (/^(\d)\1{10}$/.test(digits)) {
    return false;
  }

  const calcularDigito = (base: string, pesoInicial: number) => {
    const soma = base
      .split("")
      .reduce((acc, digit, index) => acc + Number(digit) * (pesoInicial - index), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  const primeiroDigito = calcularDigito(digits.slice(0, 9), 10);
  const segundoDigito = calcularDigito(digits.slice(0, 10), 11);

  return (
    primeiroDigito === Number(digits[9]) && segundoDigito === Number(digits[10])
  );
}

/** Formata 11 dígitos como 000.000.000-00 para exibição. */
export function formatarCpf(cpf: string): string {
  const digits = normalizarCpf(cpf);

  if (digits.length !== 11) {
    return cpf;
  }

  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}
