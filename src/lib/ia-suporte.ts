import { getIAConfig } from "@/lib/ia-config"
import { buildSystemPrompt } from "@/lib/ia/build-prompt"
import { chamarIA } from "@/lib/ia/chamar-ia"
import { limparMarkdown } from "@/lib/ia/limpar-markdown"
import { formatarFAQsComoContexto, matchFAQ } from "@/lib/ia/match-faq"
import { prisma } from "@/lib/prisma"
import { AREA_CHAMADO_LABEL } from "@/lib/chamados-ui"

type MensagemContexto = {
  autorTipo: string
  conteudo: string
}

type ChamadoContexto = {
  titulo: string
  descricao: string
  areaDestino: string
  abertoPor: string
  mensagens: MensagemContexto[]
}

export async function sugerirRespostaChamado(
  chamado: ChamadoContexto,
): Promise<string> {
  const textoBusca = `${chamado.titulo} ${chamado.descricao} ${chamado.mensagens.map((m) => m.conteudo).join(" ")}`

  const [iaConfig, faqs] = await Promise.all([
    getIAConfig(),
    prisma.iAFAQ.findMany({
      where: { ativo: true },
      select: { id: true, pergunta: true, resposta: true },
      orderBy: { usos: "desc" },
    }),
  ])

  const faqMatch = matchFAQ(textoBusca, faqs)
  if (faqMatch) {
    await prisma.iAFAQ
      .update({
        where: { id: faqMatch.id },
        data: { usos: { increment: 1 } },
      })
      .catch(console.error)
    return limparMarkdown(faqMatch.resposta)
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return templateFallback(chamado)
  }

  const systemPrompt = buildSystemPrompt({
    instrucoesPersonalizadas: iaConfig?.systemPromptSuporte,
    faqsRelevantes: formatarFAQsComoContexto(faqs),
    contextoExtra: `Área do chamado: ${AREA_CHAMADO_LABEL[chamado.areaDestino] ?? chamado.areaDestino}
Aberto por: ${chamado.abertoPor}
Gere uma sugestão de resposta para o profissional revisar e enviar. Retorne APENAS o texto da resposta sugerida, sem prefácio.`,
  })

  const historico = chamado.mensagens
    .filter((m) => m.autorTipo !== "SISTEMA")
    .slice(-12)
    .map((m) => ({
      role: m.autorTipo === "CLIENTE" ? ("user" as const) : ("assistant" as const),
      content: m.conteudo,
    }))

  if (historico.length === 0) {
    historico.push({
      role: "user",
      content: `${chamado.titulo}\n\n${chamado.descricao}`,
    })
  }

  const chamada = await chamarIA(systemPrompt, historico)
  if (!chamada?.texto) {
    return templateFallback(chamado)
  }

  return limparMarkdown(chamada.texto)
}

function templateFallback(chamado: ChamadoContexto): string {
  return `Olá! Obrigado por entrar em contato com a Poeira Tecnologia.

Recebemos seu chamado sobre “${chamado.titulo}” e já estamos verificando. Em breve retornamos com uma atualização.

Se puder, envie mais detalhes (prints, horário do erro ou passos para reproduzir) para acelerarmos o atendimento.`
}
