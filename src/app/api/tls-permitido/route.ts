import { MARCA } from "@/marca";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** O Caddy pergunta aqui antes de emitir HTTPS: só para domínio que existe no sistema. */
export async function GET(request: Request) {
  const dominio = new URL(request.url).searchParams.get("domain")?.toLowerCase() ?? "";
  const raiz = process.env.ROOT_DOMAIN ?? MARCA.dominio;
  if (dominio === raiz || dominio === `www.${raiz}`) return new Response("ok");
  const achado = dominio.endsWith(`.${raiz}`)
    ? await prisma.subdominio.findUnique({ where: { slug: dominio.slice(0, -raiz.length - 1) }, select: { id: true } })
    : await prisma.dominioCustom.findUnique({ where: { dominio }, select: { id: true } });
  return achado ? new Response("ok") : new Response("não", { status: 404 });
}
