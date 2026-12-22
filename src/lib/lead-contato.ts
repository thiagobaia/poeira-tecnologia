/** Lead "a gente monta pra você": helpers usados na landing e no admin. */

export const ORIGENS_LEAD = ["landing-barbearia-whatsapp"] as const;
export type OrigemLead = (typeof ORIGENS_LEAD)[number];

/** Só dígitos, sem o 55 do país (até 11: DDD + 9 dígitos). */
export function digitosWhatsapp(valor: string): string {
  let d = valor.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d.slice(0, 11);
}

/** Máscara (DD) 9XXXX-XXXX enquanto digita. */
export function mascararWhatsapp(valor: string): string {
  const d = digitosWhatsapp(valor);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Celular com DDD: 11 dígitos, o terceiro é 9. */
export function whatsappValido(d: string): boolean {
  return /^[1-9]{2}9\d{8}$/.test(d);
}

export function linkWhatsappLead(digitos: string, nomeNegocio: string): string {
  const texto = `Oi! Aqui é da Poeira Tecnologia. Vi que você quer que eu monte o sistema da ${nomeNegocio}. Me passa seus serviços e preços?`;
  return `https://wa.me/55${digitos}?text=${encodeURIComponent(texto)}`;
}
