import { comRestricoes, semTravessao } from "@/lib/lista-negra"

export type MensagemIA = {
  role: "user" | "assistant"
  content: string
}

export type ResultadoChamadaIA = {
  texto: string
  tokensUsados?: number
}

type AnthropicUsage = {
  input_tokens?: number
  output_tokens?: number
}

type AnthropicResponse = {
  content?: { type: string; text?: string }[]
  usage?: AnthropicUsage
}

const MODEL = "claude-haiku-4-5-20251001"

/** Chama Anthropic Messages API. Retorna null se não houver API key ou falha. */
export async function chamarIA(
  systemPrompt: string,
  mensagens: MensagemIA[],
  opts?: {
    maxTokens?: number
    modelo?: string
    timeoutMs?: number
    /** Anexadas à última mensagem do usuário, antes do texto. */
    imagens?: { mediaType: "image/jpeg"; base64: string }[]
  },
): Promise<ResultadoChamadaIA | null> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return null
  }

  const messages = mensagens
    .filter((m) => m.content.trim())
    .map((m) => ({
      role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: m.content,
    }))

  if (messages.length === 0) {
    return null
  }

  const ultima = messages[messages.length - 1]
  const imagens = opts?.imagens ?? []
  const mensagensFinais = imagens.length
    ? [
        ...messages.slice(0, -1),
        {
          role: ultima.role,
          content: [
            ...imagens.map((img) => ({
              type: "image" as const,
              source: { type: "base64" as const, media_type: img.mediaType, data: img.base64 },
            })),
            { type: "text" as const, text: ultima.content },
          ],
        },
      ]
    : messages

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    signal: opts?.timeoutMs ? AbortSignal.timeout(opts.timeoutMs) : undefined,
    body: JSON.stringify({
      model: opts?.modelo ?? MODEL,
      max_tokens: opts?.maxTokens ?? 500,
      // Lista Negra ativa + travessão proibido no bloco de restrições.
      system: await comRestricoes(systemPrompt),
      messages: mensagensFinais,
    }),
  })

  if (!response.ok) {
    console.error("[chamar-ia]", await response.text())
    return null
  }

  const data = (await response.json()) as AnthropicResponse
  const texto =
    data.content?.find((c) => c.type === "text")?.text?.trim() || ""

  if (!texto) return null

  const input = data.usage?.input_tokens ?? 0
  const output = data.usage?.output_tokens ?? 0
  const tokensUsados = input + output > 0 ? input + output : undefined

  return { texto: semTravessao(texto), tokensUsados }
}
