/**
 * Home: inferência do nicho pelo nome digitado (roda no navegador) e as peças
 * do empilhamento de valor por nicho.
 */

export const NICHOS_HOME = ["BARBEARIA", "PETSHOP", "ESTETICA"] as const;
export type NichoHome = (typeof NICHOS_HOME)[number];

export const NICHO_HOME_LABEL: Record<NichoHome, string> = {
  BARBEARIA: "Barbearia",
  PETSHOP: "Pet Shop",
  ESTETICA: "Estética",
};

/** Palavras-chave já sem acento e em minúsculas. */
const PALAVRAS: Record<NichoHome, string[]> = {
  BARBEARIA: ["barbearia", "barber", "barbeiro", "navalha", "barba"],
  PETSHOP: ["pet", "dog", "cao", "gato", "banho e tosa", "tosa", "au au", "patas", "pata"],
  ESTETICA: [
    "estetica",
    "studio",
    "salao",
    "beauty",
    "beleza",
    "nail",
    "unha",
    "cilios",
    "sobrancelha",
    "make",
    "spa",
  ],
};

export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Página de pet shop: o que a pessoa faz, na ordem dos botões. */
export const SUBSEGMENTOS_PET = [
  { valor: "BANHO_TOSA", label: "Banho e tosa" },
  { valor: "DOG_WALKER", label: "Passeios (dog walker)" },
  { valor: "HOTEL_CRECHE", label: "Hotel e creche" },
  { valor: "TOSADOR_AUTONOMO", label: "Tosador autônomo" },
] as const;
export type SubsegmentoPet = (typeof SUBSEGMENTOS_PET)[number]["valor"];

const PALAVRAS_SUB_PET: [SubsegmentoPet, string[]][] = [
  ["HOTEL_CRECHE", ["hotel", "creche", "hospedagem", "daycare", "day care"]],
  ["DOG_WALKER", ["walker", "passeio", "passeios", "dog walk"]],
];

/** Pré-seleção pelo nome ("Hotel Patas" → hotel e creche); sem palavra, nenhuma. */
export function inferirSubsegmentoPet(nome: string): SubsegmentoPet | null {
  const texto = ` ${normalizarTexto(nome)} `;
  for (const [sub, palavras] of PALAVRAS_SUB_PET) {
    if (palavras.some((p) => texto.includes(` ${p}`))) return sub;
  }
  return null;
}

/** Página de estética: o que a pessoa faz, na ordem dos botões. */
export const SUBSEGMENTOS_ESTETICA = [
  { valor: "SALAO_BELEZA", label: "Salão de beleza" },
  { valor: "ESTETICA_CORPORAL_FACIAL", label: "Estética corporal e facial" },
  { valor: "NAIL_DESIGNER", label: "Unhas (nail designer)" },
  { valor: "SOBRANCELHA_CILIOS", label: "Sobrancelha e cílios" },
  { valor: "MAQUIADORA", label: "Maquiagem" },
] as const;
export type SubsegmentoEstetica = (typeof SUBSEGMENTOS_ESTETICA)[number]["valor"];

const PALAVRAS_SUB_ESTETICA: [SubsegmentoEstetica, string[]][] = [
  ["NAIL_DESIGNER", ["nail", "unha", "unhas", "manicure", "esmalteria"]],
  ["SOBRANCELHA_CILIOS", ["sobrancelha", "cilios", "lash", "brow", "design de"]],
  ["MAQUIADORA", ["make", "maquiagem", "maquiadora"]],
  ["SALAO_BELEZA", ["salao", "cabelo", "hair", "cabeleireir"]],
  ["ESTETICA_CORPORAL_FACIAL", ["estetica", "clinica", "spa", "dermato", "corpo"]],
];

/** Pré-seleção pelo nome ("Studio Lash" → sobrancelha e cílios); sem palavra, nenhuma. */
export function inferirSubsegmentoEstetica(nome: string): SubsegmentoEstetica | null {
  const texto = ` ${normalizarTexto(nome)} `;
  for (const [sub, palavras] of PALAVRAS_SUB_ESTETICA) {
    if (palavras.some((p) => texto.includes(` ${p}`))) return sub;
  }
  return null;
}

/**
 * Casa a palavra-chave no começo de uma palavra do nome ("Barbershop" casa
 * "barber"; "Espaço" não casa "spa"). Só nichos com cadastro aberto.
 */
export function inferirNicho(
  nome: string,
  permitidos: readonly NichoHome[],
): NichoHome | null {
  const texto = ` ${normalizarTexto(nome)}`;
  if (texto.trim().length < 2) return null;
  for (const nicho of NICHOS_HOME) {
    if (!permitidos.includes(nicho)) continue;
    if (PALAVRAS[nicho].some((p) => texto.includes(` ${p}`))) return nicho;
  }
  return null;
}

export type PecaId =
  | "site"
  | "link"
  | "agenda"
  | "comissao"
  | "clube"
  | "produtos"
  | "avaliacoes"
  | "cartaz"
  | "relatorio"
  | "ilimitado";

/**
 * Cada peça só aparece onde o módulo existe no painel daquele nicho
 * (menu do painel em tenant-sidebar.tsx e modulos-unidade.ts):
 * - site, link, agenda, avaliações: Meu Site + agendamento online, todos.
 * - comissão: Equipe (comissão por profissional), todos.
 * - clube e produtos: abas Planos e Produtos do Catálogo, todos.
 * - relatório: Financeiro → Relatórios, todos.
 * - ilimitado: nenhum plano limita profissionais nem atendimentos.
 * - cartaz com QR: módulo Aplicativo, só no painel da barbearia.
 */
export const PECAS: { id: PecaId; texto: string; nichos: readonly NichoHome[] }[] = [
  { id: "site", texto: "Site com o nome do seu negócio, no ar na hora.", nichos: NICHOS_HOME },
  { id: "link", texto: "Link pronto pra bio do Instagram e status do WhatsApp.", nichos: NICHOS_HOME },
  { id: "agenda", texto: "Cliente marca sozinho, a qualquer hora.", nichos: NICHOS_HOME },
  { id: "comissao", texto: "Comissão de cada profissional calculada sozinha.", nichos: NICHOS_HOME },
  { id: "clube", texto: "Clube de assinatura: cliente pagando todo mês.", nichos: NICHOS_HOME },
  { id: "produtos", texto: "Produtos pro cliente reservar.", nichos: NICHOS_HOME },
  { id: "avaliacoes", texto: "Avaliações dos clientes, com você respondendo.", nichos: NICHOS_HOME },
  { id: "cartaz", texto: "Cartaz com QR Code pronto pra imprimir.", nichos: ["BARBEARIA"] },
  { id: "relatorio", texto: "Relatório do mês: quem mais atendeu, quanto entrou.", nichos: NICHOS_HOME },
  { id: "ilimitado", texto: "Profissionais sem limite. Atendimentos sem limite.", nichos: NICHOS_HOME },
];

/** Peças do nicho; sem nicho, só as que existem nos três. */
export function pecasDoNicho(nicho: NichoHome | null) {
  return PECAS.filter((p) =>
    nicho ? p.nichos.includes(nicho) : NICHOS_HOME.every((n) => p.nichos.includes(n)),
  );
}

export function formatarReais(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(valor) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function formatarTempo(segundos: number): string {
  const s = Math.max(0, Math.ceil(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
