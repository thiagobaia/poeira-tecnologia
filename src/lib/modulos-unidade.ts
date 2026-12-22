import type { ModoOperacao } from "@/generated/prisma/client";

/**
 * Módulos opcionais do painel da barbearia (conta vinda do diagnóstico).
 *
 * Dashboard, Financeiro, Metas e Configurações são fixos — nunca desligam.
 * Meu Site também: toda barbearia nasce com o site no ar (MODULOS_FIXOS).
 * Os demais ligam/desligam em Configurações → Módulos; desligar só esconde
 * da sidebar, os dados continuam intactos.
 */

export const MODULOS = [
  {
    id: "agenda",
    nome: "Agenda",
    icone: "📅",
    frase: "Organize horários e nunca perca cliente por conflito de agenda",
    subpath: "/agenda",
  },
  {
    id: "atendimentos",
    nome: "Atendimentos",
    icone: "✂️",
    frase: "Registre cada cliente e veja a receita em tempo real",
    subpath: "/atendimentos",
  },
  {
    id: "clientes",
    nome: "Clientes",
    icone: "👥",
    frase: "Saiba quem são seus melhores clientes e quem sumiu",
    subpath: "/clientes",
  },
  {
    id: "equipe",
    nome: "Equipe",
    icone: "👤",
    frase: "Veja quanto cada profissional fatura e quanto ganha de comissão",
    subpath: "/profissionais",
  },
  {
    id: "produtos",
    nome: "Produtos",
    icone: "🧴",
    frase: "Venda pomada, cera e shampoo junto com o corte — receita extra no mesmo atendimento",
    subpath: "/catalogo?tab=produtos",
  },
  {
    id: "planos",
    nome: "Clube de assinatura",
    sidebar: "Clube",
    icone: "🔁",
    frase: "Crie planos mensais (ex: 4 cortes por R$120) e garanta receita fixa",
    subpath: "/clube",
  },
  {
    id: "avaliacoes",
    nome: "Avaliações",
    icone: "⭐",
    frase: "Saiba o que seus clientes acham — barbearia bem avaliada atrai mais gente",
    subpath: "/avaliacoes",
  },
  {
    id: "site",
    nome: "Meu Site",
    icone: "🌐",
    frase: "Sua página própria no Google — clientes te acham sem precisar de Instagram",
    subpath: "/meu-site",
  },
] as const;

/**
 * Módulos do pet shop: o mesmo mecanismo da barbearia (lista em
 * `Unidade.modulosAtivos`, ligar/desligar em Configurações → Módulos), com o
 * catálogo e os padrões do pet. Meu Site fica sempre ligado, como lá.
 */
export const MODULOS_PET = [
  {
    id: "agenda",
    nome: "Agenda",
    icone: "📅",
    frase: "Banhos, tosas e passeios nos horários certos, sem conflito",
    subpath: "/agenda",
  },
  {
    id: "atendimentos",
    nome: "Atendimentos",
    icone: "🛁",
    frase: "Registre cada pet atendido e veja a receita do dia",
    subpath: "/atendimentos",
  },
  {
    id: "passeios",
    nome: "Passeios em grupo",
    sidebar: "Passeios em grupo",
    icone: "🦮",
    frase: "Vários pets no mesmo horário, com vagas por passeio",
    subpath: "/passeios",
  },
  {
    id: "hospedagem",
    nome: "Hospedagem e creche",
    sidebar: "Hospedagem",
    icone: "🏨",
    frase: "Diárias por noite, creche por dia e a ocupação de cada data",
    subpath: "/hospedagem",
  },
  {
    id: "catalogo",
    nome: "Catálogo",
    icone: "🛍️",
    frase: "Serviços e preços que aparecem na agenda e no seu site",
    subpath: "/catalogo",
  },
  {
    id: "pacotes",
    nome: "Clube de assinatura",
    sidebar: "Clube",
    icone: "🔁",
    frase: "Pacotes de banho pré-pagos que fazem o tutor voltar",
    subpath: "/clube",
  },
  {
    id: "produtos",
    nome: "Produtos",
    icone: "🧴",
    frase: "Venda ração, shampoo e petiscos junto com o banho: receita extra na mesma visita",
    subpath: "/catalogo?tab=produtos",
  },
  {
    id: "tutores",
    nome: "Tutores",
    icone: "👥",
    frase: "Quem são seus tutores, os pets de cada um e quem sumiu",
    subpath: "/clientes",
  },
  {
    id: "pets",
    nome: "Pets",
    icone: "🐾",
    frase: "Ficha de cada pet: raça, porte, vacinas e alertas",
    subpath: "/pets",
  },
  {
    id: "equipe",
    nome: "Equipe",
    icone: "👤",
    frase: "Quanto cada profissional atende e quanto ganha de comissão",
    subpath: "/profissionais",
  },
  {
    id: "financeiro",
    nome: "Financeiro",
    icone: "💰",
    frase: "Receitas, despesas e comissões num lugar só",
    subpath: "/financeiro",
  },
  {
    id: "avaliacoes",
    nome: "Avaliações",
    icone: "⭐",
    frase: "O que os tutores acham: pet shop bem avaliado atrai mais gente",
    subpath: "/avaliacoes",
  },
  {
    id: "site",
    nome: "Meu Site",
    icone: "🌐",
    frase: "Sua página própria, com agendamento direto pelo tutor",
    subpath: "/meu-site",
  },
] as const;

