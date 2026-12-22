import { temaInicialDoNicho } from "@/lib/tenant-site-themes"
import { auth } from "@/lib/auth"
import { getLimiteEAcessoUnidades, getLimiteUnidades } from "@/lib/pacotes-acesso"
import { prisma } from "@/lib/prisma"
import { revalidateUnidadePublicViews } from "@/lib/revalidate-unidade"
import { NextResponse } from "next/server"
import { DominioStatus, type Nicho } from "@/generated/prisma/client"
import {
  isSubSegmentoEstetica,
  isSubSegmentoPetshop,
  parseNichoCadastroAberto,
  subSegmentoParaUnidade,
} from "@/lib/nicho"
import { dadosServicosPadraoEstetica } from "@/lib/estetica"
import { seedBarbeariaBase, seedOperacaoBase } from "@/lib/cadastro-rapido"
import { dadosServicosPadraoPetshop } from "@/lib/servicos-padrao"
import { seedDocumentosEstetica } from "@/lib/estetica-documentos"

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const MSG_UNIDADE_PLANO_VENCIDO =
  "Seu plano venceu. Assine para adicionar unidades."

export async function GET() {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId

  const [unidades, subdominios, maxUnidades] = await Promise.all([
    prisma.unidade.findMany({
      where: { accountId },
      include: {
        subdominio: { select: { id: true, slug: true, nicho: true } },
        dominiosVinculados: {
          where: { dominioCustom: { dominioStatus: DominioStatus.ATIVO } },
          select: {
            dominioCustom: { select: { dominio: true, dominioStatus: true } },
          },
        },
      },
      orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
    }),
    prisma.subdominio.findMany({
      where: { accountId },
      select: { id: true, slug: true, nicho: true },
      orderBy: { createdAt: "asc" },
    }),
    getLimiteUnidades(accountId),
  ])

  return NextResponse.json({
    unidades: unidades.map(({ dominiosVinculados, ...unidade }) => ({
      ...unidade,
      dominioProprio:
        dominiosVinculados.find(
          (v) => v.dominioCustom.dominioStatus === DominioStatus.ATIVO,
        )?.dominioCustom.dominio ?? null,
    })),
    subdominios,
    maxUnidades,
  })
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const accountId = session.user.accountId

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    include: {
      unidades: true,
      subdominios: true,
    },
  })

  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 })
  }

  // Fonte única: temAcessoGeral (não bloqueia por CANCELADA/RECUSADO com acesso restante).
  const { temAcessoGeral, limite: maxUnidades } =
    await getLimiteEAcessoUnidades(accountId)
  if (!temAcessoGeral) {
    return NextResponse.json(
      { error: MSG_UNIDADE_PLANO_VENCIDO },
      { status: 403 },
    )
  }

  const totalUnidades = account.unidades.length

  if (totalUnidades >= maxUnidades) {
    return NextResponse.json({
      error: `Seu plano permite no máximo ${maxUnidades} unidade(s). Faça upgrade para adicionar mais.`,
    }, { status: 403 })
  }

  const body = await request.json()
  const nome = typeof body.nome === "string" ? body.nome.trim() : ""
  const nichoParsed = parseNichoCadastroAberto(body.nicho)
  const subSegmentoRaw =
    typeof body.subSegmento === "string" ? body.subSegmento : null
  const vincularSubdominioId =
    typeof body.vincularSubdominioId === "string"
      ? body.vincularSubdominioId
      : null
  const criarNovoSubdominio = body.criarNovoSubdominio === true
  const slugRaw = typeof body.slug === "string" ? body.slug.trim().toLowerCase() : ""

  if (!nome) {
    return NextResponse.json({ error: "Informe o nome da unidade." }, { status: 400 })
  }

  if (!body.nicho) {
    return NextResponse.json({ error: "Informe o nicho da unidade." }, { status: 400 })
  }

  if (!nichoParsed) {
    return NextResponse.json(
      { error: "Este nicho ainda não está disponível." },
      { status: 400 },
    )
  }

  const nicho = nichoParsed as Nicho

  if (nicho === "PETSHOP" && !isSubSegmentoPetshop(subSegmentoRaw)) {
    return NextResponse.json(
      { error: "Selecione o tipo de negócio pet." },
      { status: 400 },
    )
  }

  if (nicho === "ESTETICA" && !isSubSegmentoEstetica(subSegmentoRaw)) {
    return NextResponse.json(
      { error: "Selecione o tipo de negócio de estética." },
      { status: 400 },
    )
  }

  const subSegmento = subSegmentoParaUnidade(nichoParsed, subSegmentoRaw)

  const subdominiosMesmoNicho = account.subdominios.filter((s) => s.nicho === nicho)

  let subdominioId: string
  let tornarPrincipal = false

  if (vincularSubdominioId) {
    const alvo = account.subdominios.find((s) => s.id === vincularSubdominioId)
    if (!alvo) {
      return NextResponse.json(
        { error: "Subdomínio informado não pertence à sua conta." },
        { status: 400 },
      )
    }
    if (alvo.nicho !== nicho) {
      return NextResponse.json(
        { error: "Só é possível vincular a um subdomínio do mesmo nicho." },
        { status: 400 },
      )
    }
    subdominioId = alvo.id
  } else if (subdominiosMesmoNicho.length > 0 && !criarNovoSubdominio) {
    return NextResponse.json(
      {
        error:
          "Já existe um subdomínio deste nicho. Informe se deseja vincular ou criar um novo endereço.",
        subdominiosMesmoNicho,
      },
      { status: 400 },
    )
  } else {
    if (!slugRaw || !SLUG_RE.test(slugRaw) || slugRaw.length < 3 || slugRaw.length > 30) {
      return NextResponse.json(
        { error: "Informe um subdomínio válido (3–30 caracteres, letras, números e hífens)." },
        { status: 400 },
      )
    }

    const slugEmUso = await prisma.subdominio.findUnique({ where: { slug: slugRaw } })
    if (slugEmUso) {
      return NextResponse.json({ error: "Este subdomínio já está em uso." }, { status: 400 })
    }

    const criado = await prisma.subdominio.create({
      data: {
        accountId,
        slug: slugRaw,
        nicho,
      },
    })
    subdominioId = criado.id
    tornarPrincipal = true
  }

  if (!tornarPrincipal) {
    const jaTemPrincipal = await prisma.unidade.count({
      where: { subdominioId, principal: true },
    })
    tornarPrincipal = jaTemPrincipal === 0
  }

  const unidade = await prisma.unidade.create({
    data: {
      accountId,
      nome,
      nicho,
      subSegmento,
      subdominioId,
      principal: tornarPrincipal,
      ativa: true,
    },
    include: {
      subdominio: { select: { id: true, slug: true, nicho: true } },
    },
  })

  // Unidade nova nasce como a do cadastro: serviços do nicho (preço a definir)
  // e o dono como profissional; horário fica com o dono.
  const servicosPadrao =
    nicho === "PETSHOP"
      ? dadosServicosPadraoPetshop(accountId, unidade.id, subSegmento)
      : dadosServicosPadraoEstetica(accountId, unidade.id, subSegmento)
  if (servicosPadrao.length > 0) {
    await prisma.servico.createMany({ data: servicosPadrao })
  }
  await prisma.$transaction(async (tx) => {
    // Site com a cara do nicho, igual ao cadastro (sem isto nascia com o de barbearia).
    const temaSlug = temaInicialDoNicho(nicho);
    if (temaSlug) {
      await tx.tenantSiteConfig.create({ data: { unidadeId: unidade.id, accountId, temaSlug } });
    }
    if (nicho === "BARBEARIA") {
      await seedBarbeariaBase(tx, accountId, unidade.id, session.user.name ?? nome)
    } else {
      await seedOperacaoBase(tx, {
        accountId,
        unidadeId: unidade.id,
        nomeDono: session.user.name ?? nome,
        nicho,
        subSegmento,
      })
    }
  })

  await seedDocumentosEstetica(prisma, accountId, nicho, subSegmento)

  await revalidateUnidadePublicViews(accountId)

  return NextResponse.json({ unidade })
}
