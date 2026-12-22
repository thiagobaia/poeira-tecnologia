"use client"

import {
  NichoCadastroCards,
  SubSegmentoPetshopCards,
} from "@/components/forms/nicho-cadastro-cards"
import { SubSegmentoEsteticaCards } from "@/components/forms/sub-segmento-estetica-cards"
import { PremiumPageCard } from "@/components/ui/premium-card"
import { BadgeSubSegmento } from "@/components/dashboard/badge-sub-segmento"
import { NichoIcon } from "@/components/tenant-public/nicho-icon"
import { cn } from "@/lib/cn"
import {
  isSubSegmentoEstetica,
  isSubSegmentoPetshop,
  nichoExigeSubSegmento,
  nomeUnidadeExemplo,
  slugUnidadeExemplo,
  nomeNegocioExemplo,
  slugNegocioExemplo,
  type NichoValue,
  type SubSegmentoEsteticaValue,
  type SubSegmentoPetshopValue,
} from "@/lib/nicho"
import {
  agruparUnidadesPorSubdominio,
  enderecoPublico,
  urlPublicaUnidade,
} from "@/lib/unidade-endereco"
import { Globe, Lock } from "lucide-react"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

type SubdominioResumo = {
  id: string
  slug: string
  nicho: string
}

type Unidade = {
  id: string
  nome: string
  nicho: string
  subSegmento?: string | null
  principal: boolean
  ativa: boolean
  congeladaPorPagamento?: boolean
  createdAt: string
  subdominioId: string | null
  subdominio: SubdominioResumo | null
  dominioProprio?: string | null
  dicaSitePublicoVistaEm?: string | null
}

type AbaUnidadesProps = {
  account: { id: string; nome: string; nicho: string; slugPrincipal: string }
  plano: { maxUnidades: number; nome: string } | null
  tenantUrl: string
  acessoUnidadePermitido: boolean
  mensagemBloqueioUnidade: string | null
  onAdicionarPacote?: () => void
  onIrParaPlano?: () => void
}

const NICHO_LABELS: Record<string, string> = {
  BARBEARIA: "Barbearia",
  ACADEMIA: "Academia",
  PETSHOP: "Pet shop",
  ESTETICA: "Estética",
}

function EnderecoLinha({
  slug,
  dominioProprio,
  className,
}: {
  slug?: string | null
  dominioProprio?: string | null
  className?: string
}) {
  const endereco = enderecoPublico({ slug, dominioProprio })
  return (
    <div className={className}>
      <p className="text-sm text-muted">{endereco.primario}</p>
      {endereco.secundario ? (
        <p className="text-xs text-muted">{endereco.secundario}</p>
      ) : null}
    </div>
  )
}