/**
 * Módulos da estética: o mesmo mecanismo do pet shop (lista em
 * `Unidade.modulosAtivos`, padrões por subsegmento). Produtos é aba do
 * Catálogo; Meu Site sempre ligado.
 */
export const MODULOS_ESTETICA = [
  {
    id: "agenda",
    nome: "Agenda",
    icone: "📅",
    frase: "Procedimentos nos horários certos, sem conflito e sem buraco no dia",
    subpath: "/agenda",
  },
  {
    id: "atendimentos",
    nome: "Atendimentos",
    icone: "✨",
    frase: "Registre cada atendimento e veja a receita do dia",
    subpath: "/atendimentos",
  },
  {
    id: "catalogo",
    nome: "Catálogo",
    icone: "🛍️",
    frase: "Procedimentos e preços que aparecem na agenda e no seu site",
    subpath: "/catalogo",
  },
  {
    id: "pacotes",
    nome: "Clube de assinatura",
    sidebar: "Clube",
    icone: "🔁",
    frase: "Venda 5 ou 10 sessões de uma vez: dinheiro adiantado e cliente que volta",
    subpath: "/clube",
  },
  {
    id: "produtos",
    nome: "Produtos",
    icone: "🧴",
    frase: "Venda o home care junto com o procedimento: receita extra na mesma visita",
    subpath: "/catalogo?tab=produtos",
  },
  {
    id: "clientes",
    nome: "Clientes",
    icone: "👥",
    frase: "Ficha, anamnese e histórico de cada cliente — e quem sumiu",
    subpath: "/clientes",
  },
  {
    id: "equipe",
    nome: "Equipe",
    icone: "👤",
    frase: "Quanto cada profissional atende e quanto ganha de comissão",
    subpath: "/profissionais",
  },
  {
    id: "financeiro",
    nome: "Financeiro",
    icone: "💰",
    frase: "Receitas, despesas e comissões num lugar só",
    subpath: "/financeiro",
  },
  {
    id: "avaliacoes",
    nome: "Avaliações",
    icone: "⭐",
    frase: "O que as clientes acham: estúdio bem avaliado atrai mais gente",
    subpath: "/avaliacoes",
  },
  {
    id: "site",
    nome: "Meu Site",
    icone: "🌐",
    frase: "Sua página própria, com agendamento direto pela cliente",
    subpath: "/meu-site",
  },
] as const;

export type ModuloId =
  | (typeof MODULOS)[number]["id"]
  | (typeof MODULOS_PET)[number]["id"]
  | (typeof MODULOS_ESTETICA)[number]["id"];
export type Modulo =
  | (typeof MODULOS)[number]
  | (typeof MODULOS_PET)[number]
  | (typeof MODULOS_ESTETICA)[number];

/** Nichos com o mecanismo de módulos. */
export type NichoComModulos = "BARBEARIA" | "PETSHOP" | "ESTETICA";

export function catalogoModulos(nicho?: string | null): readonly Modulo[] {
  if (nicho === "PETSHOP") return MODULOS_PET;
  if (nicho === "ESTETICA") return MODULOS_ESTETICA;
  return MODULOS;
}

