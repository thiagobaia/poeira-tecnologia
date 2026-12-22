"use client"

import { PasswordInput } from "@/components/ui/password-input"
import { cn } from "@/lib/cn"
import type { CargoPlataforma } from "@/generated/prisma/client"
import { Avatar } from "@/components/admin-novo/kit"
import { KeyRound, Pencil, Plus, Power, Search, Trash2, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { toast } from "sonner"

const CARGOS: { value: CargoPlataforma; label: string }[] = [
  { value: "SUPORTE", label: "Suporte" },
  { value: "FINANCEIRO", label: "Financeiro" },
  { value: "MARKETING", label: "Marketing" },
  { value: "COMERCIAL", label: "Comercial" },
  { value: "TECNICO", label: "Técnico" },
  { value: "ADMIN", label: "Admin" },
]

const inputCls =
  "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[var(--accent)]"

type ProfissionalItem = {
  id: string
  nome: string
  email: string
  cargo: CargoPlataforma
  ativo: boolean
  createdAt: string | Date
  user: { email: string; createdAt: string | Date }
}

type ProfissionaisPlataformaShellProps = {
  profissionais: ProfissionalItem[]
  /** Quando true, omite o header próprio (página já usa AdminPageShell). */
  embedded?: boolean
}

type ModalEditarProps = {
  prof: ProfissionalItem
  onFechar: () => void
  onSalvar: () => void
}

function ModalEditarProfissional({ prof, onFechar, onSalvar }: ModalEditarProps) {
  const [nome, setNome] = useState(prof.nome)
  const [cargo, setCargo] = useState(prof.cargo)
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    setSalvando(true)
    try {
      const res = await fetch(`/api/admin/profissionais-plataforma/${prof.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, cargo }),
      })
      if (res.ok) {
        toast.success("Profissional atualizado!")
        onSalvar()
      } else {
        toast.error("Erro ao salvar.")
      }
    } catch {
      toast.error("Erro de conexão.")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">Editar profissional</h3>
          <button
            type="button"
            onClick={onFechar}
            className="text-muted hover:text-foreground text-xl"
          >
            ×
          </button>
        </div>
        <div>
          <label className="block text-sm font-medium text-muted mb-1">Nome</label>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-muted mb-1">Cargo</label>
          <select
            value={cargo}
            onChange={(e) => setCargo(e.target.value as CargoPlataforma)}
            className={inputCls}
          >
            {CARGOS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="flex-1 rounded-lg bg-[var(--accent)] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
          <button
            type="button"
            onClick={onFechar}
            className="flex-1 rounded-lg border border-border py-2.5 text-sm text-muted"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

type ModalResetarProps = {
  prof: ProfissionalItem
  onFechar: () => void
  onSalvar: () => void
}

function ModalResetarSenha({ prof, onFechar, onSalvar }: ModalResetarProps) {
  const [novaSenha, setNovaSenha] = useState("")
  const [salvando, setSalvando] = useState(false)

  async function salvar() {
    if (novaSenha.length < 8) {
      toast.error("Mínimo 8 caracteres.")
      return
    }
    setSalvando(true)
    try {
      const res = await fetch(`/api/admin/profissionais-plataforma/${prof.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ novaSenha }),
      })
      if (res.ok) {
        toast.success("Senha resetada!")
        onSalvar()
      } else {
        toast.error("Erro ao resetar senha.")
      }
    } catch {
      toast.error("Erro de conexão.")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">
            Resetar senha — {prof.nome}
          </h3>
          <button
            type="button"
            onClick={onFechar}
            className="text-muted hover:text-foreground text-xl"
          >
            ×
          </button>
        </div>
        <div>
          <label className="block text-sm font-medium text-muted mb-1">Nova senha</label>
          <PasswordInput
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            className={inputCls}
          />
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="flex-1 rounded-lg bg-[var(--accent)] py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {salvando ? "Resetando..." : "Resetar senha"}
          </button>
          <button
            type="button"
            onClick={onFechar}
            className="flex-1 rounded-lg border border-border py-2.5 text-sm text-muted"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

export function ProfissionaisPlataformaShell({
  profissionais,
  embedded = false,
}: ProfissionaisPlataformaShellProps) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [nome, setNome] = useState("")
  const [email, setEmail] = useState("")
  const [cargo, setCargo] = useState<CargoPlataforma>("SUPORTE")
  const [senha, setSenha] = useState("")
  const [profSelecionado, setProfSelecionado] = useState<ProfissionalItem | null>(null)
  const [modalTipo, setModalTipo] = useState<"editar" | "senha" | null>(null)
  const [busca, setBusca] = useState("")
  const [statusFiltro, setStatusFiltro] = useState<"todos" | "ativo" | "inativo">("todos")

  const profissionaisFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return profissionais.filter((p) => {
      if (statusFiltro === "ativo" && !p.ativo) return false
      if (statusFiltro === "inativo" && p.ativo) return false
      if (!termo) return true
      const campos = `${p.nome} ${p.email} ${p.user.email} ${p.cargo}`.toLowerCase()
      return campos.includes(termo)
    })
  }, [profissionais, busca, statusFiltro])

  function fecharModal() {
    setProfSelecionado(null)
    setModalTipo(null)
  }

  function onModalSalvar() {
    fecharModal()
    router.refresh()
  }

  async function criarProfissional() {
    if (!nome.trim() || !email.trim() || !senha.trim()) {
      toast.error("Preencha todos os campos.")
      return
    }
    setProcessando(true)
    try {
      const res = await fetch("/api/admin/profissionais-plataforma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, email, cargo, senha }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao criar profissional.")
        return
      }
      toast.success(data.message ?? "Profissional criado!")
      setShowForm(false)
      setNome("")
      setEmail("")
      setSenha("")
      setCargo("SUPORTE")
      router.refresh()
    } catch {
      toast.error("Erro de conexão.")
    } finally {
      setProcessando(false)
    }
  }

  async function toggleAtivo(id: string, ativo: boolean) {
    setProcessando(true)
    try {
      const res = await fetch(`/api/admin/profissionais-plataforma/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ativo: !ativo }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao atualizar.")
        return
      }
      toast.success(data.message ?? "Atualizado!")
      router.refresh()
    } catch {
      toast.error("Erro de conexão.")
    } finally {
      setProcessando(false)
    }
  }

  async function excluir(id: string, nomeProf: string) {
    if (!confirm(`Excluir o profissional "${nomeProf}"? Esta ação não pode ser desfeita.`)) {
      return
    }
    setProcessando(true)
    try {
      const res = await fetch(`/api/admin/profissionais-plataforma/${id}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao excluir.")
        return
      }
      toast.success(data.message ?? "Profissional excluído!")
      router.refresh()
    } catch {
      toast.error("Erro de conexão.")
    } finally {
      setProcessando(false)
    }
  }

  return (
    <div className="space-y-6">
      {embedded ? null : (
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-muted">
              Administração
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
              Profissionais Plataforma
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            {showForm ? "Cancelar" : "+ Novo profissional"}
          </button>
        </div>
      )}

      {showForm && (
        <div className="rounded-2xl border border-border bg-surface p-6 space-y-4">
          <h2 className="font-semibold text-foreground">Novo profissional</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs text-muted">Nome</label>
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="text-xs text-muted">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="text-xs text-muted">Cargo</label>
              <select
                value={cargo}
                onChange={(e) => setCargo(e.target.value as CargoPlataforma)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              >
                {CARGOS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted">Senha inicial</label>
              <div className="mt-1">
                <PasswordInput
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={criarProfissional}
            disabled={processando}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
          >
            {processando ? "Salvando..." : "Criar profissional"}
          </button>
        </div>
      )}

      <div className="admin-cartao flex flex-wrap items-center gap-2 rounded-[22px] p-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, e-mail ou cargo…"
            className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-9 text-sm outline-none focus:border-[var(--accent)]"
          />
          {busca ? (
            <button
              type="button"
              onClick={() => setBusca("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <select
          value={statusFiltro}
          onChange={(e) =>
            setStatusFiltro(e.target.value as "todos" | "ativo" | "inativo")
          }
          aria-label="Filtrar por status"
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        >
          <option value="todos">Status: todos</option>
          <option value="ativo">Status: ativos</option>
          <option value="inativo">Status: inativos</option>
        </select>
        {embedded ? (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-accent)] px-4 text-sm font-semibold text-white hover:opacity-90"
          >
            {showForm ? <X className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
            {showForm ? "Cancelar" : "Adicionar pessoa"}
          </button>
        ) : null}
      </div>

      {profissionaisFiltrados.length === 0 ? (
        <div className="admin-cartao grid place-items-center rounded-[22px] px-6 py-14 text-center">
          <p className="font-semibold text-foreground">
            {busca || statusFiltro !== "todos" ? "Ninguém com esses filtros" : "Só você por enquanto"}
          </p>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {busca || statusFiltro !== "todos"
              ? "Tente outra busca ou mostre todos."
              : "Adicione quem cuida do suporte, do financeiro ou das vendas. Cada pessoa entra com o próprio e-mail."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {profissionaisFiltrados.map((p) => (
            <article key={p.id} className={cn("admin-cartao flex flex-col rounded-[22px] p-5", !p.ativo && "opacity-70")}>
              <div className="flex items-start gap-3">
                <Avatar nome={p.nome} tamanho={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground">{p.nome}</p>
                  <p className="truncate text-sm text-muted">{p.user.email}</p>
                </div>
                <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", p.ativo ? "border-emerald-500/25 text-emerald-700" : "border-border text-muted")}>
                  <span className={cn("size-1.5 rounded-full", p.ativo ? "bg-emerald-500" : "bg-foreground/30")} />
                  {p.ativo ? "Ativo" : "Inativo"}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-muted">
                <span className="rounded-full bg-foreground/[0.05] px-2.5 py-1 font-medium capitalize text-foreground">{p.cargo.toLowerCase()}</span>
                <span>desde {new Date(p.createdAt).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "")}</span>
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-[var(--color-border-subtle,var(--border))] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setProfSelecionado(p)
                    setModalTipo("editar")
                  }}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-full bg-foreground text-sm font-semibold text-background"
                >
                  <Pencil className="size-3.5" aria-hidden /> Editar
                </button>
                <button
                  type="button"
                  title="Trocar a senha"
                  aria-label={`Trocar a senha de ${p.nome}`}
                  onClick={() => {
                    setProfSelecionado(p)
                    setModalTipo("senha")
                  }}
                  className="grid size-9 place-items-center rounded-full border border-border text-muted hover:text-foreground"
                >
                  <KeyRound className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  title={p.ativo ? "Desativar acesso" : "Reativar acesso"}
                  aria-label={p.ativo ? `Desativar ${p.nome}` : `Reativar ${p.nome}`}
                  onClick={() => toggleAtivo(p.id, p.ativo)}
                  disabled={processando}
                  className="grid size-9 place-items-center rounded-full border border-border text-muted hover:text-foreground disabled:opacity-60"
                >
                  <Power className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  title="Excluir"
                  aria-label={`Excluir ${p.nome}`}
                  onClick={() => excluir(p.id, p.nome)}
                  disabled={processando}
                  className="grid size-9 place-items-center rounded-full border border-border text-red-500 hover:bg-red-500/10 disabled:opacity-60"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {profSelecionado && modalTipo === "editar" && (
        <ModalEditarProfissional
          prof={profSelecionado}
          onFechar={fecharModal}
          onSalvar={onModalSalvar}
        />
      )}
      {profSelecionado && modalTipo === "senha" && (
        <ModalResetarSenha
          prof={profSelecionado}
          onFechar={fecharModal}
          onSalvar={onModalSalvar}
        />
      )}
    </div>
  )
}
