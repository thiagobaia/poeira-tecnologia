/** Escopos de uma chave de agente (o que o agente externo pode fazer na API /api/v1). */
export const ESCOPOS_AGENTE = [
  "prospeccao",
  "conversas",
  "previas",
  "ferramentas",
  "servicos",
  "checkout",
  "chamados",
  "blog",
  "financeiro",
  "skills",
  "cronograma",
  "listanegra",
  "tudo",
] as const;

export type EscopoAgente = (typeof ESCOPOS_AGENTE)[number];

/** As áreas de verdade (sem o "tudo"). */
export type AreaAgente = Exclude<EscopoAgente, "tudo">;
export const AREAS_AGENTE = ESCOPOS_AGENTE.filter((e): e is AreaAgente => e !== "tudo");

export const ROTULO_ESCOPO: Record<EscopoAgente, { nome: string; descricao: string }> = {
  prospeccao: { nome: "Prospecção", descricao: "Buscar no Rastro, ler e mexer em leads, mover etapa" },
  conversas: { nome: "Conversas", descricao: "Ler conversas e enviar pelo WhatsApp (com as travas)" },
  previas: { nome: "Prévias", descricao: "Gerar a prévia ou a demo de um lead" },
  ferramentas: { nome: "Ferramentas", descricao: "Listar e executar as skills dos repositórios" },
  servicos: { nome: "Serviços", descricao: "Listar planos, pacotes, serviços e ferramentas com preço" },
  checkout: { nome: "Checkout", descricao: "Gerar link de pagamento da Poeira Tecnologia e ver se foi pago" },
  chamados: { nome: "Chamados", descricao: "Ler, responder e mudar o status dos chamados" },
  blog: { nome: "Blog", descricao: "Listar, criar, editar e publicar posts" },
  financeiro: { nome: "Financeiro", descricao: "MRR, receita, contas, trial, cancelamentos e assinaturas" },
  skills: { nome: "Skills", descricao: "Ler skills completas, registrar e executar skills novas" },
  cronograma: { nome: "Cronograma", descricao: "Agendar posts, carrosséis, threads e artigos; o Buffer puxa os vencidos" },
  listanegra: { nome: "Lista Negra", descricao: "Consultar e manter as palavras, frases e regras proibidas na copy" },
  tudo: { nome: "Tudo", descricao: "Libera todas as áreas, inclusive as que vierem depois" },
};

export function ehEscopo(v: unknown): v is EscopoAgente {
  return typeof v === "string" && (ESCOPOS_AGENTE as readonly string[]).includes(v);
}

/** A chave alcança o escopo? "tudo" alcança qualquer um. */
export function temEscopo(escopos: readonly string[], escopo: EscopoAgente): boolean {
  return escopos.includes("tudo") || escopos.includes(escopo);
}

/** Os escopos que a chave alcança de fato ("tudo" vira a lista inteira). */
export function escoposEfetivos(escopos: readonly string[]): AreaAgente[] {
  return escopos.includes("tudo") ? [...AREAS_AGENTE] : AREAS_AGENTE.filter((a) => escopos.includes(a));
}
