"use client"

import { AreaChamadoIcon } from "@/components/staff/area-chamado-icon"
import { cn } from "@/lib/cn"
import {
  AREA_CHAMADO_LABEL,
  PRIORIDADE_CHAMADO_LABEL,
  STATUS_CHAMADO_LABEL,
  codigoChamado,
  tempoRelativoCurto,
} from "@/lib/chamados-ui"
import { Avatar, Cartao, Segmentos, Selo } from "@/components/admin-novo/kit"
import { ArrowUpRight, Check, Inbox, LayoutGrid, Search, Timer, UserX } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

const FILTRO = "h-10 rounded-full border border-border bg-surface px-3.5 text-sm text-foreground"
const ACAO = "h-8 rounded-full border border-border bg-transparent px-2 text-xs text-foreground outline-none hover:bg-foreground/[0.03] disabled:opacity-60"
const NICHO_CHAMADO: Record<string, string> = { BARBEARIA: "Barbearia", PETSHOP: "Pet shop", ESTETICA: "Estética" }

type AbaFiltro =
  | "NOVAS"
  | "ABERTO"
  | "EM_ATENDIMENTO"
  | "AGUARDANDO_CLIENTE"
  | "RESOLVIDO"
  | "TODOS"

type ChamadoAdmin = {
  id: string
  /** O cliente falou por último e ninguém abriu ainda. */
  nova: boolean
  titulo: string
  status: string
  prioridade: string
  areaDestino: string
  criadoEm: string | Date
  nomeAbridor: string
  emailAbridor?: string | null
  tipoAbridor: string
  cargoAbridor: string | null
  nicho: string | null
  atendente: { id: string; nome: string; cargo: string } | null
  _count: { mensagens: number }
  ultimaMensagem: { conteudo: string; criadoEm: string | Date } | null
}

type Profissional = { id: string; nome: string; cargo: string }

type Stats = {
  abertos: number
  emAtendimento: number
  aguardando: number
  resolvidos: number
  todos: number
  semAtendente: number
  totalAbertosAtivos: number
  tempoMedioHoras: number | null
  porArea: Record<string, number>
}

