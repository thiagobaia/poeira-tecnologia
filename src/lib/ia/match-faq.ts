export type FAQAtivo = {
  id: string
  pergunta: string
  resposta: string
}

/**
 * Match por sobreposição de palavras significativas da FAQ na pergunta do usuário.
 * Retorna a primeira FAQ com >50% das palavras (>3 chars) presentes na pergunta.
 */
export function matchFAQ(
  pergunta: string,
  faqs: FAQAtivo[],
): FAQAtivo | null {
  const perguntaLower = pergunta.toLowerCase()

  for (const faq of faqs) {
    const palavras = faq.pergunta.toLowerCase().split(/\s+/)
    const significativas = palavras.filter((p) => p.length > 3)
    if (significativas.length === 0) continue

    const matches = significativas.filter((p) => perguntaLower.includes(p))
    if (matches.length / significativas.length > 0.5) {
      return faq
    }
  }

  return null
}

export function formatarFAQsComoContexto(faqs: FAQAtivo[]): string {
  if (faqs.length === 0) return ""
  return faqs.map((f) => `P: ${f.pergunta}\nR: ${f.resposta}`).join("\n\n")
}
