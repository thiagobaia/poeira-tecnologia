export const NICHO_VALUES = [
  "BARBEARIA",
  "ACADEMIA",
  "PETSHOP",
  "ESTETICA",
] as const;

export type NichoValue = (typeof NICHO_VALUES)[number];

export const NICHO_LABELS: Record<NichoValue, string> = {
  BARBEARIA: "Barbearia",
  ACADEMIA: "Academia",
  PETSHOP: "Pet shop",
  ESTETICA: "Estética",
};

/** Ordem e rótulos da tela de cadastro (primeira impressão). */
export const NICHO_CADASTRO_ORDEM: NichoValue[] = [
  "BARBEARIA",
  "PETSHOP",
  "ESTETICA",
  "ACADEMIA",
];

export const NICHO_CADASTRO_LABELS: Record<NichoValue, string> = {
  BARBEARIA: "Barbearia",
  PETSHOP: "Petshop",
  ESTETICA: "Estética",
  ACADEMIA: "Academia",
};

export const NICHO_OPTIONS = NICHO_VALUES.map((value) => ({
  value,
  label: NICHO_LABELS[value],
}));

export function isNichoValue(value: unknown): value is NichoValue {
  return (
    typeof value === "string" &&
    (NICHO_VALUES as readonly string[]).includes(value)
  );
}

export function getNichoLabel(nicho: NichoValue): string {
  return NICHO_LABELS[nicho];
}

/** Exemplos de nome (placeholder). Nunca sobrescreve o nome que o usuário digitou. */
export const NICHO_NOME_EXEMPLO: Record<NichoValue, string> = {
  BARBEARIA: "Barbearia do João",
  PETSHOP: "Pet Shop do João",
  ACADEMIA: "Academia do João",
  ESTETICA: "Estúdio do João",
};

export const NICHO_SLUG_EXEMPLO: Record<NichoValue, string> = {
  BARBEARIA: "barbearia-do-joao",
  PETSHOP: "pet-shop-do-joao",
  ACADEMIA: "academia-do-joao",
  ESTETICA: "estudio-do-joao",
};

export function nomeNegocioExemplo(nicho?: string | null): string {
  return isNichoValue(nicho)
    ? NICHO_NOME_EXEMPLO[nicho]
    : NICHO_NOME_EXEMPLO.BARBEARIA;
}

export function slugNegocioExemplo(nicho?: string | null): string {
  return isNichoValue(nicho)
    ? NICHO_SLUG_EXEMPLO[nicho]
    : NICHO_SLUG_EXEMPLO.BARBEARIA;
}

/** Usa o nome digitado; se vazio, cai no exemplo do nicho. */
export function nomeNegocioResolvido(
  nicho: string | null | undefined,
  nomeDigitado?: string | null,
): string {
  const trimmed = nomeDigitado?.trim();
  return trimmed || nomeNegocioExemplo(nicho);
}

/**
 * Título da página pública. Barbearias existentes continuam só com o nome.
 * Outros nichos incluem o segmento para não herdar copy de barbearia.
 */
export function tituloPaginaPublica(
  nome: string,
  nicho?: string | null,
  subSegmento?: string | null,
): string {
  const nomeFinal = nomeNegocioResolvido(nicho, nome);
  if (nicho === "ESTETICA") {
    const sub = labelSubSegmento(nicho, subSegmento);
    return sub ? `${nomeFinal} — ${sub}` : `${nomeFinal} — ${getNichoLabel("ESTETICA")}`;
  }
  if (isNichoValue(nicho) && nicho !== "BARBEARIA") {
    return `${nomeFinal} — ${getNichoLabel(nicho)}`;
  }
  return nomeFinal;
}

export function getPainelTitulo(nicho: NichoValue, nomeNegocio: string): string {
  return `Painel de ${getNichoLabel(nicho)} — ${nomeNegocio}`;
}

export function isNichoCadastroAberto(nicho: NichoValue): boolean {
  return nicho === "BARBEARIA" || nicho === "PETSHOP" || nicho === "ESTETICA";
}

/**
 * Cadastro público: respeita `platform_config.nichosDisponiveis` (toggle do admin).
 * Sem lista (ex.: nova unidade no painel), cai no recorte de produto aberto.
 */
export function isNichoSelecionavelNoCadastro(
  nicho: NichoValue,
  nichosDisponiveis?: string[],
): boolean {
  if (nichosDisponiveis) {
    return nichosDisponiveis.includes(nicho);
  }
  return isNichoCadastroAberto(nicho);
}

export function parseNichoCadastroAberto(value: unknown): NichoValue | null {
  if (value === "BARBEARIA" || value === "PETSHOP" || value === "ESTETICA") {
    return value;
  }
  return null;
}

export const SUB_SEGMENTO_PETSHOP_VALUES = [
  "BANHO_TOSA",
  "DOG_WALKER",
  "HOTEL_CRECHE",
  "TOSADOR_AUTONOMO",
] as const;

export type SubSegmentoPetshopValue =
  (typeof SUB_SEGMENTO_PETSHOP_VALUES)[number];

