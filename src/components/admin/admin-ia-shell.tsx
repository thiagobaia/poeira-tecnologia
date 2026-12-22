"use client"

import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell"
import { Bloco, Cartao, Rosca } from "@/components/admin-novo/kit"
import { BookOpen, Brain, Coins, Lightbulb, ListChecks, MessageCircle, Plus, Zap } from "lucide-react"
import { cn } from "@/lib/cn"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

type AbaId = "visao" | "prompts" | "faq" | "logs"

type IAConfigData = {
  systemPromptTenant: string
  systemPromptSuporte: string
} | null

type FAQItem = {
  id: string
  pergunta: string
  resposta: string
  categoria: string | null
  ativo: boolean
  usos: number
}

type LogItem = {
  id: string
  tipo: string
  pergunta: string
  resposta: string
  usouFAQ: boolean
  tokensUsados?: number | null
  criadoEm: Date
  accountId: string | null
}

type TopPergunta = {
  pergunta: string
  total: number
}

type AdminIAShellProps = {
  iaConfig: IAConfigData
  faqs: FAQItem[]
  totalLogs: number
  logsRecentes: LogItem[]
  topPerguntas: TopPergunta[]
  taxaFAQ: number
  logsComFAQ: number
  totalTokens: number
  logsComTokens: number
  custoEstimadoUsd: number | null
}

const PLACEHOLDER_INSTRUCOES =
  "Ex: Sempre mencione o período de teste grátis configurado na plataforma. Nunca fale de concorrentes."

