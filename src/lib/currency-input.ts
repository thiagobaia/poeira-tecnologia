export function formatarMoedaDigitando(digits: string): string {
  const apenasDigitos = digits.replace(/\D/g, "");

  if (!apenasDigitos) {
    return "";
  }

  const centavos = Number(apenasDigitos);
  const reais = centavos / 100;

  return reais.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function moedaDigitosParaNumero(digits: string): number {
  const apenasDigitos = digits.replace(/\D/g, "");

  if (!apenasDigitos) {
    return 0;
  }

  return Number(apenasDigitos) / 100;
}

export function numeroParaMoedaDigitos(valor: number | string): string {
  const numero = Number(valor);

  if (Number.isNaN(numero) || numero <= 0) {
    return "";
  }

  return Math.round(numero * 100).toString();
}
