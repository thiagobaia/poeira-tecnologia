import { requireSuperAdminAction } from "@/lib/auth-guards";
import { apagarChavePlataforma, ehModoIa, lerIaPlataforma, salvarChavePlataforma, salvarModoIa } from "@/lib/conversas/ia-chave";
import { CATALOGO_IA, PROVEDORES_IA } from "@/lib/ia/provedores/catalogo";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function admin() {
  try {
    await requireSuperAdminAction();
    return true;
  } catch {
    return false;
  }
}

const negado = () => NextResponse.json({ erro: "Acesso negado." }, { status: 401 });

export async function GET() {
  if (!(await admin())) return negado();
  const ia = await lerIaPlataforma();
  return NextResponse.json({
    ...ia,
    provedores: PROVEDORES_IA.map((p) => ({ id: p, nome: CATALOGO_IA[p].nome, modelo: CATALOGO_IA[p].modeloPadrao, ondePegar: CATALOGO_IA[p].ondePegar })),
  });
}

/** { modo } muda o modo; { provedor, chave, modelo } testa e grava a chave da plataforma. */
export async function POST(request: Request) {
  if (!(await admin())) return negado();
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if ("modo" in body) {
    if (!ehModoIa(body.modo)) return NextResponse.json({ erro: "Modo inválido." }, { status: 400 });
    await salvarModoIa(body.modo);
    return NextResponse.json({ ok: true });
  }
  const r = await salvarChavePlataforma(body.provedor, body.chave, body.modelo);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}

export async function DELETE() {
  if (!(await admin())) return negado();
  await apagarChavePlataforma();
  return NextResponse.json({ ok: true });
}
