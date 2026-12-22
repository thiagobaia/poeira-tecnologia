import { chamar, conexao } from "@/lib/atualizacoes";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Baixa um sistema-bônus liberado, sem sair do admin. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ erro: "Acesso negado." }, { status: 403 });
  }
  const { id } = await params;
  const c = await conexao();
  if (!c || !/^[\w-]{1,40}$/.test(id)) return NextResponse.json({ erro: "Bônus não encontrado." }, { status: 404 });
  const r = await chamar(c, `/api/loja/bonus/${id}`, { segundos: 600 }).catch(() => null);
  if (!r) return NextResponse.json({ erro: "A loja não respondeu. Tente de novo." }, { status: 502 });
  if (!r.ok) return NextResponse.json({ erro: ((await r.json().catch(() => null)) as { erro?: string } | null)?.erro ?? "Não baixou." }, { status: r.status });
  const tamanho = r.headers.get("content-length");
  return new Response(r.body, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${id}.zip"`, ...(tamanho ? { "Content-Length": tamanho } : {}), "Cache-Control": "private, no-store" },
  });
}
