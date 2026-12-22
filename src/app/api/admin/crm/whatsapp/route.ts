import { encerrarSessao, getEstado, getNumeroSessao, getQR, iniciarSessao } from "@/lib/baileys-sessions";
import { acessoCrm, erro } from "@/lib/crm-plataforma/crm";
import { PLATAFORMA } from "@/lib/crm-plataforma/id";
import { conectarOficial, desconectarOficial, infoOficial } from "@/lib/whatsapp-oficial";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Conexão do WhatsApp da plataforma: mesmo formato de /api/tenant/whatsapp. Só o admin. */
async function status() {
  const oficial = await infoOficial(PLATAFORMA);
  if (oficial?.ativo) {
    return { modo: "OFICIAL" as const, estado: "CONECTADO" as const, qrCode: null, numero: oficial.numero, conectadoEm: oficial.conectadoEm, oficial };
  }
  const estado = getEstado(PLATAFORMA);
  return {
    modo: "QR" as const,
    estado,
    qrCode: estado === "AGUARDANDO_QR" ? getQR(PLATAFORMA) : null,
    numero: estado === "CONECTADO" ? getNumeroSessao(PLATAFORMA) : null,
    conectadoEm: null,
    oficial,
  };
}

export async function GET() {
  const a = await acessoCrm();
  if (!a?.admin) return erro("Só o admin conecta o WhatsApp.", 403);
  return NextResponse.json(await status());
}

export async function POST(request: Request) {
  const a = await acessoCrm();
  if (!a?.admin) return erro("Só o admin conecta o WhatsApp.", 403);
  const b = (await request.json().catch(() => ({}))) as { acao?: string; token?: string; phoneNumberId?: string; appSecret?: string };

  if (b.acao === "conectar_oficial") {
    const r = await conectarOficial(PLATAFORMA, PLATAFORMA, {
      token: String(b.token ?? ""),
      phoneNumberId: String(b.phoneNumberId ?? ""),
      appSecret: String(b.appSecret ?? ""),
    });
    if (!r.ok) return NextResponse.json({ error: r.erro }, { status: 400 });
    return NextResponse.json(await status());
  }
  if (b.acao === "conectar") {
    try {
      await desconectarOficial(PLATAFORMA);
      await iniciarSessao(PLATAFORMA);
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Não foi possível iniciar a conexão." }, { status: 500 });
    }
    return NextResponse.json(await status());
  }
  if (b.acao === "desconectar") {
    await desconectarOficial(PLATAFORMA);
    await encerrarSessao(PLATAFORMA);
    return NextResponse.json(await status());
  }
  return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
}
