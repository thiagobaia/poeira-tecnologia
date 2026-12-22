export const TIPOS_PERGUNTA_ANAMNESE = [
  "SIM_NAO",
  "SIM_NAO_DETALHE",
  "TEXTO_CURTO",
  "TEXTO_LONGO",
  "SELECAO_UNICA",
  "SELECAO_MULTIPLA",
] as const;

export type TipoPerguntaAnamnese = (typeof TIPOS_PERGUNTA_ANAMNESE)[number];

export const TIPO_PERGUNTA_ANAMNESE_LABELS: Record<TipoPerguntaAnamnese, string> = {
  SIM_NAO: "Sim ou não",
  SIM_NAO_DETALHE: "Sim ou não, com detalhe",
  TEXTO_CURTO: "Texto curto",
  TEXTO_LONGO: "Texto longo",
  SELECAO_UNICA: "Seleção única",
  SELECAO_MULTIPLA: "Seleção múltipla",
};

export const CATEGORIA_ANAMNESE_LABELS: Record<string, string> = {
  saude: "Saúde",
  historico: "Histórico estético",
  objetivo: "Objetivo",
  pele: "Pele",
  corpo: "Corpo",
  unhas: "Unhas",
  procedimento: "Procedimento",
};

export type PerguntaAnamnese = {
  id: string;
  texto: string;
  tipo: TipoPerguntaAnamnese;
  obrigatoria: boolean;
  ordem: number;
  categoria: string;
  opcoes?: string[];
  placeholderDetalhe?: string;
};

export type RespostaAnamnese = {
  valor: boolean | string | string[] | null;
  detalhe?: string;
};

export type RespostasAnamneseMap = Record<string, RespostaAnamnese>;

export function isTipoPerguntaAnamnese(
  value: unknown,
): value is TipoPerguntaAnamnese {
  return (
    typeof value === "string" &&
    (TIPOS_PERGUNTA_ANAMNESE as readonly string[]).includes(value)
  );
}

export function parsePerguntasAnamnese(raw: unknown): PerguntaAnamnese[] {
  if (!Array.isArray(raw)) return [];

  const perguntas: PerguntaAnamnese[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== "string" || !row.id.trim()) continue;
    if (typeof row.texto !== "string" || !row.texto.trim()) continue;
    if (!isTipoPerguntaAnamnese(row.tipo)) continue;

    const opcoes = Array.isArray(row.opcoes)
      ? row.opcoes.filter((opcao): opcao is string => typeof opcao === "string")
      : undefined;

    perguntas.push({
      id: row.id,
      texto: row.texto.trim(),
      tipo: row.tipo,
      obrigatoria: Boolean(row.obrigatoria),
      ordem: Number(row.ordem) || perguntas.length + 1,
      categoria: typeof row.categoria === "string" ? row.categoria : "saude",
      opcoes,
      placeholderDetalhe:
        typeof row.placeholderDetalhe === "string"
          ? row.placeholderDetalhe
          : undefined,
    });
  }

  return perguntas.sort((a, b) => a.ordem - b.ordem);
}

export function parseRespostasAnamnese(raw: unknown): RespostasAnamneseMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const map: RespostasAnamneseMap = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const row = value as Record<string, unknown>;
    const valor = row.valor;
    if (
      valor !== null &&
      typeof valor !== "boolean" &&
      typeof valor !== "string" &&
      !Array.isArray(valor)
    ) {
      continue;
    }
    map[id] = {
      valor: Array.isArray(valor)
        ? valor.filter((item): item is string => typeof item === "string")
        : (valor as boolean | string | null),
      detalhe: typeof row.detalhe === "string" ? row.detalhe : undefined,
    };
  }
  return map;
}

export function validarRespostasAnamnese(
  perguntas: PerguntaAnamnese[],
  respostas: RespostasAnamneseMap,
): string | null {
  for (const pergunta of perguntas) {
    const resposta = respostas[pergunta.id];
    const valor = resposta?.valor;

    if (pergunta.obrigatoria) {
      if (valor === null || valor === undefined || valor === "") {
        return `Responda: ${pergunta.texto}`;
      }
      if (Array.isArray(valor) && valor.length === 0) {
        return `Selecione ao menos uma opção: ${pergunta.texto}`;
      }
    }

    if (
      pergunta.tipo === "SIM_NAO_DETALHE" &&
      valor === true &&
      !resposta?.detalhe?.trim()
    ) {
      return `Informe o detalhe: ${pergunta.texto}`;
    }
  }

  return null;
}

export function labelCategoriaAnamnese(categoria: string) {
  return CATEGORIA_ANAMNESE_LABELS[categoria] ?? categoria;
}

export function agruparPerguntasPorCategoria(perguntas: PerguntaAnamnese[]) {
  const grupos: Array<{ categoria: string; perguntas: PerguntaAnamnese[] }> = [];
  const indice = new Map<string, number>();

  for (const pergunta of perguntas) {
    const atual = indice.get(pergunta.categoria);
    if (atual === undefined) {
      indice.set(pergunta.categoria, grupos.length);
      grupos.push({ categoria: pergunta.categoria, perguntas: [pergunta] });
    } else {
      grupos[atual].perguntas.push(pergunta);
    }
  }

  return grupos;
}