export function AdminChamadosShell({
  chamados,
  profissionais,
  stats,
}: {
  chamados: ChamadoAdmin[]
  profissionais: Profissional[]
  stats: Stats
}) {
  const router = useRouter()
  // Mensagem nova aparece sem recarregar a página.
  useEffect(() => {
    const t = setInterval(() => !document.hidden && router.refresh(), 15_000)
    return () => clearInterval(t)
  }, [router])
  const [abaAtiva, setAbaAtiva] = useState<AbaFiltro>("NOVAS")
  const [areaFiltro, setAreaFiltro] = useState("TODAS")
  const [urgenciaFiltro, setUrgenciaFiltro] = useState("TODAS")
  const [profissionalFiltro, setProfissionalFiltro] = useState("TODOS")
  const [busca, setBusca] = useState("")
  const [pagina, setPagina] = useState(1)
  const [processando, setProcessando] = useState<string | null>(null)
  const PAGE_SIZE = 20

  const abas: { id: AbaFiltro; label: string; count: number }[] = [
    { id: "NOVAS", label: "Esperando você", count: chamados.filter((c) => c.nova).length },
    { id: "ABERTO", label: "Abertos", count: stats.abertos },
    { id: "EM_ATENDIMENTO", label: "Em atendimento", count: stats.emAtendimento },
    { id: "AGUARDANDO_CLIENTE", label: "Aguardando", count: stats.aguardando },
    { id: "RESOLVIDO", label: "Resolvidos", count: stats.resolvidos },
    { id: "TODOS", label: "Todos", count: stats.todos },
  ]

  const chamadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return chamados.filter((c) => {
      const statusOk =
        abaAtiva === "NOVAS"
          ? c.nova
          : abaAtiva === "TODOS"
          ? true
          : abaAtiva === "RESOLVIDO"
            ? c.status === "RESOLVIDO" || c.status === "FECHADO"
            : abaAtiva === "AGUARDANDO_CLIENTE"
              ? c.status === "AGUARDANDO_CLIENTE" ||
                c.status === "AGUARDANDO_INTERNO"
              : c.status === abaAtiva
      const areaOk =
        areaFiltro === "TODAS" || c.areaDestino === areaFiltro
      const urgenciaOk =
        urgenciaFiltro === "TODAS" || c.prioridade === urgenciaFiltro
      const profOk =
        profissionalFiltro === "TODOS"
          ? true
          : profissionalFiltro === "SEM"
            ? !c.atendente
            : c.atendente?.id === profissionalFiltro
      const buscaOk = termo
        ? [c.titulo, c.nomeAbridor, c.emailAbridor ?? "", c.ultimaMensagem?.conteudo ?? ""]
            .join(" ")
            .toLowerCase()
            .includes(termo)
        : true
      return statusOk && areaOk && urgenciaOk && profOk && buscaOk
    })
  }, [chamados, abaAtiva, areaFiltro, urgenciaFiltro, profissionalFiltro, busca])

  const totalPaginas = Math.max(1, Math.ceil(chamadosFiltrados.length / PAGE_SIZE))
  const paginaSegura = Math.min(pagina, totalPaginas)
  const chamadosPaginados = chamadosFiltrados.slice(
    (paginaSegura - 1) * PAGE_SIZE,
    paginaSegura * PAGE_SIZE,
  )

  useEffect(() => {
    setPagina(1)
  }, [abaAtiva, areaFiltro, urgenciaFiltro, profissionalFiltro, busca])

  async function atribuir(chamadoId: string, atendenteId: string) {
    setProcessando(chamadoId)
    const res = await fetch(`/api/atendimento/chamados/${chamadoId}/atribuir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ atendenteId }),
    })
    if (res.ok) {
      toast.success("Chamado atribuído!")
      router.refresh()
    } else toast.error("Erro ao atribuir.")
    setProcessando(null)
  }

  async function mudarStatus(chamadoId: string, status: string) {
    setProcessando(chamadoId)
    const res = await fetch(`/api/atendimento/chamados/${chamadoId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      toast.success("Status atualizado!")
      router.refresh()
    } else toast.error("Erro ao atualizar status.")
    setProcessando(null)
  }

  async function mudarPrioridade(chamadoId: string, prioridade: string) {
    setProcessando(chamadoId)
    const res = await fetch(
      `/api/atendimento/chamados/${chamadoId}/prioridade`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prioridade }),
      },
    )
    if (res.ok) {
      toast.success("Urgência atualizada!")
      router.refresh()
    } else toast.error("Erro ao atualizar urgência.")
    setProcessando(null)
  }

  async function encaminhar(chamadoId: string, areaDestino: string) {
    setProcessando(chamadoId)
    const res = await fetch(
      `/api/atendimento/chamados/${chamadoId}/encaminhar`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ areaDestino }),
      },
    )
    if (res.ok) {
      toast.success("Chamado encaminhado!")
      router.refresh()
    } else {
      const data = await res.json().catch(() => ({}))
      toast.error(
        typeof data.error === "string" ? data.error : "Erro ao encaminhar.",
      )
    }
    setProcessando(null)
  }

  const tempoMedioLabel =
    stats.tempoMedioHoras == null
      ? "—"
      : stats.tempoMedioHoras < 1
        ? `${Math.round(stats.tempoMedioHoras * 60)}min`
        : `${stats.tempoMedioHoras.toFixed(1)}h`

  const CORES_AREA: Record<string, string> = { SUPORTE: "var(--accent)", FINANCEIRO: "#f59e0b", COMERCIAL: "#8b5cf6", TECNICO: "#0ea5e9", MARKETING: "#ec4899", ADMIN: "#64748b" }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cartao escuro className="flex flex-col">
          <div className="flex items-center justify-between text-sm font-medium">Esperando alguém <UserX className="size-4 opacity-70" aria-hidden /></div>
          <p className="mt-4 font-display text-[40px] font-bold leading-none">{stats.semAtendente}</p>
          <p className="mt-2 text-xs text-white/60">{stats.semAtendente ? "chamados sem ninguém atendendo" : "todo mundo já tem atendente"}</p>
          {stats.semAtendente ? (
            <button type="button" onClick={() => { setAbaAtiva("TODOS"); setProfissionalFiltro("SEM") }}
              className="mt-4 inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-[#0d1424]">
              Ver quais <ArrowUpRight className="size-3.5" aria-hidden />
            </button>
          ) : null}
        </Cartao>
        <Cartao>
          <div className="flex items-center justify-between text-sm font-medium text-foreground">Em aberto <Inbox className="size-4 text-muted" aria-hidden /></div>
          <p className="mt-4 font-display text-[40px] font-bold leading-none text-foreground">{stats.totalAbertosAtivos}</p>
          <p className="mt-2 text-xs text-muted">{stats.emAtendimento} em atendimento · {stats.aguardando} esperando o cliente</p>
        </Cartao>
        <Cartao>
          <div className="flex items-center justify-between text-sm font-medium text-foreground">Primeira resposta <Timer className="size-4 text-muted" aria-hidden /></div>
          <p className="mt-4 font-display text-[40px] font-bold leading-none text-foreground">{tempoMedioLabel}</p>
          <p className="mt-2 text-xs text-muted">tempo médio até alguém responder</p>
        </Cartao>
        <Cartao>
          <div className="mb-4 flex items-center justify-between text-sm font-medium text-foreground">Por área <LayoutGrid className="size-4 text-muted" aria-hidden /></div>
          <Segmentos partes={Object.entries(stats.porArea).map(([area, n]) => ({ rotulo: AREA_CHAMADO_LABEL[area] ?? area, valor: n, cor: CORES_AREA[area] ?? "#94a3b8" }))} />
        </Cartao>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="admin-pilula inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
          {abas.map((aba) => (
            <button
              key={aba.id}
              type="button"
              onClick={() => setAbaAtiva(aba.id)}
              aria-pressed={abaAtiva === aba.id}
              className={cn(
                "flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors",
                abaAtiva === aba.id ? "bg-foreground text-background" : "text-muted hover:text-foreground",
              )}
            >
              {aba.label}
              <span className={cn("rounded-full px-1.5 text-[11px] font-semibold", abaAtiva === aba.id ? "bg-background/20" : "bg-foreground/[0.06]")}>{aba.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="admin-cartao flex flex-wrap items-center gap-2 rounded-[22px] p-2">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por assunto, cliente ou e-mail"
            aria-label="Buscar chamados"
            className="h-10 w-full rounded-full border border-border bg-surface pl-10 pr-3 text-sm outline-none"
          />
        </div>
          <select value={areaFiltro} onChange={(e) => setAreaFiltro(e.target.value)} className={FILTRO} aria-label="Área">
            <option value="TODAS">Todas as áreas</option>
            {Object.entries(AREA_CHAMADO_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select value={urgenciaFiltro} onChange={(e) => setUrgenciaFiltro(e.target.value)} className={FILTRO} aria-label="Urgência">
            <option value="TODAS">Qualquer urgência</option>
            {Object.entries(PRIORIDADE_CHAMADO_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select value={profissionalFiltro} onChange={(e) => setProfissionalFiltro(e.target.value)} className={FILTRO} aria-label="Quem atende">
            <option value="TODOS">Qualquer pessoa</option>
            <option value="SEM">Sem atendente</option>
            {profissionais.map((p) => (
              <option key={p.id} value={p.id}>{p.nome} ({AREA_CHAMADO_LABEL[p.cargo] ?? p.cargo})</option>
            ))}
          </select>
      </div>

      {chamadosFiltrados.length === 0 ? (
        <div className="admin-cartao grid place-items-center rounded-[22px] px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]"><Check className="size-5" aria-hidden /></span>
          <p className="mt-3 font-semibold text-foreground">Nada por aqui</p>
          <p className="mt-1 text-sm text-muted">Nenhum chamado com esses filtros. Quando um cliente pedir ajuda, aparece aqui.</p>
        </div>
      ) : (
        <div className="admin-cartao overflow-hidden rounded-[22px]">
          {chamadosPaginados.map((chamado) => {
            const aberto = chamado.status !== "RESOLVIDO" && chamado.status !== "FECHADO";
            return (
            <div
              key={chamado.id}
              className="border-t border-[var(--color-border-subtle,var(--border))] px-4 py-4 first:border-t-0 sm:px-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <Avatar nome={chamado.nomeAbridor} tamanho={40} className="hidden sm:grid" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link href={`/admin/chamados/${chamado.id}`} className="mr-1 text-[15px] font-semibold text-foreground hover:underline">
                      {chamado.nova ? <span className="mr-2 inline-block size-2.5 rounded-full bg-red-600 align-middle" role="img" aria-label="Mensagem nova" /> : null}
                      {chamado.titulo}
                    </Link>
                    <Selo tom={chamado.status === "ABERTO" ? "marca" : chamado.status === "EM_ATENDIMENTO" ? "verde" : chamado.status === "AGUARDANDO_CLIENTE" ? "ambar" : "cinza"}>
                      {STATUS_CHAMADO_LABEL[chamado.status] ?? chamado.status}
                    </Selo>
                    {chamado.prioridade === "ALTA" || chamado.prioridade === "URGENTE" ? (
                      <Selo tom="vermelho">{PRIORIDADE_CHAMADO_LABEL[chamado.prioridade]}</Selo>
                    ) : null}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted">
                    <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                      <AreaChamadoIcon area={chamado.areaDestino} />
                      {AREA_CHAMADO_LABEL[chamado.areaDestino] ?? chamado.areaDestino}
                    </span>
                    <span aria-hidden>·</span>
                    <span>
                      {chamado.nomeAbridor}
                      {chamado.cargoAbridor
                        ? ` (${AREA_CHAMADO_LABEL[chamado.cargoAbridor] ?? chamado.cargoAbridor})`
                        : ""}
                      {chamado.nicho ? ` · ${NICHO_CHAMADO[String(chamado.nicho)] ?? String(chamado.nicho).toLowerCase()}` : ""}
                    </span>
                    <span aria-hidden>·</span>
                    <span>há {tempoRelativoCurto(chamado.criadoEm)}</span>
                    {chamado._count.mensagens > 0 ? (
                      <>
                        <span aria-hidden>·</span>
                        <span>
                          {chamado._count.mensagens} {chamado._count.mensagens === 1 ? "mensagem" : "mensagens"}
                        </span>
                      </>
                    ) : null}
                    <span aria-hidden>·</span>
                    <span className={chamado.atendente ? undefined : "font-medium text-amber-700 dark:text-amber-400"}>
                      {chamado.atendente ? chamado.atendente.nome : "Sem atendente"}
                    </span>
                    <span className="font-mono text-xs opacity-70">{codigoChamado(chamado.id)}</span>
                  </div>

                  {chamado.ultimaMensagem && (
                    <p className="mt-2.5 max-w-2xl truncate rounded-2xl rounded-tl-md bg-foreground/[0.04] px-3.5 py-2 text-sm text-foreground/80">
                      {chamado.ultimaMensagem.conteudo}
                    </p>
                  )}

                  {aberto ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <select
                        value={chamado.prioridade}
                        disabled={processando === chamado.id}
                        onChange={(e) => mudarPrioridade(chamado.id, e.target.value)}
                        aria-label="Urgência"
                        className={ACAO}
                      >
                        {Object.entries(PRIORIDADE_CHAMADO_LABEL).map(([value, label]) => (
                          <option key={value} value={value}>
                            Urgência: {label}
                          </option>
                        ))}
                      </select>
                      <select
                        defaultValue=""
                        disabled={processando === chamado.id}
                        onChange={(e) => {
                          if (e.target.value) {
                            atribuir(chamado.id, e.target.value)
                            e.target.value = ""
                          }
                        }}
                        aria-label="Atribuir"
                        className={ACAO}
                      >
                        <option value="">Atribuir a…</option>
                        {profissionais
                          .filter((p) => p.cargo === chamado.areaDestino || p.cargo === "ADMIN")
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome}
                            </option>
                          ))}
                      </select>
                      <select
                        defaultValue=""
                        disabled={processando === chamado.id}
                        onChange={(e) => {
                          if (e.target.value) {
                            encaminhar(chamado.id, e.target.value)
                            e.target.value = ""
                          }
                        }}
                        aria-label="Encaminhar"
                        className={ACAO}
                      >
                        <option value="">Encaminhar para…</option>
                        {Object.entries(AREA_CHAMADO_LABEL)
                          .filter(([k]) => k !== chamado.areaDestino)
                          .map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                      </select>
                    </div>
                  ) : null}
                </div>

                <div className="flex shrink-0 gap-2">
                  {aberto ? (
                    <button
                      type="button"
                      onClick={() => mudarStatus(chamado.id, "RESOLVIDO")}
                      disabled={processando === chamado.id}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-medium text-foreground hover:bg-foreground/[0.04] disabled:opacity-60"
                    >
                      <Check className="size-4" aria-hidden /> Resolver
                    </button>
                  ) : null}
                  <Link
                    href={`/admin/chamados/${chamado.id}`}
                    className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-sm font-semibold text-background hover:opacity-90"
                  >
                    Abrir
                  </Link>
                </div>
              </div>
            </div>
            );
          })}

          {totalPaginas > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted sm:px-5">
              <span>
                Página {paginaSegura} de {totalPaginas} · {chamadosFiltrados.length}{" "}
                chamado{chamadosFiltrados.length === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  disabled={paginaSegura <= 1}
                  className="rounded-full border border-border px-3.5 py-1.5 text-sm font-medium disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPagina((p) => Math.min(totalPaginas, p + 1))
                  }
                  disabled={paginaSegura >= totalPaginas}
                  className="rounded-full border border-border px-3.5 py-1.5 text-sm font-medium disabled:opacity-40"
                >
                  Próxima
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
