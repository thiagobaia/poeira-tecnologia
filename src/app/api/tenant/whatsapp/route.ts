import { requireTenantUserApi } from "@/lib/auth-guards";
import {
  encerrarSessao,
  getEstado,
  getNumeroSessao,
  getQR,
  iniciarSessao,
  sincronizarEstadoAposRestart,
} from "@/lib/baileys-sessions";
import { prisma } from "@/lib/prisma";
import { getUnidadeIdForCreate } from "@/lib/unidade-scope";
import { conectarOficial, desconectarOficial, infoOficial } from "@/lib/whatsapp-oficial";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function resolveTenant(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenant = searchParams.get("tenant")?.trim();

  if (!tenant) {
    return null;
  }

  return requireTenantUserApi(tenant);
}

export async function GET(request: Request) {
  const auth = await resolveTenant(request);

  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const unidadeId = await getUnidadeIdForCreate(account.id);

  if (!unidadeId) {
    return NextResponse.json(
      { error: "Nenhuma unidade selecionada." },
      { status: 400 },
    );
  }

  return NextResponse.json(await statusDaUnidade(unidadeId));
}

/** Estado da conexão: API oficial (se ativa) ou QR Code. */
async function statusDaUnidade(unidadeId: string) {
  const oficial = await infoOficial(unidadeId);
  if (oficial?.ativo) {
    return {
      modo: "OFICIAL" as const,
      estado: "CONECTADO" as const,
      qrCode: null,
      numero: oficial.numero,
      conectadoEm: oficial.conectadoEm,
      oficial,
    };
  }

  await sincronizarEstadoAposRestart(unidadeId);
  const estado = getEstado(unidadeId);
  const config = await prisma.tenantSiteConfig.findUnique({
    where: { unidadeId },
    select: { whatsappNumero: true, whatsappConectadoEm: true },
  });
  return {
    modo: "QR" as const,
    estado,
    qrCode: estado === "AGUARDANDO_QR" ? getQR(unidadeId) : null,
    numero: estado === "CONECTADO" ? (getNumeroSessao(unidadeId) ?? config?.whatsappNumero ?? null) : null,
    conectadoEm: estado === "CONECTADO" && config?.whatsappConectadoEm ? config.whatsappConectadoEm.toISOString() : null,
    // Dados de uma conexão oficial antiga, para não precisar copiar o webhook de novo.
    oficial,
  };
}

export async function POST(request: Request) {
  const auth = await resolveTenant(request);

  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const { account } = auth;
  const unidadeId = await getUnidadeIdForCreate(account.id);

  if (!unidadeId) {
    return NextResponse.json(
      { error: "Nenhuma unidade selecionada." },
      { status: 400 },
    );
  }

  let body: { acao?: string; token?: string; phoneNumberId?: string; appSecret?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const acao = body.acao;

  if (acao === "conectar_oficial") {
    const r = await conectarOficial(unidadeId, account.id, {
      token: String(body.token ?? ""),
      phoneNumberId: String(body.phoneNumberId ?? ""),
      appSecret: String(body.appSecret ?? ""),
    });
    if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 400 });
    return NextResponse.json(await statusDaUnidade(unidadeId));
  }

  if (acao === "conectar") {
    try {
      // QR Code e API oficial não ficam ligados juntos.
      await desconectarOficial(unidadeId);
      await iniciarSessao(unidadeId);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar a conexão.";
      return NextResponse.json({ error: message }, { status: 500 });
    }

    return NextResponse.json(await statusDaUnidade(unidadeId));
  }

  if (acao === "desconectar") {
    await desconectarOficial(unidadeId);
    await encerrarSessao(unidadeId);
    return NextResponse.json(await statusDaUnidade(unidadeId));
  }

  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
