import { chamar, conexao } from "@/lib/atualizacoes";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** As fotos das novidades passam por aqui: o navegador não fala com outro endereço. */
export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return new NextResponse(null, { status: 403 });
  }
  const caminho = new URL(request.url).searchParams.get("f") ?? "";
  if (!/^\/(novidades|loja\/bonus)(\/[\w-]+)+\.webp$/.test(caminho)) return new NextResponse(null, { status: 404 });
  const c = await conexao();
  const r = c ? await chamar(c, caminho).catch(() => null) : null;
  if (!r?.ok || !r.headers.get("content-type")?.startsWith("image/webp")) return new NextResponse(null, { status: 404 });
  return new Response(r.body, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}
