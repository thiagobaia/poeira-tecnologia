import { prisma } from "@/lib/prisma"
import { getIAConfig, registrarLog } from "@/lib/ia-config"
import { buildSystemPrompt, type CanalPrompt } from "@/lib/ia/build-prompt"
import { chamarIA, type MensagemIA } from "@/lib/ia/chamar-ia"
import { limparMarkdown } from "@/lib/ia/limpar-markdown"
import { formatarFAQsComoContexto, matchFAQ } from "@/lib/ia/match-faq"

export type FonteResposta = "faq" | "ia"

export type ResultadoResponder = {
  resposta: string
  fonte: FonteResposta
  faqId?: string
  tokensUsados?: number
}

const FALLBACK =
  "Não tenho essa informação, mas vou encaminhar para a equipe."

/**
 * Fluxo unificado:
 * 1) Match de FAQ → responde direto (sem LLM), incrementa usos, log usouFAQ
 * 2) Senão → prompt com instruções admin + todas FAQs → LLM → limpa markdown
 */
export async function responderPergunta(opts: {
  tipo: string
  canal: CanalPrompt
  pergunta: string
  mensagens: MensagemIA[]
  accountId?: string | null
  contextoExtra?: string | null
  fallback?: string
}): Promise<ResultadoResponder> {
  const pergunta = opts.pergunta.trim()
  const fallback = opts.fallback ?? FALLBACK

  const [iaConfig, faqs] = await Promise.all([
    getIAConfig(),
    prisma.iAFAQ.findMany({
      where: { ativo: true },
      select: { id: true, pergunta: true, resposta: true },
      orderBy: { usos: "desc" },
    }),
  ])

  const faqMatch = pergunta ? matchFAQ(pergunta, faqs) : null

  if (faqMatch) {
    const resposta = limparMarkdown(faqMatch.resposta)
    await registrarLog({
      tipo: opts.tipo,
      accountId: opts.accountId,
      pergunta,
      resposta,
      usouFAQ: true,
      faqId: faqMatch.id,
    }).catch(console.error)

    return { resposta, fonte: "faq", faqId: faqMatch.id }
  }

  const instrucoes =
    opts.canal === "tenant"
      ? iaConfig?.systemPromptTenant
      : iaConfig?.systemPromptSuporte

  const systemPrompt = buildSystemPrompt({
    instrucoesPersonalizadas: instrucoes,
    faqsRelevantes: formatarFAQsComoContexto(faqs),
    contextoExtra: opts.contextoExtra,
  })

  const chamada = await chamarIA(systemPrompt, opts.mensagens)
  const resposta = limparMarkdown(chamada?.texto ?? fallback)

  await registrarLog({
    tipo: opts.tipo,
    accountId: opts.accountId,
    pergunta,
    resposta,
    usouFAQ: false,
    tokensUsados: chamada?.tokensUsados,
  }).catch(console.error)

  return {
    resposta,
    fonte: "ia",
    tokensUsados: chamada?.tokensUsados,
  }
}
