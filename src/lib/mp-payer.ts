/**
 * Monta payer / items / additional_info recomendados pelo Mercado Pago
 * para melhorar a "Qualidade da integração" e reduzir recusas antifraude.
 * Campos vazios/null são omitidos (nunca enviados).
 */

export type ContaMpPayer = {
  email: string;
  nome: string;
  cpf?: string | null;
  telefone?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  createdAt: Date;
};

export type MpItemServico = {
  id: string;
  title: string;
  description: string;
  unit_price: number;
  quantity?: number;
};

function soDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

function textoNaoVazio(valor?: string | null): string | undefined {
  const t = valor?.trim();
  return t ? t : undefined;
}

/** Separa "Maria Silva Santos" → first_name / last_name. */
export function separarNome(nome: string): {
  first_name?: string;
  last_name?: string;
} {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { first_name: parts[0] };
  return {
    first_name: parts[0],
    last_name: parts.slice(1).join(" "),
  };
}

/** Telefone BR → area_code + number (sem DDI). */
export function parseTelefoneBr(telefone?: string | null):
  | { area_code: string; number: string }
  | undefined {
  let digits = soDigitos(telefone ?? "");
  if (!digits) return undefined;
  if (digits.startsWith("55") && digits.length >= 12) {
    digits = digits.slice(2);
  }
  if (digits.length < 10 || digits.length > 11) return undefined;
  return {
    area_code: digits.slice(0, 2),
    number: digits.slice(2),
  };
}

function montarIdentification(cpf?: string | null) {
  const number = soDigitos(cpf ?? "");
  if (number.length !== 11) return undefined;
  return { type: "CPF" as const, number };
}

function montarEndereco(conta: ContaMpPayer) {
  const zip_code = soDigitos(conta.cep ?? "") || undefined;
  const street_name = textoNaoVazio(conta.logradouro);
  const street_number = textoNaoVazio(conta.numero);
  if (!zip_code && !street_name && !street_number) return undefined;
  return {
    ...(zip_code ? { zip_code } : {}),
    ...(street_name ? { street_name } : {}),
    ...(street_number ? { street_number } : {}),
  };
}

/** Item de serviço com campos que o MP pontua em additional_info.items. */
export function montarItemServico(item: MpItemServico) {
  return {
    id: item.id,
    title: item.title,
    description: item.description,
    category_id: "services",
    quantity: item.quantity ?? 1,
    unit_price: item.unit_price,
  };
}

/**
 * Payer para Preference (Checkout Pro / Bricks com preferenceId).
 * Campos: name/surname, email, identification, phone, address, date_created.
 */
export function montarPayerPreferencia(conta: ContaMpPayer) {
  const { first_name, last_name } = separarNome(conta.nome);
  const identification = montarIdentification(conta.cpf);
  const phone = parseTelefoneBr(conta.telefone);
  const address = montarEndereco(conta);

  return {
    email: conta.email,
    ...(first_name ? { name: first_name } : {}),
    ...(last_name ? { surname: last_name } : {}),
    ...(identification ? { identification } : {}),
    ...(phone ? { phone } : {}),
    ...(address ? { address } : {}),
    date_created: conta.createdAt.toISOString(),
  };
}

/**
 * Payer para Payment API (POST /v1/payments).
 * Campos: first_name/last_name, email, identification, phone, address.
 */
export function montarPayerPagamento(conta: ContaMpPayer) {
  const { first_name, last_name } = separarNome(conta.nome);
  const identification = montarIdentification(conta.cpf);
  const phone = parseTelefoneBr(conta.telefone);
  const address = montarEndereco(conta);

  return {
    email: conta.email,
    ...(first_name ? { first_name } : {}),
    ...(last_name ? { last_name } : {}),
    ...(identification ? { identification } : {}),
    ...(phone ? { phone } : {}),
    ...(address ? { address } : {}),
  };
}

/** additional_info.payer (registration_date = cadastro na Poeira Tecnologia). */
export function montarAdditionalInfoPayer(conta: ContaMpPayer) {
  const { first_name, last_name } = separarNome(conta.nome);
  const phone = parseTelefoneBr(conta.telefone);
  const address = montarEndereco(conta);

  return {
    ...(first_name ? { first_name } : {}),
    ...(last_name ? { last_name } : {}),
    ...(phone ? { phone } : {}),
    ...(address ? { address } : {}),
    registration_date: conta.createdAt.toISOString(),
  };
}

export function montarAdditionalInfo(
  conta: ContaMpPayer,
  items: MpItemServico[],
) {
  return {
    items: items.map(montarItemServico),
    payer: montarAdditionalInfoPayer(conta),
  };
}

/** requestOptions do SDK → header X-Meli-Session-Id. */
export function mpDeviceRequestOptions(deviceSessionId?: string | null) {
  const id = deviceSessionId?.trim();
  if (!id) return undefined;
  return { meliSessionId: id };
}
