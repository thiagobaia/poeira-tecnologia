import { chave } from "@/lib/chaves";
import { CheckoutDowngradeShell, type CheckoutDowngradeInfo } from "@/components/checkout/checkout-downgrade-shell"
import { AFILIADO_REF_COOKIE, codigoDoRefCookie } from "@/lib/afiliado-ref"
import { CheckoutHeader } from "@/components/checkout/checkout-header"
import { CheckoutShell } from "@/components/checkout/checkout-shell"
import {
  CheckoutUpgradeShell,
  type CheckoutUpgradeInfo,
} from "@/components/checkout/checkout-upgrade-shell"
import { MetodoPagamento, SubscriptionStatus } from "@/generated/prisma/client"
import { auth } from "@/lib/auth"
import {
  avisoCheckoutQueryDeEstado,
  podeAcessarCheckout,
} from "@/lib/checkout-guard"
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server"
import { listarRecursosCongeladosNoDowngrade } from "@/lib/impacto-downgrade"
import {
  calcularDiferencaUpgradeProporcional,
  classificarMudancaPlano,
  formatarDataCurtaBr,
  podeMudarPlano,
} from "@/lib/mudanca-plano"
import { parsePlanoFeatures } from "@/lib/plan-features"
import { resolverPrecoVigente } from "@/lib/resolver-preco-vigente"
import {
  buscarPlanoCheckout,
  planoFundadorAtivavel,
} from "@/lib/plano-fundador"
import { prisma } from "@/lib/prisma"
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config"
import { getRootDomain } from "@/lib/tenant"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string }>
  searchParams: Promise<{
    modo?: string
    planoAtualId?: string
    campanha?: string
    voltar?: string
  }>
}) {
  const { planId } = await params
  const { modo, planoAtualId, campanha: campanhaRef, voltar: voltarRaw } = await searchParams
  // Veio do painel do negócio (subdomínio): "voltar" leva de volta pra ele.
  const voltarPainel = urlDaPlataforma(voltarRaw)
  const voltarQs = voltarPainel ? `voltar=${encodeURIComponent(voltarPainel)}` : ""
  const cabecalho = voltarPainel
    ? { voltarHref: voltarPainel, voltarTexto: "Voltar pro painel" }
    : {}
  const modoUpgrade = modo === "upgrade"
  const modoDowngrade = modo === "downgrade"
  const session = await auth()

  if (!session?.user) {
    const partes = [
      modoUpgrade || modoDowngrade ? `modo=${modo}` : "",
      (modoUpgrade || modoDowngrade) && planoAtualId
        ? `planoAtualId=${encodeURIComponent(planoAtualId)}`
        : "",
      voltarQs,
    ].filter(Boolean)
    const destino = `/checkout/${planId}${partes.length ? `?${partes.join("&")}` : ""}`
    redirect(`/login?redirect=${encodeURIComponent(destino)}`)
  }

  if (!session.user.accountId) {
    redirect(`/cadastro/negocio?plano=${planId}`)
  }

  const [plano, account, cookieStore, resolvido] = await Promise.all([
    buscarPlanoCheckout(planId, session.user.accountId),
    prisma.account.findUnique({
      where: { id: session.user.accountId },
      select: {
        id: true,
        email: true,
        nome: true,
        cpf: true,
        mpCustomerId: true,
        mpCardId: true,
      },
    }),
    cookies(),
    resolverEstadoContaCanonico(session.user.accountId),
  ])

  if (!plano) redirect("/precos")
  if (!account || !resolvido) redirect("/login")

  // Oferta Fundador válida: a primeira assinatura sai pelo plano Fundador.
  if (!modoUpgrade && !modoDowngrade && plano.tipo !== "FUNDADOR") {
    const fundador = await planoFundadorAtivavel(account.id)
    if (fundador && Number(fundador.preco) < Number(plano.preco)) {
      redirect(`/checkout/${fundador.id}${voltarQs ? `?${voltarQs}` : ""}`)
    }
  }

  const logos = resolveSiteBrandLogos(await getSiteConfig())

  // ── Upgrade: ATIVO pode acessar /checkout?modo=upgrade ──
  if (modoUpgrade) {
    if (!podeMudarPlano(resolvido.estado.estado)) {
      redirect("/precos")
    }

    const sub = await prisma.subscription.findFirst({
      where: {
        accountId: account.id,
        status: SubscriptionStatus.ATIVA,
      },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        planId: true,
        renovaEm: true,
        proximaCobranca: true,
        metodoPagamento: true,
        mpCardBrand: true,
        mpCardLastFour: true,
        plan: {
          select: {
            id: true,
            nome: true,
            preco: true,
            precoPromocional: true,
            precoPromocionalInicio: true,
            precoPromocionalFim: true,
          },
        },
      },
    })

    if (!sub) redirect("/precos")

    const [vigenteAtual, vigenteNovo] = await Promise.all([
      resolverPrecoVigente("PLANO", sub.plan),
      resolverPrecoVigente("PLANO", plano),
    ])

    // planoAtualId opcional — valida coerência se vier na URL.
    if (planoAtualId && planoAtualId !== sub.planId) {
      redirect(`/checkout/${planId}?modo=upgrade&planoAtualId=${sub.planId}`)
    }

    if (
      classificarMudancaPlano(vigenteAtual.precoFinal, vigenteNovo.precoFinal) !==
      "upgrade"
    ) {
      redirect("/precos")
    }

    const vigenciaEm = sub.renovaEm ?? sub.proximaCobranca
    const diff = calcularDiferencaUpgradeProporcional({
      precoAtual: vigenteAtual.precoFinal,
      precoNovo: vigenteNovo.precoFinal,
      renovaEm: vigenciaEm,
    })

    const temCartaoSalvo = Boolean(
      account.mpCustomerId?.trim() && account.mpCardId?.trim(),
    )
    const metodo =
      sub.metodoPagamento === MetodoPagamento.PIX ||
      sub.metodoPagamento === MetodoPagamento.BOLETO
        ? sub.metodoPagamento
        : sub.metodoPagamento === MetodoPagamento.CARTAO
          ? MetodoPagamento.CARTAO
          : null

    // CENÁRIO 1: cartão recorrente + card_id → 1 clique
    // CENÁRIO 2: método ≠ CARTAO → Brick para cadastrar cartão
    const cenarioCartao: CheckoutUpgradeInfo["cenarioCartao"] =
      metodo === MetodoPagamento.CARTAO && temCartaoSalvo ? "salvo" : "novo"

    const upgrade: CheckoutUpgradeInfo = {
      subscriptionId: sub.id,
      planoAtual: {
        id: sub.plan.id,
        nome: sub.plan.nome,
        preco: vigenteAtual.precoFinal,
      },
      planoNovo: {
        id: plano.id,
        nome: plano.nome,
        preco: vigenteNovo.precoFinal,
        descricao: plano.descricao,
        features: parsePlanoFeatures(plano.features),
      },
      diferencaProporcional: diff.diferencaProporcional,
      gratuito: diff.gratuito,
      metodoPagamento: metodo,
      proximaCobranca: vigenciaEm?.toISOString() ?? null,
      cenarioCartao,
      cartao:
        temCartaoSalvo || sub.mpCardLastFour
          ? {
              brand: sub.mpCardBrand,
              lastFour: sub.mpCardLastFour,
              temCartaoSalvo,
            }
          : null,
    }

    return (
      <div className="checkout-page">
        <CheckoutHeader logos={logos} {...cabecalho} />
        <main className="checkout-page__container">
          <CheckoutUpgradeShell
            upgrade={upgrade}
            accountEmail={account.email}
            accountCpf={account.cpf}
            mpPublicKey={chave("NEXT_PUBLIC_MP_PUBLIC_KEY")}
          />
        </main>
      </div>
    )
  }

  // ── Downgrade: ATIVO, sem cobrança agora — só confirmação ──
  if (modoDowngrade) {
    if (!podeMudarPlano(resolvido.estado.estado)) {
      redirect("/precos")
    }

    const sub = await prisma.subscription.findFirst({
      where: {
        accountId: account.id,
        status: SubscriptionStatus.ATIVA,
      },
      orderBy: { criadaEm: "desc" },
      select: {
        id: true,
        planId: true,
        renovaEm: true,
        proximaCobranca: true,
        plan: {
          select: {
            id: true,
            nome: true,
            preco: true,
            precoPromocional: true,
            precoPromocionalInicio: true,
            precoPromocionalFim: true,
            features: true,
            maxUnidades: true,
            temDominioCustom: true,
            temCrmWhatsapp: true,
            temasLiberados: true,
            paletasLiberadas: true,
          },
        },
      },
    })

    if (!sub) redirect("/precos")

    const [vigenteAtualDown, vigenteNovoDown] = await Promise.all([
      resolverPrecoVigente("PLANO", sub.plan),
      resolverPrecoVigente("PLANO", plano),
    ])

    if (planoAtualId && planoAtualId !== sub.planId) {
      redirect(
        `/checkout/${planId}?modo=downgrade&planoAtualId=${sub.planId}`,
      )
    }

    if (
      classificarMudancaPlano(
        vigenteAtualDown.precoFinal,
        vigenteNovoDown.precoFinal,
      ) !== "downgrade"
    ) {
      redirect("/precos")
    }

    const vigenciaEm = sub.renovaEm ?? sub.proximaCobranca
    const economiaMensal = Math.max(
      0,
      vigenteAtualDown.precoFinal - vigenteNovoDown.precoFinal,
    )
    const recursosCongelados = listarRecursosCongeladosNoDowngrade(
      {
        features: sub.plan.features,
        maxUnidades: sub.plan.maxUnidades,
        temDominioCustom: sub.plan.temDominioCustom,
        temCrmWhatsapp: sub.plan.temCrmWhatsapp,
        temasLiberados: sub.plan.temasLiberados,
        paletasLiberadas: sub.plan.paletasLiberadas,
      },
      {
        features: plano.features,
        maxUnidades: plano.maxUnidades,
        temDominioCustom: plano.temDominioCustom,
        temCrmWhatsapp: plano.temCrmWhatsapp,
        temasLiberados: plano.temasLiberados,
        paletasLiberadas: plano.paletasLiberadas,
      },
    )

    const downgrade: CheckoutDowngradeInfo = {
      planoAtual: {
        id: sub.plan.id,
        nome: sub.plan.nome,
        preco: vigenteAtualDown.precoFinal,
      },
      planoNovo: {
        id: plano.id,
        nome: plano.nome,
        preco: vigenteNovoDown.precoFinal,
      },
      vigenciaEm: vigenciaEm?.toISOString() ?? null,
      vigenciaEmFmt: formatarDataCurtaBr(vigenciaEm),
      economiaMensal,
      recursosCongelados,
    }

    return (
      <div className="checkout-page checkout-page--ds">
        <CheckoutHeader logos={logos} variant="ds" {...cabecalho} />
        <main className="checkout-page__container">
          <CheckoutDowngradeShell downgrade={downgrade} />
        </main>
      </div>
    )
  }

  // ── Checkout normal (trial / reativação) ──
  if (!podeAcessarCheckout(resolvido.estado.estado)) {
    const aviso = avisoCheckoutQueryDeEstado(resolvido.estado.estado)
    const qs = aviso ? `?avisoCheckout=${aviso}` : ""
    redirect(`/dashboard${qs}`)
  }

  // Cookie no formato novo (JSON com sub/UTMs): aqui só interessa o código.
  const codigoAfiliado = codigoDoRefCookie(cookieStore.get(AFILIADO_REF_COOKIE)?.value)

  let descontoAfiliado = 0
  let cupomAfiliado: string | null = null
  if (codigoAfiliado) {
    const afiliado = await prisma.afiliado.findUnique({
      where: { codigoIndicacao: codigoAfiliado },
      include: {
        cupons: {
          where: { ativo: true },
          orderBy: { desconto: "desc" },
          take: 1,
        },
      },
    })
    if (afiliado?.cupons[0]) {
      descontoAfiliado = Number(afiliado.cupons[0].desconto)
      cupomAfiliado = afiliado.cupons[0].codigo
    }
  }

  const vigente = await resolverPrecoVigente("PLANO", plano)
  let avisoCampanhaExpirada: string | null = null
  if (
    campanhaRef &&
    (vigente.origem !== "campanha" || vigente.campanhaId !== campanhaRef)
  ) {
    const antiga = await prisma.campanha.findUnique({
      where: { id: campanhaRef },
      select: { nome: true },
    })
    avisoCampanhaExpirada = `A campanha ${antiga?.nome ?? "promocional"} expirou. O preço voltou ao normal.`
  }

  return (
    <div className="checkout-page">
      <CheckoutHeader logos={logos} {...cabecalho} />
      <main className="checkout-page__container">
        {avisoCampanhaExpirada ? (
          <div
            className="mb-4 rounded-xl border border-[var(--status-aguardando)]/40 bg-[var(--status-aguardando)]/10 px-4 py-3 text-[15px] text-foreground"
            role="status"
          >
            {avisoCampanhaExpirada}
          </div>
        ) : null}
        <CheckoutShell
          plano={{
            id: plano.id,
            nome: plano.nome,
            preco: vigente.precoFinal,
            precoOriginal:
              vigente.origem !== "normal" ? vigente.precoOriginal : undefined,
            seloPromocao:
              vigente.origem === "campanha"
                ? vigente.nomeCampanha
                  ? `Campanha ${vigente.nomeCampanha}`
                  : "Campanha"
                : vigente.origem === "promocional_avulso"
                  ? "Promoção"
                  : null,
            descricao: plano.descricao,
            features: parsePlanoFeatures(plano.features),
          }}
          accountId={account.id}
          accountEmail={account.email}
          accountNome={account.nome}
          accountCpf={account.cpf}
          cupomInicial={cupomAfiliado}
          descontoInicial={descontoAfiliado}
          codigoAfiliado={codigoAfiliado}
          mpPublicKey={chave("NEXT_PUBLIC_MP_PUBLIC_KEY")}
        />
      </main>
    </div>
  )
}

/** Só aceita voltar pra poeira.tech, um subdomínio dela ou o localhost. */
function urlDaPlataforma(valor: string | undefined): string | null {
  if (!valor) return null
  try {
    const url = new URL(valor)
    const raiz = getRootDomain()
    const host = url.hostname.toLowerCase()
    const ok =
      (url.protocol === "https:" || url.protocol === "http:") &&
      (host === raiz ||
        host.endsWith(`.${raiz}`) ||
        host === "localhost" ||
        host.endsWith(".localhost"))
    return ok ? url.toString() : null
  } catch {
    return null
  }
}