/** Sempre ligados: não aparecem como opção em Configurações → Módulos. */
export const MODULOS_FIXOS: readonly ModuloId[] = ["site"];

export function isModuloFixo(id: string): boolean {
  return (MODULOS_FIXOS as readonly string[]).includes(id);
}

export function isModuloId(valor: string, nicho?: string | null): valor is ModuloId {
  return catalogoModulos(nicho).some((m) => m.id === valor);
}

/** Ordem canônica, sem duplicados nem ids desconhecidos; fixos sempre entram. */
export function normalizarModulos(
  ids: readonly string[],
  nicho?: string | null,
): ModuloId[] {
  const set = new Set([...ids, ...MODULOS_FIXOS]);
  return catalogoModulos(nicho)
    .filter((m) => set.has(m.id))
    .map((m) => m.id);
}

/**
 * Barbearia nasce com tudo ligado (o dono desliga o que não usa em
 * Configurações → Módulos). Só a Agenda acompanha o modo de operação.
 */
export function modulosPadrao(modo: ModoOperacao): ModuloId[] {
  const ids = MODULOS.map((m) => m.id).filter(
    (id) => id !== "agenda" || modo === "AGENDAMENTO",
  );
  return normalizarModulos(ids);
}

/**
 * Ligados em todo nicho e subsegmento (o dono desliga em Configurações →
 * Módulos). "pacotes" é o Planos do pet e da estética.
 */
export const MODULOS_SEMPRE_PADRAO: readonly ModuloId[] = [
  "produtos",
  "equipe",
  "avaliacoes",
  "pacotes",
];

/** Padrão do pet por subsegmento (o que vem ligado antes do dono mexer). */
export function modulosPadraoPet(subSegmento?: string | null): ModuloId[] {
  const ids: ModuloId[] = [
    "agenda",
    "atendimentos",
    "catalogo",
    "tutores",
    "pets",
    "financeiro",
    ...MODULOS_SEMPRE_PADRAO,
    "site",
  ];
  if (subSegmento === "DOG_WALKER") ids.push("passeios");
  if (subSegmento === "HOTEL_CRECHE") ids.push("hospedagem");
  return normalizarModulos(ids, "PETSHOP");
}

/** Padrão da estética (igual em todo subsegmento). */
export function modulosPadraoEstetica(): ModuloId[] {
  const ids: ModuloId[] = [
    "agenda",
    "atendimentos",
    "catalogo",
    "clientes",
    "financeiro",
    ...MODULOS_SEMPRE_PADRAO,
    "site",
  ];
  return normalizarModulos(ids, "ESTETICA");
}

/**
 * Módulos que valem pra unidade; null = sem o mecanismo (menu completo).
 * Barbearia: depois de escolher o modo de operação. Pet shop e estética:
 * sempre; lista vazia significa que o dono ainda não mexeu (valem os padrões).
 */
export function modulosEfetivos(unidade: {
  nicho?: string | null;
  subSegmento?: string | null;
  modoOperacao?: ModoOperacao | null;
  modulosAtivos: readonly string[];
}): ModuloId[] | null {
  if (unidade.nicho === "PETSHOP") {
    return unidade.modulosAtivos.length > 0
      ? normalizarModulos(unidade.modulosAtivos, "PETSHOP")
      : modulosPadraoPet(unidade.subSegmento);
  }
  if (unidade.nicho === "ESTETICA") {
    return unidade.modulosAtivos.length > 0
      ? normalizarModulos(unidade.modulosAtivos, "ESTETICA")
      : modulosPadraoEstetica();
  }
  if (unidade.modoOperacao) return normalizarModulos(unidade.modulosAtivos);
  return null;
}

/** Troca de modo: Agenda acompanha o modo, o resto fica como o dono deixou. */
export function modulosAoTrocarModo(
  atuais: readonly string[],
  modo: ModoOperacao,
): ModuloId[] {
  const semAgenda = atuais.filter((id) => id !== "agenda");
  return normalizarModulos(
    modo === "AGENDAMENTO" ? [...semAgenda, "agenda"] : semAgenda,
  );
}

export const GIF_MODULO = (id: ModuloId) => `/gifs/modulo-${id}.gif`;
