import type { AgenteProspeccao, TipoEventoProspeccao } from "@/generated/prisma/enums";

/** Identidade de cada agente da prospecção (cor via data-chefe / data-agente no globals.css). */
export const AGENTES: Record<AgenteProspeccao, { nome: string; atributo: { "data-chefe"?: string; "data-agente"?: string } }> = {
  RASTRO: { nome: "Rastro", atributo: { "data-chefe": "rastro" } },
  PREVIAS: { nome: "Prévias", atributo: { "data-agente": "previas" } },
  CONTATO_FRIO: { nome: "Contato frio", atributo: { "data-agente": "contato-frio" } },
  CONVERSA: { nome: "Conversa", atributo: { "data-agente": "conversa" } },
  EXTERNO: { nome: "Agente externo", atributo: { "data-agente": "externo" } },
};

export const ROTULO_TIPO: Record<TipoEventoProspeccao, string> = {
  BUSCA: "Busca",
  PREVIA_GERADA: "Prévia gerada",
  CONTATO_FRIO_GERADO: "Contato frio gerado",
  MENSAGEM_ENVIADA: "Mensagem enviada",
  RESPOSTA_RECEBIDA: "Resposta recebida",
  ETAPA_MUDOU: "Mudança de etapa",
  LEAD_CRIADO: "Lead criado",
  LEAD_ATUALIZADO: "Lead atualizado",
  NOTA: "Nota",
};

export type EventoTela = {
  id: string;
  agente: AgenteProspeccao;
  tipo: TipoEventoProspeccao;
  texto: string;
  criadoEm: string;
  /** Enviada sozinha pelo agente Conversa (fixa ou IA). */
  porAgente: boolean;
  /** Escrita pela IA. */
  comIa: boolean;
  /** Resposta automática do negócio (menu, ausência, boas-vindas). */
  automatica: boolean;
  /** Passou pelo WhatsApp (tem id de mensagem); senão foi registrada à mão. */
  viaWhatsapp: boolean;
  /** Agente externo: o nome da chave (ex.: "Grok"). */
  agenteNome: string | null;
};

export type EtapaProspeccao = "ENCONTRADO" | "PREVIA_PRONTA" | "CONTATADO" | "RESPONDEU" | "FECHADO" | "DESCARTADO";

/** Colunas da Esteira, na ordem. */
export const ETAPAS: { id: EtapaProspeccao; nome: string }[] = [
  { id: "ENCONTRADO", nome: "Encontrado" },
  { id: "PREVIA_PRONTA", nome: "Prévia pronta" },
  { id: "CONTATADO", nome: "Contatado" },
  { id: "RESPONDEU", nome: "Respondeu" },
  { id: "FECHADO", nome: "Fechado" },
  { id: "DESCARTADO", nome: "Descartado" },
];

/** Por que o negócio saiu da esteira (vai junto ao descartar). */
export const MOTIVOS_DESCARTE = [
  { id: "nao_respondeu", nome: "Não respondeu" },
  { id: "sem_interesse", nome: "Sem interesse" },
  { id: "sem_whatsapp", nome: "Sem WhatsApp" },
  { id: "fora_do_perfil", nome: "Fora do perfil" },
  { id: "outro", nome: "Outro" },
] as const;

export type MotivoDescarte = (typeof MOTIVOS_DESCARTE)[number]["id"];

export const NOME_MOTIVO = Object.fromEntries(MOTIVOS_DESCARTE.map((m) => [m.id, m.nome])) as Record<MotivoDescarte, string>;

export function ehMotivoDescarte(v: unknown): v is MotivoDescarte {
  return typeof v === "string" && MOTIVOS_DESCARTE.some((m) => m.id === v);
}

export const NOME_ETAPA = Object.fromEntries(ETAPAS.map((e) => [e.id, e.nome])) as Record<EtapaProspeccao, string>;
