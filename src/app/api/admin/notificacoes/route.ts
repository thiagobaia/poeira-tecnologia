import { carregarNotificacoesAdmin } from "@/lib/admin-notificacoes";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Polling do sino no header do Admin. */
export async function GET() {
  let adminId: string;
  try {
    const session = await requireSuperAdminAction();
    adminId = session.user.id ?? "";
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const payload = await carregarNotificacoesAdmin(adminId);
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}