export function AbaUnidades({
  account,
  plano,
  tenantUrl,
  acessoUnidadePermitido,
  mensagemBloqueioUnidade,
  onAdicionarPacote,
  onIrParaPlano,
}: AbaUnidadesProps) {
  const maxUnidades = plano?.maxUnidades ?? 1
  const acessoBloqueado = !acessoUnidadePermitido
  const textoBloqueio =
    mensagemBloqueioUnidade?.trim() || "Renove seu plano para acessar"
  const ctaBloqueio =
    textoBloqueio.toLowerCase().includes("checkout")
      ? "Refazer checkout"
      : textoBloqueio.toLowerCase().includes("reativ")
        ? "Reativar plano"
        : "Renove seu plano"

  const [unidades, setUnidades] = useState<Unidade[]>([])
  const [subdominios, setSubdominios] = useState<SubdominioResumo[]>([])
  const [carregando, setCarregando] = useState(true)
  const [criando, setCriando] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [excluindoId, setExcluindoId] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [confirmacaoNome, setConfirmacaoNome] = useState("")
  const [promovendoId, setPromovendoId] = useState<string | null>(null)

  const [nome, setNome] = useState("")
  const [nicho, setNicho] = useState<NichoValue | null>(null)
  const [subSegmento, setSubSegmento] = useState<
    SubSegmentoPetshopValue | SubSegmentoEsteticaValue | null
  >(null)
  const [slug, setSlug] = useState("")
  // null = ainda não escolheu; true = vincular; false = criar novo
  const [vincularExistente, setVincularExistente] = useState<boolean | null>(
    null,
  )

  const subdominiosMesmoNicho = useMemo(
    () => (nicho ? subdominios.filter((s) => s.nicho === nicho) : []),
    [subdominios, nicho],
  )

  const nichoPronto =
    nicho === "BARBEARIA" ||
    (nichoExigeSubSegmento(nicho) && Boolean(subSegmento))
  const precisaEscolherVinculo = nichoPronto && subdominiosMesmoNicho.length > 0
  const forcarNovoSubdominio = nichoPronto && subdominiosMesmoNicho.length === 0

  useEffect(() => {
    carregarUnidades()
  }, [])

  useEffect(() => {
    setVincularExistente(null)
    setSlug("")
  }, [nicho])

  async function carregarUnidades() {
    try {
      const res = await fetch("/api/unidades")
      const data = await res.json()
      setUnidades(data.unidades ?? [])
      setSubdominios(data.subdominios ?? [])
    } catch {
      toast.error("Erro ao carregar unidades.")
    } finally {
      setCarregando(false)
    }
  }

  async function criarUnidade() {
    if (!nicho) {
      toast.error("Selecione o segmento do negócio.")
      return
    }
    if (nicho === "PETSHOP" && !subSegmento) {
      toast.error("Selecione o tipo de negócio pet.")
      return
    }
    if (nicho === "ESTETICA" && !subSegmento) {
      toast.error("Selecione o tipo de negócio de estética.")
      return
    }
    if (!nome.trim()) {
      toast.error("Informe o nome da unidade.")
      return
    }

    const vincular =
      precisaEscolherVinculo && vincularExistente === true
        ? subdominiosMesmoNicho[0]
        : null

    if (precisaEscolherVinculo && vincularExistente === null) {
      toast.error(
        "Escolha se deseja vincular ao endereço existente ou criar um novo.",
      )
      return
    }

    if (!vincular && !slug.trim()) {
      toast.error("Informe o subdomínio da nova unidade.")
      return
    }

    setCriando(true)
    try {
      const res = await fetch("/api/unidades", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          nicho,
          subSegmento: nichoExigeSubSegmento(nicho) ? subSegmento : null,
          vincularSubdominioId: vincular?.id,
          criarNovoSubdominio: !vincular,
          slug: vincular ? undefined : slug.trim(),
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error ?? "Erro ao criar unidade.")
        return
      }

      toast.success("Unidade criada com sucesso!")
      setShowForm(false)
      setNome("")
      setNicho(null)
      setSubSegmento(null)
      setSlug("")
      setVincularExistente(null)
      carregarUnidades()
    } catch {
      toast.error("Erro ao criar unidade.")
    } finally {
      setCriando(false)
    }
  }

  async function excluirUnidade(unidade: Unidade) {
    if (confirmacaoNome.trim() !== unidade.nome) {
      toast.error("Digite o nome da unidade exatamente para confirmar.")
      return
    }

    setExcluindo(true)
    try {
      const res = await fetch(`/api/unidades/${unidade.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacaoNome: confirmacaoNome.trim() }),
      })
      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error ?? "Erro ao excluir unidade.")
        return
      }

      toast.success("Unidade excluída.")
      setExcluindoId(null)
      setConfirmacaoNome("")
      carregarUnidades()
    } catch {
      toast.error("Erro ao excluir unidade.")
    } finally {
      setExcluindo(false)
    }
  }

  async function tornarPrincipal(id: string) {
    setPromovendoId(id)
    try {
      const res = await fetch(`/api/unidades/${id}/tornar-principal`, {
        method: "POST",
      })
      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error ?? "Erro ao tornar principal.")
        return
      }

      toast.success("Unidade definida como principal.")
      carregarUnidades()
    } catch {
      toast.error("Erro ao tornar principal.")
    } finally {
      setPromovendoId(null)
    }
  }

  const porNicho = unidades.reduce<Record<string, Unidade[]>>((acc, u) => {
    if (!acc[u.nicho]) acc[u.nicho] = []
    acc[u.nicho].push(u)
    return acc
  }, {})

  const nichosEntries = Object.entries(porNicho)
  const slotsVazios = Math.max(0, maxUnidades - unidades.length)

  function hrefUnidade(
    unidade: Unidade,
    grupoSize = 1,
    dominioGrupo?: string | null,
  ) {
    return urlPublicaUnidade({
      slug: unidade.subdominio?.slug,
      dominioProprio: unidade.dominioProprio ?? dominioGrupo,
      slugPrincipal: account.slugPrincipal,
      tenantUrl,
      unidadeId: grupoSize > 1 ? unidade.id : undefined,
      boasVindas: !unidade.dicaSitePublicoVistaEm,
    })
  }

  const unidadeExcluindo = unidades.find((u) => u.id === excluindoId)

  return (
    <PremiumPageCard context="servicos" aria-label="Unidades">
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">Suas unidades</h3>
          <p className="mt-0.5 text-sm text-muted">
            {unidades.length} de {maxUnidades} unidades utilizadas
          </p>
        </div>
        {unidades.length < maxUnidades ? (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-[#1F5C3F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2558d4]"
          >
            + Nova unidade
          </button>
        ) : onAdicionarPacote ? (
          <button
            type="button"
            onClick={onAdicionarPacote}
            className="rounded-lg border border-[#1F5C3F]/30 px-4 py-2 text-sm font-semibold text-[#1F5C3F] hover:bg-[#1F5C3F]/5"
          >
            Desbloquear / Adicionar pacote
          </button>
        ) : null}
      </div>

      {unidades.length >= maxUnidades ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
            Limite de unidades atingido ({maxUnidades}).
          </p>
          <p className="mt-1 text-sm text-muted">
            Adicione um pacote de unidades extras para ampliar sua capacidade.
          </p>
          {onAdicionarPacote ? (
            <button
              type="button"
              onClick={onAdicionarPacote}
              className="mt-3 text-sm font-semibold text-[#1F5C3F] hover:underline"
            >
              Desbloquear / Adicionar pacote →
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">Unidades utilizadas</span>
          <span className="font-semibold text-foreground">
            {unidades.length}/{maxUnidades}
          </span>
        </div>
        <div className="mt-2 h-2 w-full rounded-full bg-border">
          <div
            className="h-2 rounded-full bg-[#1F5C3F] transition-all"
            style={{
              width: `${Math.min(100, (unidades.length / maxUnidades) * 100)}%`,
            }}
          />
        </div>
      </div>

      {showForm && (
        <div className="rounded-2xl border border-[#1F5C3F]/30 bg-[#1F5C3F]/5 p-6">
          <h4 className="mb-4 font-semibold text-foreground">Nova unidade</h4>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium text-foreground">
                Qual o segmento desta unidade?
              </p>
              <NichoCadastroCards
                value={nicho}
                onSelect={(value) => {
                  setNicho(value)
                  setSubSegmento(null)
                }}
                variant="light"
              />
            </div>

            {nicho === "PETSHOP" ? (
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">
                  Que tipo de negócio pet?
                </p>
                <SubSegmentoPetshopCards
                  value={isSubSegmentoPetshop(subSegmento) ? subSegmento : null}
                  onSelect={setSubSegmento}
                  variant="light"
                />
              </div>
            ) : null}

            {nicho === "ESTETICA" ? (
              <div>
                <p className="mb-2 text-sm font-medium text-foreground">
                  Que tipo de negócio de estética?
                </p>
                <SubSegmentoEsteticaCards
                  value={isSubSegmentoEstetica(subSegmento) ? subSegmento : null}
                  onSelect={setSubSegmento}
                  variant="light"
                />
              </div>
            ) : null}

            {nichoPronto ? (
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">
                Nome da unidade
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder={`Ex.: ${nomeUnidadeExemplo(nicho, subSegmento)}`}
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#1F5C3F]"
              />
            </div>
            ) : null}

            {precisaEscolherVinculo && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                  Deseja vincular à sua outra unidade e usar o mesmo endereço?
                </p>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-200/80">
                  Endereço atual: {subdominiosMesmoNicho[0].slug}.poeira.tech
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setVincularExistente(true)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm font-medium transition",
                      vincularExistente === true
                        ? "border-[#1F5C3F] bg-[#1F5C3F] text-white"
                        : "border-amber-300 bg-white text-amber-900 hover:border-[#1F5C3F] dark:border-amber-500/40 dark:bg-transparent dark:text-amber-100",
                    )}
                  >
                    Sim, mesmo endereço
                  </button>
                  <button
                    type="button"
                    onClick={() => setVincularExistente(false)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm font-medium transition",
                      vincularExistente === false
                        ? "border-[#1F5C3F] bg-[#1F5C3F] text-white"
                        : "border-amber-300 bg-white text-amber-900 hover:border-[#1F5C3F] dark:border-amber-500/40 dark:bg-transparent dark:text-amber-100",
                    )}
                  >
                    Não, criar novo
                  </button>
                </div>
              </div>
            )}

            {(forcarNovoSubdominio || vincularExistente === false) && (
              <div>
                <label className="mb-1 block text-sm font-medium text-foreground">
                  Subdomínio
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) =>
                    setSlug(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    )
                  }
                  placeholder={slugUnidadeExemplo(nicho, subSegmento)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#1F5C3F]"
                />
                <p className="mt-1 text-xs text-muted">
                  Endereço: {slug || slugUnidadeExemplo(nicho, subSegmento)}.poeira.tech
                </p>
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={criarUnidade}
                disabled={criando}
                className="rounded-lg bg-[#1F5C3F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2558d4] disabled:opacity-60"
              >
                {criando ? "Criando..." : "Criar unidade"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false)
                  setVincularExistente(null)
                  setNicho(null)
                  setSubSegmento(null)
                  setNome("")
                  setSlug("")
                }}
                className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-muted hover:text-foreground"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {excluindoId && unidadeExcluindo && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-6 dark:border-red-500/40 dark:bg-red-500/10">
          <h4 className="font-semibold text-red-900 dark:text-red-200">
            Tem certeza?
          </h4>
          <p className="mt-2 text-sm text-red-800 dark:text-red-200/90">
            Isso vai remover todos os serviços, agendamentos e dados da unidade{" "}
            <strong>{unidadeExcluindo.nome}</strong> — profissionais, clientes,
            produtos, planos e financeiro. As outras unidades não são afetadas.{" "}
            <strong>Esta ação não pode ser desfeita.</strong>
          </p>
          <p className="mt-3 text-sm font-medium text-red-900 dark:text-red-200">
            Digite <strong>{unidadeExcluindo.nome}</strong> para confirmar.
          </p>
          <input
            type="text"
            value={confirmacaoNome}
            onChange={(e) => setConfirmacaoNome(e.target.value)}
            placeholder={unidadeExcluindo.nome}
            aria-label={`Digite ${unidadeExcluindo.nome} para confirmar a exclusão`}
            className="mt-2 w-full rounded-lg border border-red-300 bg-white px-3 py-2.5 text-sm text-foreground outline-none focus:border-red-500 dark:border-red-500/40 dark:bg-transparent"
          />
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              disabled={
                excluindo || confirmacaoNome.trim() !== unidadeExcluindo.nome
              }
              onClick={() => excluirUnidade(unidadeExcluindo)}
              className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {excluindo ? "Excluindo..." : "Excluir definitivamente"}
            </button>
            <button
              type="button"
              onClick={() => {
                setExcluindoId(null)
                setConfirmacaoNome("")
              }}
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-muted hover:text-foreground"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {carregando ? (
        <p className="text-sm text-muted">Carregando...</p>
      ) : nichosEntries.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: Math.max(1, slotsVazios) }).map((_, i) => (
            <div
              key={`vazio-${i}`}
              className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/50 p-6 text-center"
            >
              <p className="text-3xl text-muted/30">+</p>
              <p className="mt-2 text-sm text-muted">Slot disponível</p>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="mt-3 text-xs font-medium text-[#1F5C3F] hover:underline"
              >
                Criar unidade
              </button>
            </div>
          ))}
        </div>
      ) : (
        nichosEntries.map(([nichoKey, items], groupIndex) => (
          <div key={nichoKey}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">
              {NICHO_LABELS[nichoKey] ?? nichoKey} ({items.length})
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {agruparUnidadesPorSubdominio(items).map((grupo) => {
                const enderecoGrupo = enderecoPublico({
                  slug: grupo.slug,
                  dominioProprio: grupo.dominioProprio,
                })
                const grupoSize = grupo.unidades.length

                if (grupoSize > 1) {
                  return (
                    <div
                      key={grupo.chave}
                      className="relative rounded-2xl border border-[#1F5C3F]/40 bg-surface p-5 sm:col-span-2"
                    >
                      <div className="rounded-2xl border-2 border-[#1F5C3F]/35 bg-[#1F5C3F]/10 px-4 py-4">
                        <div className="flex items-start gap-4">
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1F5C3F] text-white">
                            <Globe className="h-6 w-6" aria-hidden />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold uppercase tracking-wide text-[#1F5C3F]">
                              Mesmo endereço · {grupoSize} unidades
                            </p>
                            <p className="mt-1 break-all font-mono text-lg font-bold text-foreground">
                              {enderecoGrupo.primario}
                            </p>
                            {enderecoGrupo.secundario ? (
                              <p className="mt-0.5 text-sm text-muted">
                                {enderecoGrupo.secundario}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <ul className="mt-4 space-y-3">
                        {grupo.unidades.map((unidade) => (
                          <li
                            key={unidade.id}
                            className="rounded-2xl border border-border bg-background p-4"
                          >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                              <div className="flex min-w-0 flex-1 items-center gap-3">
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1F5C3F]/10 text-[#1F5C3F]">
                                  <NichoIcon
                                    nicho={unidade.nicho}
                                    className="h-7 w-7"
                                  />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="font-display text-lg font-bold text-foreground">
                                      {unidade.nome}
                                    </h4>
                                    {unidade.principal ? (
                                      <span className="rounded-full bg-[#1F5C3F]/10 px-2 py-0.5 text-xs font-medium text-[#1F5C3F]">
                                        Principal
                                      </span>
                                    ) : null}
                                    <BadgeSubSegmento
                                      nicho={unidade.nicho}
                                      subSegmento={unidade.subSegmento}
                                      className="bg-[#1F5C3F]/10 text-[#1F5C3F]"
                                    />
                                  </div>
                                  <p className="mt-1 text-xs text-muted">
                                    {unidade.congeladaPorPagamento
                                      ? "Congelada"
                                      : acessoBloqueado
                                        ? "Bloqueada"
                                        : unidade.ativa
                                          ? "Ativa"
                                          : "Inativa"}
                                  </p>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2 sm:min-w-[14rem]">
                                {acessoBloqueado ? (
                                  onIrParaPlano ? (
                                    <button
                                      type="button"
                                      onClick={onIrParaPlano}
                                      className="flex-1 rounded-lg border border-[#1F5C3F]/30 bg-[#1F5C3F]/5 px-3 py-2 text-center text-sm font-medium text-[#1F5C3F]"
                                    >
                                      {ctaBloqueio}
                                    </button>
                                  ) : null
                                ) : (
                                  <a
                                    href={hrefUnidade(
                                      unidade,
                                      grupoSize,
                                      grupo.dominioProprio,
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-1 rounded-lg border border-border px-3 py-2 text-center text-sm font-medium text-foreground transition hover:border-[#1F5C3F] hover:text-[#1F5C3F]"
                                  >
                                    Acessar →
                                  </a>
                                )}
                                {!unidade.principal ? (
                                  <button
                                    type="button"
                                    onClick={() => tornarPrincipal(unidade.id)}
                                    disabled={
                                      promovendoId === unidade.id ||
                                      acessoBloqueado
                                    }
                                    className="rounded-lg border border-[#1F5C3F]/30 px-3 py-2 text-sm font-medium text-[#1F5C3F] disabled:opacity-60"
                                  >
                                    {promovendoId === unidade.id
                                      ? "..."
                                      : "Tornar principal"}
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setExcluindoId(unidade.id)
                                    setConfirmacaoNome("")
                                  }}
                                  className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600"
                                >
                                  Excluir
                                </button>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                }

                const unidade = grupo.unidades[0]
                if (!unidade) return null
                const unidadesNoMesmoSub = grupoSize

                return (
                  <div
                    key={unidade.id}
                    className={cn(
                      "relative rounded-2xl border bg-surface p-6",
                      unidade.congeladaPorPagamento
                        ? "border-amber-300/60 opacity-90"
                        : unidade.principal
                          ? "border-[#1F5C3F]/40"
                          : "border-border",
                    )}
                  >
                    {unidade.congeladaPorPagamento ? (
                      <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                        <Lock className="h-3 w-3" aria-hidden />
                        Congelada
                      </span>
                    ) : unidade.principal ? (
                      <span className="absolute right-4 top-4 rounded-full bg-[#1F5C3F]/10 px-2 py-0.5 text-xs font-medium text-[#1F5C3F]">
                        Principal
                      </span>
                    ) : null}
                    <p className="text-xs font-medium uppercase tracking-widest text-muted">
                      {NICHO_LABELS[unidade.nicho] ?? unidade.nicho}
                    </p>
                    <BadgeSubSegmento
                      nicho={unidade.nicho}
                      subSegmento={unidade.subSegmento}
                      className="mt-1 bg-[#1F5C3F]/10 text-[#1F5C3F]"
                    />
                    <h4 className="mt-2 font-display text-lg font-bold text-foreground">
                      {unidade.nome}
                    </h4>
                    <EnderecoLinha
                      className="mt-1"
                      slug={unidade.subdominio?.slug}
                      dominioProprio={
                        unidade.dominioProprio ?? grupo.dominioProprio
                      }
                    />
                    <div className="mt-4 flex items-center gap-2">
                      {unidade.congeladaPorPagamento || acessoBloqueado ? (
                        <Lock
                          className="h-3.5 w-3.5 text-muted"
                          aria-hidden
                        />
                      ) : (
                        <span
                          className={cn(
                            "inline-flex h-2 w-2 rounded-full",
                            unidade.ativa ? "bg-emerald-500" : "bg-red-500",
                          )}
                        />
                      )}
                      <span className="text-xs text-muted">
                        {unidade.congeladaPorPagamento
                          ? "Congelada"
                          : acessoBloqueado
                            ? "Bloqueada"
                            : unidade.ativa
                              ? "Ativa"
                              : "Inativa"}
                      </span>
                    </div>
                    {unidade.congeladaPorPagamento ? (
                      <p className="mt-3 text-xs leading-relaxed text-muted">
                        Confirme seu pagamento para reativar.
                      </p>
                    ) : acessoBloqueado ? (
                      <p className="mt-3 text-xs leading-relaxed text-muted">
                        {textoBloqueio}
                      </p>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {unidade.congeladaPorPagamento ? (
                        onIrParaPlano ? (
                          <button
                            type="button"
                            onClick={onIrParaPlano}
                            className="rounded-lg bg-[#1F5C3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2558d4]"
                          >
                            Confirmar pagamento
                          </button>
                        ) : null
                      ) : acessoBloqueado ? (
                        onIrParaPlano ? (
                          <button
                            type="button"
                            onClick={onIrParaPlano}
                            className="flex-1 rounded-lg border border-[#1F5C3F]/30 bg-[#1F5C3F]/5 px-3 py-2 text-center text-sm font-medium text-[#1F5C3F] transition hover:bg-[#1F5C3F]/10"
                          >
                            {ctaBloqueio}
                          </button>
                        ) : (
                          <Link
                            href="/precos"
                            className="flex-1 rounded-lg border border-[#1F5C3F]/30 bg-[#1F5C3F]/5 px-3 py-2 text-center text-sm font-medium text-[#1F5C3F] transition hover:bg-[#1F5C3F]/10"
                          >
                            {ctaBloqueio}
                          </Link>
                        )
                      ) : (
                        <a
                          href={hrefUnidade(
                            unidade,
                            grupoSize,
                            grupo.dominioProprio,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 rounded-lg border border-border px-3 py-2 text-center text-sm font-medium text-foreground transition hover:border-[#1F5C3F] hover:text-[#1F5C3F]"
                        >
                          Acessar →
                        </a>
                      )}
                      {!unidade.principal && unidadesNoMesmoSub > 1 && (
                        <button
                          type="button"
                          onClick={() => tornarPrincipal(unidade.id)}
                          disabled={promovendoId === unidade.id || acessoBloqueado}
                          className="rounded-lg border border-[#1F5C3F]/30 px-3 py-2 text-sm font-medium text-[#1F5C3F] transition hover:bg-[#1F5C3F]/5 disabled:opacity-60"
                        >
                          {promovendoId === unidade.id
                            ? "..."
                            : "Tornar principal"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setExcluindoId(unidade.id)
                          setConfirmacaoNome("")
                        }}
                        className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                )
              })}

              {groupIndex === 0 &&
                Array.from({ length: slotsVazios }).map((_, i) => (
                  <div
                    key={`vazio-${i}`}
                    className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/50 p-6 text-center"
                  >
                    <p className="text-3xl text-muted/30">+</p>
                    <p className="mt-2 text-sm text-muted">Slot disponível</p>
                    <button
                      type="button"
                      onClick={() => setShowForm(true)}
                      className="mt-3 text-xs font-medium text-[#1F5C3F] hover:underline"
                    >
                      Criar unidade
                    </button>
                  </div>
                ))}
            </div>
          </div>
        ))
      )}
    </div>
    </PremiumPageCard>
  )
}
