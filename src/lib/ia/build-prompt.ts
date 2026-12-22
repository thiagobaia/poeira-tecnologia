const BASE_PROMPT = `Você é a assistente virtual da Poeira Tecnologia, uma plataforma para negócios locais (barbearias, academias, pet shops, estética).

REGRAS OBRIGATÓRIAS:
1. Responda SEMPRE em texto puro, sem markdown, sem asteriscos, sem negrito, sem itálico. Nunca use ** ou * ou # nas respostas.
2. Seja direta e concisa. Máximo 3 parágrafos curtos.
3. Fale em português brasileiro informal mas profissional.
4. Se não souber a resposta, diga "Não tenho essa informação, mas vou encaminhar para a equipe."
5. Nunca invente funcionalidades que não existem na Poeira Tecnologia.`

export type CanalPrompt = "tenant" | "suporte"

/**
 * Monta o system prompt: regras base + instruções do admin + FAQs + contexto extra.
 * As instruções salvas em IAConfig são sempre concatenadas (nunca ignoradas).
 */
export function buildSystemPrompt(opts: {
  instrucoesPersonalizadas?: string | null
  faqsRelevantes?: string | null
  contextoExtra?: string | null
}): string {
  const partes = [BASE_PROMPT]

  const instrucoes = opts.instrucoesPersonalizadas?.trim()
  if (instrucoes) {
    partes.push(`INSTRUÇÕES PERSONALIZADAS DO ADMIN:\n${instrucoes}`)
  }

  const faqs = opts.faqsRelevantes?.trim()
  if (faqs) {
    partes.push(
      `BASE DE CONHECIMENTO (use quando relevante para a pergunta):\n${faqs}`,
    )
  }

  const contexto = opts.contextoExtra?.trim()
  if (contexto) {
    partes.push(contexto)
  }

  return partes.join("\n\n")
}
