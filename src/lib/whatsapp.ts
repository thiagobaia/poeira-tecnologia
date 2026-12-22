export function normalizarTelefoneWhatsApp(telefone: string) {
  const digits = telefone.replace(/\D/g, "");

  if (digits.length === 0) {
    return "";
  }

  if (digits.startsWith("55") && digits.length >= 12) {
    return digits;
  }

  return `55${digits}`;
}

/** Normaliza número BR para JID Baileys: 12 dígitos (55 + DDD + 8), sem o 9º dígito móvel. */
export function normalizeBrazilWhatsappNumber(phone: string): string {
  let digits = phone.replace(/\D/g, "");

  if (!digits) throw new Error("Telefone inválido.");

  while (digits.startsWith("0") && digits.length > 1) {
    digits = digits.slice(1);
  }

  if (!digits.startsWith("55")) {
    if (digits.length < 10) throw new Error("Telefone inválido.");
    digits = `55${digits}`;
  }

  if (digits.length === 13 && digits[4] === "9") {
    digits = digits.slice(0, 4) + digits.slice(5);
  }

  if (digits.length !== 12 || !digits.startsWith("55")) {
    throw new Error("Telefone inválido.");
  }

  return digits;
}

export function buildWhatsAppLink(telefone: string, mensagem: string) {
  const numero = normalizarTelefoneWhatsApp(telefone);

  if (!numero) {
    return "";
  }

  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
}

export function formatarNumeroWhatsAppExibicao(numero: string) {
  const digits = numero.replace(/\D/g, "");

  if (digits.length >= 12 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);

    if (rest.length === 9) {
      return `+55 (${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
    }

    if (rest.length === 8) {
      return `+55 (${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
    }
  }

  return numero.startsWith("+") ? numero : `+${digits}`;
}

export function formatarJidWhatsApp(telefone: string) {
  try {
    const numero = normalizeBrazilWhatsappNumber(telefone);
    return `${numero}@s.whatsapp.net`;
  } catch {
    return "";
  }
}