export const SUB_SEGMENTO_PETSHOP_LABELS: Record<
  SubSegmentoPetshopValue,
  string
> = {
  BANHO_TOSA: "Banho & Tosa",
  DOG_WALKER: "Dog Walker",
  HOTEL_CRECHE: "Hotel / Creche Pet",
  TOSADOR_AUTONOMO: "Tosador Autônomo",
};

export const SUB_SEGMENTO_PETSHOP_OPTIONS = SUB_SEGMENTO_PETSHOP_VALUES.map(
  (value) => ({
    value,
    label: SUB_SEGMENTO_PETSHOP_LABELS[value],
  }),
);

export function isSubSegmentoPetshop(
  value: string | null | undefined,
): value is SubSegmentoPetshopValue {
  return (
    typeof value === "string" &&
    (SUB_SEGMENTO_PETSHOP_VALUES as readonly string[]).includes(value)
  );
}

export function subSegmentoParaUnidade(
  nicho: NichoValue,
  subSegmento: string | null | undefined,
): string | null {
  if (nicho === "PETSHOP") {
    return isSubSegmentoPetshop(subSegmento) ? subSegmento : null;
  }
  if (nicho === "ESTETICA") {
    return isSubSegmentoEstetica(subSegmento) ? subSegmento : null;
  }
  return null;
}

export function isNichoPetshop(
  nicho: string | null | undefined,
): nicho is "PETSHOP" {
  return nicho === "PETSHOP";
}

export function labelSubSegmentoPetshop(
  nicho: string | null | undefined,
  subSegmento: string | null | undefined,
): string | null {
  if (nicho !== "PETSHOP" || !isSubSegmentoPetshop(subSegmento)) return null;
  return SUB_SEGMENTO_PETSHOP_LABELS[subSegmento];
}

export const SUB_SEGMENTO_ESTETICA_VALUES = [
  "SALAO_BELEZA",
  "ESTETICA_CORPORAL_FACIAL",
  "NAIL_DESIGNER",
  "MAQUIADORA",
  "SOBRANCELHA_CILIOS",
] as const;

export type SubSegmentoEsteticaValue =
  (typeof SUB_SEGMENTO_ESTETICA_VALUES)[number];

export const SUB_SEGMENTO_ESTETICA_LABELS: Record<
  SubSegmentoEsteticaValue,
  string
> = {
  SALAO_BELEZA: "Salão de beleza",
  ESTETICA_CORPORAL_FACIAL: "Estética corporal e facial",
  NAIL_DESIGNER: "Nail designer",
  MAQUIADORA: "Maquiadora",
  SOBRANCELHA_CILIOS: "Sobrancelha e cílios",
};

export const SUB_SEGMENTO_ESTETICA_OPTIONS = SUB_SEGMENTO_ESTETICA_VALUES.map(
  (value) => ({
    value,
    label: SUB_SEGMENTO_ESTETICA_LABELS[value],
  }),
);

export function isSubSegmentoEstetica(
  value: string | null | undefined,
): value is SubSegmentoEsteticaValue {
  return (
    typeof value === "string" &&
    (SUB_SEGMENTO_ESTETICA_VALUES as readonly string[]).includes(value)
  );
}

export function isNichoEstetica(
  nicho: string | null | undefined,
): nicho is "ESTETICA" {
  return nicho === "ESTETICA";
}

export function nichoExigeSubSegmento(
  nicho: NichoValue | null | undefined,
): boolean {
  return nicho === "PETSHOP" || nicho === "ESTETICA";
}

export function labelSubSegmento(
  nicho: string | null | undefined,
  subSegmento: string | null | undefined,
): string | null {
  if (nicho === "PETSHOP") {
    return labelSubSegmentoPetshop(nicho, subSegmento);
  }
  if (nicho === "ESTETICA" && isSubSegmentoEstetica(subSegmento)) {
    return SUB_SEGMENTO_ESTETICA_LABELS[subSegmento];
  }
  return null;
}

export function nomeUnidadeExemplo(
  nicho?: string | null,
  subSegmento?: string | null,
): string {
  if (nicho === "ESTETICA") {
    return subSegmento === "SALAO_BELEZA" ? "Salão da Maria" : "Estúdio da Maria";
  }
  return nomeNegocioExemplo(nicho);
}

export function slugUnidadeExemplo(
  nicho?: string | null,
  subSegmento?: string | null,
): string {
  if (nicho === "ESTETICA") {
    return subSegmento === "SALAO_BELEZA" ? "salao-da-maria" : "estudio-da-maria";
  }
  return slugNegocioExemplo(nicho);
}

/** "barbearia, pet shop e estética", só com os nichos abertos da lista. */
export function nomesDosNichos(nichosDisponiveis: readonly string[]): string {
  const nomes = NICHO_CADASTRO_ORDEM.filter((n) => isNichoCadastroAberto(n) && nichosDisponiveis.includes(n)).map((n) => NICHO_LABELS[n].toLowerCase());
  return nomes.length > 1 ? `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}` : (nomes[0] ?? "o seu negócio");
}
