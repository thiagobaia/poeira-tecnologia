import { AREAS_AGENTE, escoposEfetivos, type AreaAgente } from "@/lib/api-agentes/escopos";

/**
 * Papel de uma chave de agente (campo `escopo` da ChaveAgente). Por cima dos
 * escopos de área: a chave só alcança a área que o escopo libera E que o papel
 * dela inclui. Módulo puro (o admin usa para montar a tela).
 */

export const PERFIS_AGENTE = ["VENDAS", "CONTEUDO", "BUFFER_WORKER", "GERAL"] as const;
export type PerfilAgente = (typeof PERFIS_AGENTE)[number];

export const ROTULO_PERFIL: Record<PerfilAgente, { nome: string; descricao: string }> = {
  VENDAS: { nome: "Vendas", descricao: "Prospecção, leads, esteira, prévias, demos, mensagens, gastos e checkout, com as skills de venda do banco." },
  CONTEUDO: { nome: "Conteúdo", descricao: "Blog, cronograma de posts e carrosséis, Lista Negra e as skills de conteúdo (Instagram, X, LinkedIn, YouTube, Founder, Promptmaster)." },
  BUFFER_WORKER: { nome: "Buffer", descricao: "Só para o script do Buffer: puxa os posts vencidos e marca o envio." },
  GERAL: { nome: "Geral", descricao: "Enxerga todos os módulos." },
};

/** Áreas que cada papel enxerga (GERAL: todas). */
export const AREAS_DO_PERFIL: Record<PerfilAgente, readonly AreaAgente[]> = {
  VENDAS: ["prospeccao", "conversas", "previas", "servicos", "checkout", "skills"],
  CONTEUDO: ["blog", "cronograma", "listanegra", "skills"],
  BUFFER_WORKER: [],
  GERAL: AREAS_AGENTE,
};

/** Ações avulsas fora das áreas do papel (operationId → papéis extras). */
export const ACOES_DO_BUFFER = ["cronograma_pendentes", "atualizar_status_cronograma"] as const;

/** Escopos de área que a chave nova ganha ao escolher o papel. */
export const ESCOPOS_PADRAO_DO_PERFIL: Record<PerfilAgente, string[]> = {
  VENDAS: ["prospeccao", "conversas", "previas", "servicos", "checkout", "skills"],
  CONTEUDO: ["blog", "cronograma", "listanegra", "skills"],
  BUFFER_WORKER: ["cronograma"],
  GERAL: ["tudo"],
};

export function ehPerfil(v: unknown): v is PerfilAgente {
  return typeof v === "string" && (PERFIS_AGENTE as readonly string[]).includes(v);
}

/** O papel inclui a área? `extras`: papéis que a rota aceita fora da área (ex.: o Buffer). */
export function perfilAlcanca(perfil: string, area: AreaAgente, extras: readonly string[] = []): boolean {
  if (!ehPerfil(perfil)) return false;
  return perfil === "GERAL" || AREAS_DO_PERFIL[perfil].includes(area) || extras.includes(perfil);
}

/** Áreas que a chave alcança de fato: escopos ∩ papel. */
export function areasDaChave(escopos: readonly string[], perfil: string): AreaAgente[] {
  if (!ehPerfil(perfil)) return [];
  return escoposEfetivos(escopos).filter((a) => perfilAlcanca(perfil, a));
}
