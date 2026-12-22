import { auth } from "@/lib/auth";
import {
  cloudflareCustomHostnameConfigurado,
  criarCustomHostname,
} from "@/lib/cloudflare-custom-hostname";
import {
  determinarOrigemDominio,
  montarInstrucoesDns,
  serializarDominio,
  sincronizarStatusDominio,
} from "@/lib/dominio-proprio-server";
import { normalizarDominio, validarDominio } from "@/lib/dominio-proprio";
import { getCapacidadeDominios } from "@/lib/pacotes-acesso";
import { prisma } from "@/lib/prisma";
import { tenantAcessoPermitidoPorAssinatura } from "@/lib/assinatura-acesso-server";
import { DominioStatus } from "@/generated/prisma/client";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const accountId = session.user.accountId;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const dominioRaw =
    typeof (body as { dominio?: unknown }).dominio === "string"
      ? (body as { dominio: string }).dominio
      : "";
  const unidadeId =
    typeof (body as { unidadeId?: unknown }).unidadeId === "string"
      ? (body as { unidadeId: string }).unidadeId.trim()
      : "";

  const dominio = normalizarDominio(dominioRaw);
  const erroValidacao = validarDominio(dominio);
  if (erroValidacao) {
    return NextResponse.json({ error: erroValidacao }, { status: 400 });
  }

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { status: true },
  });
  if (!account) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  const acesso = await tenantAcessoPermitidoPorAssinatura(
    accountId,
    account.status,
  );
  if (!acesso.temAcessoDominio) {
    return NextResponse.json(
      { error: "Seu plano não permite conectar domínio próprio." },
      { status: 403 },
    );
  }

  const [capacidade, dominioEmUso] = await Promise.all([
    getCapacidadeDominios(accountId),
    prisma.dominioCustom.findFirst({
      where: { dominio },
      select: {
        id: true,
        accountId: true,
        dominioStatus: true,
      },
    }),
  ]);

  const proprioDesconectado =
    dominioEmUso?.accountId === accountId &&
    dominioEmUso.dominioStatus === DominioStatus.DESCONECTADO;

  if (
    !proprioDesconectado &&
    capacidade.dominiosUsados >= capacidade.dominiosDisponiveis
  ) {
    return NextResponse.json(
      {
        error:
          "Limite de domínios atingido. Adquira o pacote Domínio Extra.",
      },
      { status: 403 },
    );
  }

  if (dominioEmUso && dominioEmUso.accountId !== accountId) {
    return NextResponse.json(
      { error: "Este domínio já está em uso por outra conta." },
      { status: 409 },
    );
  }

  if (
    dominioEmUso?.accountId === accountId &&
    dominioEmUso.dominioStatus !== DominioStatus.DESCONECTADO
  ) {
    return NextResponse.json(
      { error: "Este domínio já está conectado à sua conta." },
      { status: 409 },
    );
  }

  let unidadeIdsParaVincular: string[] = [];
  if (unidadeId) {
    const unidade = await prisma.unidade.findFirst({
      where: { id: unidadeId, accountId },
      select: { id: true, subdominioId: true },
    });
    if (!unidade) {
      return NextResponse.json(
        { error: "Unidade não encontrada." },
        { status: 404 },
      );
    }
    if (!unidade.subdominioId) {
      return NextResponse.json(
        {
          error:
            "A unidade precisa ter subdomínio Poeira Tecnologia antes de vincular um domínio.",
        },
        { status: 400 },
      );
    }

    const irmas = await prisma.unidade.findMany({
      where: { accountId, subdominioId: unidade.subdominioId },
      select: { id: true },
    });
    unidadeIdsParaVincular = irmas.map((u) => u.id);

    const ocupadas = await prisma.dominioUnidade.findMany({
      where: {
        unidadeId: { in: unidadeIdsParaVincular },
        dominioCustom: {
          dominioStatus: { not: DominioStatus.DESCONECTADO },
        },
      },
      select: { unidadeId: true },
    });
    if (ocupadas.length > 0) {
      return NextResponse.json(
        { error: "Este endereço já possui um domínio próprio." },
        { status: 409 },
      );
    }
  }

  let hostnameId: string | null = null;
  if (cloudflareCustomHostnameConfigurado()) {
    try {
      const cfResult = await criarCustomHostname(dominio);
      hostnameId = cfResult.id;
    } catch (error) {
      console.error("[dominio-proprio/conectar] Cloudflare:", error);
      return NextResponse.json(
        { error: "Erro ao conectar domínio. Tente novamente." },
        { status: 502 },
      );
    }
  }

  const origem = await determinarOrigemDominio(
    accountId,
    capacidade.planoIncluiDominio,
  );

  let registroId: string;
  try {
    if (proprioDesconectado && dominioEmUso) {
      const reativado = await prisma.dominioCustom.update({
        where: { id: dominioEmUso.id },
        data: {
          dominioStatus: DominioStatus.PENDENTE,
          cloudflareHostnameId: hostnameId,
          dominioErroMsg: null,
          origem,
          conectadoEm: null,
        },
      });
      registroId = reativado.id;
    } else {
      const criado = await prisma.dominioCustom.create({
        data: {
          accountId,
          dominio,
          cloudflareHostnameId: hostnameId,
          dominioStatus: DominioStatus.PENDENTE,
          origem,
        },
      });
      registroId = criado.id;
    }

    if (unidadeIdsParaVincular.length > 0) {
      await prisma.dominioUnidade.createMany({
        data: unidadeIdsParaVincular.map((id) => ({
          dominioCustomId: registroId,
          unidadeId: id,
        })),
        skipDuplicates: true,
      });
    }
  } catch (error) {
    console.error("[dominio-proprio/conectar] banco:", error);
    return NextResponse.json(
      { error: "Erro ao salvar domínio. Tente novamente." },
      { status: 500 },
    );
  }

  const sincronizado = await sincronizarStatusDominio(registroId, {
    ignorarRateLimit: true,
    origem: "cliente",
    respeitarForcado: false,
  });

  return NextResponse.json({
    sucesso: true,
    id: registroId,
    dominio,
    status: sincronizado?.status ?? "PENDENTE",
    origem,
    instrucoes: montarInstrucoesDns(dominio),
    dominioCompleto: sincronizado,
  });
}