export function AdminIAShell({
  iaConfig,
  faqs,
  totalLogs,
  logsRecentes,
  topPerguntas,
  taxaFAQ,
  logsComFAQ,
  totalTokens,
  logsComTokens,
  custoEstimadoUsd,
}: AdminIAShellProps) {
  const router = useRouter()
  const [aba, setAba] = useState<AbaId>("visao")
  const [salvando, setSalvando] = useState(false)

  const [promptTenant, setPromptTenant] = useState(iaConfig?.systemPromptTenant ?? "")
  const [promptSuporte, setPromptSuporte] = useState(iaConfig?.systemPromptSuporte ?? "")

  const [showFAQForm, setShowFAQForm] = useState(false)
  const [faqPergunta, setFaqPergunta] = useState("")
  const [faqResposta, setFaqResposta] = useState("")
  const [faqCategoria, setFaqCategoria] = useState("")

  const [buscaFAQ, setBuscaFAQ] = useState("")
  const [buscaLogs, setBuscaLogs] = useState("")
  const [paginaLogs, setPaginaLogs] = useState(1)
  const LOGS_PAGE_SIZE = 20

  const faqsFiltrados = useMemo(() => {
    const termo = buscaFAQ.trim().toLowerCase()
    if (!termo) return faqs
    return faqs.filter((f) =>
      `${f.pergunta} ${f.resposta} ${f.categoria ?? ""}`
        .toLowerCase()
        .includes(termo),
    )
  }, [faqs, buscaFAQ])

  const logsFiltrados = useMemo(() => {
    const termo = buscaLogs.trim().toLowerCase()
    if (!termo) return logsRecentes
    return logsRecentes.filter((l) =>
      `${l.pergunta} ${l.resposta}`.toLowerCase().includes(termo),
    )
  }, [logsRecentes, buscaLogs])

  useEffect(() => {
    setPaginaLogs(1)
  }, [buscaLogs])

  const totalPaginasLogs = Math.max(
    1,
    Math.ceil(logsFiltrados.length / LOGS_PAGE_SIZE),
  )
  const paginaLogsSegura = Math.min(paginaLogs, totalPaginasLogs)
  const logsPaginados = logsFiltrados.slice(
    (paginaLogsSegura - 1) * LOGS_PAGE_SIZE,
    paginaLogsSegura * LOGS_PAGE_SIZE,
  )

  async function salvarPrompts() {
    setSalvando(true)
    const res = await fetch("/api/admin/ia/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemPromptTenant: promptTenant,
        systemPromptSuporte: promptSuporte,
      }),
    })
    if (res.ok) {
      toast.success("Instruções salvas! A IA já está usando nas próximas respostas.")
    } else {
      toast.error("Erro ao salvar.")
    }
    setSalvando(false)
  }

  async function criarFAQ() {
    if (!faqPergunta.trim() || !faqResposta.trim()) {
      toast.error("Preencha pergunta e resposta.")
      return
    }
    setSalvando(true)
    const res = await fetch("/api/admin/ia/faq", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        pergunta: faqPergunta,
        resposta: faqResposta,
        categoria: faqCategoria,
      }),
    })
    if (res.ok) {
      toast.success("FAQ adicionado! Perguntas similares serão respondidas direto pela base.")
      setShowFAQForm(false)
      setFaqPergunta("")
      setFaqResposta("")
      setFaqCategoria("")
      router.refresh()
    } else {
      toast.error("Erro ao criar FAQ.")
    }
    setSalvando(false)
  }

  async function toggleFAQ(id: string, ativo: boolean) {
    await fetch(`/api/admin/ia/faq/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo: !ativo }),
    })
    router.refresh()
  }

  async function excluirFAQ(id: string) {
    if (!confirm("Excluir este FAQ?")) return
    await fetch(`/api/admin/ia/faq/${id}`, { method: "DELETE" })
    toast.success("FAQ excluído.")
    router.refresh()
  }

  function irParaNovoFAQ(pergunta?: string) {
    if (pergunta) setFaqPergunta(pergunta)
    setShowFAQForm(true)
    setAba("faq")
  }

  const abas = [
    { id: "visao" as AbaId, label: "Visão geral" },
    { id: "prompts" as AbaId, label: "Instruções" },
    { id: "faq" as AbaId, label: "Respostas prontas" },
    { id: "logs" as AbaId, label: "Conversas" },
  ]

  const textareaCls =
    "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground font-mono outline-none focus:border-[var(--accent)] resize-none leading-relaxed"
  const inputCls =
    "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[var(--accent)]"

  const custoLabel =
    custoEstimadoUsd != null
      ? `US$ ${custoEstimadoUsd.toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        })}`
      : "—"

  return (
    <AdminPageShell
      title="IA e FAQ"
      description="Como a IA responde seus clientes, as perguntas que ela já sabe de cor e quanto isso custa."
    >
      <div className="space-y-6">
        <div className="admin-pilula inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAba(a.id)}
              className={cn(
                "flex h-9 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors",
                aba === a.id ? "bg-foreground text-background" : "text-muted hover:text-foreground",
              )}
            >
              {a.label}
            </button>
          ))}
        </div>

        {aba === "visao" && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Cartao escuro className="flex flex-col sm:row-span-2">
                <div className="flex items-center gap-2.5 text-sm font-medium"><Zap className="size-4" aria-hidden /> Respondidas sem gastar IA</div>
                <div className="my-5 grid place-items-center [&_p]:!text-white">
                  <Rosca fatias={[{ valor: logsComFAQ, cor: "var(--accent)" }, { valor: Math.max(0, totalLogs - logsComFAQ), cor: "rgb(255 255 255 / 0.18)" }]} centro={`${taxaFAQ}%`} sub="pela base pronta" />
                </div>
                <p className="mt-auto text-sm text-white/65">Quando a pergunta bate com uma resposta pronta, sai na hora e não custa nada.</p>
              </Cartao>
              {[
                { rotulo: "Perguntas recebidas", valor: totalLogs.toLocaleString("pt-BR"), Icone: MessageCircle, sub: "desde o começo" },
                { rotulo: "Respostas prontas", valor: faqs.length.toLocaleString("pt-BR"), Icone: BookOpen, sub: `${faqs.filter((f) => f.ativo).length} ligadas` },
                { rotulo: "Respondidas pela base", valor: logsComFAQ.toLocaleString("pt-BR"), Icone: ListChecks, sub: "sem chamar o modelo" },
                { rotulo: "Custo estimado", valor: custoLabel, Icone: Coins, sub: logsComTokens > 0 ? `${totalTokens.toLocaleString("pt-BR")} tokens em ${logsComTokens} respostas` : "Aparece depois das primeiras respostas da IA" },
              ].map((c) => (
                <Cartao key={c.rotulo}>
                  <div className="flex items-center justify-between text-sm font-medium text-foreground">{c.rotulo}<c.Icone className="size-4 text-muted" aria-hidden /></div>
                  <p className="mt-4 font-display text-3xl font-bold text-foreground">{c.valor}</p>
                  <p className="mt-1 text-xs text-muted">{c.sub}</p>
                </Cartao>
              ))}
            </div>

            <div className="grid gap-5 xl:grid-cols-12">
            <Bloco titulo="O que mais perguntam" sub="Últimos 30 dias. Transforme as campeãs em resposta pronta." className="xl:col-span-8">
              <Cartao className="p-3 sm:p-4">
                {topPerguntas.length === 0 ? (
                  <div className="grid place-items-center px-4 py-10 text-center">
                    <MessageCircle className="size-6 text-muted" aria-hidden />
                    <p className="mt-2 text-sm font-medium text-foreground">Ninguém perguntou nada ainda</p>
                    <p className="mt-1 max-w-sm text-xs text-muted">Assim que seus clientes usarem o balão de ajuda, as perguntas mais repetidas aparecem aqui.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--color-border-subtle,var(--border))]">
                    {topPerguntas.map((p, i) => (
                      <li key={i} className="flex items-center gap-3 px-2 py-3">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/[0.05] text-xs font-bold text-foreground">{i + 1}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{p.pergunta}</p>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.07]">
                            <div className="admin-barra-ativa h-full rounded-full" style={{ width: `${Math.min(100, (p.total / (topPerguntas[0]?.total ?? 1)) * 100)}%` }} />
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-muted">{p.total}x</span>
                        <button type="button" onClick={() => irParaNovoFAQ(p.pergunta)} title="Virar resposta pronta"
                          className="admin-pilula inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium text-foreground">
                          <Plus className="size-3.5" aria-hidden /> Resposta
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Cartao>
            </Bloco>

            <Bloco titulo="Dica" className="xl:col-span-4">
              <Cartao className="flex flex-col">
                <span className="grid size-10 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[var(--accent)]"><Lightbulb className="size-5" aria-hidden /></span>
                <p className="mt-4 font-semibold text-foreground">Gaste menos com IA</p>
                <p className="mt-1 text-sm text-muted">Cada pergunta que vira resposta pronta deixa de chamar o modelo. Hoje {taxaFAQ}% já sai de graça.</p>
                <button type="button" onClick={() => setAba("faq")} className="mt-5 inline-flex h-10 w-fit items-center gap-2 rounded-full bg-foreground px-4 text-sm font-semibold text-background">
                  <Brain className="size-4" aria-hidden /> Cadastrar respostas
                </button>
              </Cartao>
            </Bloco>
            </div>
          </div>
        )}

        {aba === "prompts" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                Essas instruções são injetadas no prompt da IA (além das regras base). Alterações
                entram em vigor na próxima mensagem.
              </p>
            </div>

            <AdminCard static className="space-y-4 p-6">
              <div>
                <h3 className="font-semibold text-foreground">
                  Assistente do painel (tenant)
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Usado no balão de IA dentro do painel de cada cliente (barbearia, pet shop, estética).
                </p>
              </div>
              <textarea
                value={promptTenant}
                onChange={(e) => setPromptTenant(e.target.value)}
                rows={12}
                className={textareaCls}
                placeholder={PLACEHOLDER_INSTRUCOES}
              />
              <p className="text-xs text-muted">{promptTenant.length} caracteres</p>
            </AdminCard>

            <AdminCard static className="space-y-4 p-6">
              <div>
                <h3 className="font-semibold text-foreground">
                  Assistente de suporte (dashboard)
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Usado no chat do dashboard do cliente e no chat interno da equipe.
                </p>
              </div>
              <textarea
                value={promptSuporte}
                onChange={(e) => setPromptSuporte(e.target.value)}
                rows={12}
                className={textareaCls}
                placeholder={PLACEHOLDER_INSTRUCOES}
              />
              <p className="text-xs text-muted">{promptSuporte.length} caracteres</p>
            </AdminCard>

            <button
              type="button"
              onClick={salvarPrompts}
              disabled={salvando}
              className="rounded-xl bg-[var(--accent)] px-8 py-3 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              {salvando ? "Salvando..." : "Salvar instruções"}
            </button>
          </div>
        )}

        {aba === "faq" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-foreground">Base de conhecimento</h3>
                <p className="text-sm text-muted">
                  Único lugar para gerenciar FAQs. Match &gt;50% das palavras → resposta direta,
                  sem chamar o modelo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFAQForm(true)}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                + Adicionar FAQ
              </button>
            </div>

            {showFAQForm && (
              <div className="space-y-4 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/5 p-6">
                <h4 className="font-semibold text-foreground">Novo FAQ</h4>
                <div>
                  <label className="mb-1 block text-sm font-medium text-muted">Pergunta</label>
                  <input
                    value={faqPergunta}
                    onChange={(e) => setFaqPergunta(e.target.value)}
                    placeholder="Como adicionar um novo serviço?"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-muted">
                    Resposta ideal
                  </label>
                  <textarea
                    value={faqResposta}
                    onChange={(e) => setFaqResposta(e.target.value)}
                    placeholder="Para adicionar um serviço, vá em Serviços → Novo serviço..."
                    rows={5}
                    className={cn(textareaCls, "font-sans")}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-muted">
                    Categoria (opcional)
                  </label>
                  <input
                    value={faqCategoria}
                    onChange={(e) => setFaqCategoria(e.target.value)}
                    placeholder="Ex: Agenda, Financeiro, Configurações..."
                    className={inputCls}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={criarFAQ}
                    disabled={salvando}
                    className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {salvando ? "Salvando..." : "Salvar FAQ"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowFAQForm(false)
                      setFaqPergunta("")
                      setFaqResposta("")
                    }}
                    className="rounded-lg border border-border px-5 py-2.5 text-sm text-muted hover:text-foreground"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            <input
              value={buscaFAQ}
              onChange={(e) => setBuscaFAQ(e.target.value)}
              placeholder="Buscar por pergunta, resposta ou categoria…"
              className="w-full max-w-xl rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />

            {faqs.length === 0 ? (
              <AdminCard static className="p-10 text-center">
                <p className="font-semibold text-foreground">Nenhum FAQ cadastrado</p>
                <p className="mt-1 text-sm text-muted">
                  Adicione perguntas frequentes para treinar a IA e economizar tokens.
                </p>
              </AdminCard>
            ) : faqsFiltrados.length === 0 ? (
              <p className="text-sm text-muted">Nenhum resultado para essa busca.</p>
            ) : (
              <div className="space-y-3">
                {faqsFiltrados.map((faq) => (
                  <AdminCard
                    key={faq.id}
                    static
                    className={cn("p-5 transition", !faq.ativo && "opacity-50")}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        {faq.categoria && (
                          <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] px-2 py-0.5 text-xs font-medium text-[var(--accent)]">
                            {faq.categoria}
                          </span>
                        )}
                        <p className="mt-2 font-semibold text-foreground">{faq.pergunta}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-muted">{faq.resposta}</p>
                        <p className="mt-2 text-xs text-muted">Usado {faq.usos}x</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFAQ(faq.id, faq.ativo)}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold transition",
                            faq.ativo
                              ? "bg-emerald-500/10 text-emerald-600"
                              : "bg-border text-muted",
                          )}
                        >
                          {faq.ativo ? "Ativo" : "Inativo"}
                        </button>
                        <button
                          type="button"
                          onClick={() => excluirFAQ(faq.id)}
                          className="rounded-lg border border-red-500/20 px-2 py-1 text-xs text-red-500 hover:bg-red-500/5"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  </AdminCard>
                ))}
              </div>
            )}
          </div>
        )}

        {aba === "logs" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-foreground">
                Conversas registradas ({logsFiltrados.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] px-3 py-1 text-xs font-medium text-[var(--accent)]">
                  Tenant
                </span>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                  Suporte
                </span>
                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-600">
                  FAQ
                </span>
                <span className="rounded-full bg-border px-3 py-1 text-xs font-medium text-muted">
                  IA
                </span>
              </div>
            </div>

            <input
              value={buscaLogs}
              onChange={(e) => setBuscaLogs(e.target.value)}
              placeholder="Buscar por pergunta ou resposta…"
              className="w-full max-w-xl rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
            />

            {logsRecentes.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma conversa registrada ainda.</p>
            ) : logsFiltrados.length === 0 ? (
              <p className="text-sm text-muted">Nenhum resultado para essa busca.</p>
            ) : (
              <div className="space-y-2">
                {logsPaginados.map((log) => (
                  <AdminCard key={log.id} static className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                              log.tipo === "tenant"
                                ? "bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent)]"
                                : "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
                            )}
                          >
                            {log.tipo}
                          </span>
                          {log.usouFAQ ? (
                            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                              FAQ
                            </span>
                          ) : (
                            <span className="rounded-full bg-border px-2 py-0.5 text-[10px] font-semibold text-muted">
                              IA
                            </span>
                          )}
                          {log.tokensUsados != null && log.tokensUsados > 0 && (
                            <span className="text-[10px] text-muted">
                              {log.tokensUsados} tokens
                            </span>
                          )}
                        </div>
                        <p className="truncate text-sm font-medium text-foreground">
                          P: {log.pergunta}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-muted">R: {log.resposta}</p>
                      </div>
                      <p className="shrink-0 text-xs text-muted">
                        {new Date(log.criadoEm).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </AdminCard>
                ))}

                {totalPaginasLogs > 1 ? (
                  <div className="flex items-center justify-between border-t border-border pt-3 text-sm text-muted">
                    <span>
                      Página {paginaLogsSegura} de {totalPaginasLogs} ·{" "}
                      {logsFiltrados.length} conversa
                      {logsFiltrados.length === 1 ? "" : "s"}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPaginaLogs((p) => Math.max(1, p - 1))
                        }
                        disabled={paginaLogsSegura <= 1}
                        className="rounded-md border border-border px-3 py-1.5 text-sm font-medium disabled:opacity-40"
                      >
                        Anterior
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPaginaLogs((p) =>
                            Math.min(totalPaginasLogs, p + 1),
                          )
                        }
                        disabled={paginaLogsSegura >= totalPaginasLogs}
                        className="rounded-md border border-border px-3 py-1.5 text-sm font-medium disabled:opacity-40"
                      >
                        Próxima
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}
      </div>
    </AdminPageShell>
  )
}
