/** Rótulo premium da bandeira/método (UI pt-BR) — puro, sem SDK. */
export function rotuloBandeiraMp(brand?: string | null): string {
  if (!brand) return "Cartão";
  const b = brand.toLowerCase();
  switch (b) {
    case "visa":
      return "Visa";
    case "master":
    case "mastercard":
      return "Mastercard";
    case "elo":
      return "Elo";
    case "amex":
    case "american_express":
      return "Amex";
    case "hipercard":
      return "Hipercard";
    case "debvisa":
      return "Visa Débito";
    case "debmaster":
      return "Mastercard Débito";
    case "pix":
      return "Pix";
    case "bolbradesco":
    case "boleto":
    case "pec":
      return "Boleto";
    default:
      return brand.charAt(0).toUpperCase() + brand.slice(1);
  }
}
