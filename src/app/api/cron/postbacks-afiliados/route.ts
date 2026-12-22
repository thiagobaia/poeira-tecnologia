import { NextResponse } from "next/server";

import { processarPostbacksPendentes } from "@/lib/afiliados/postback";

/** Mesmo padrão das outras rotas de /api/cron (CRON_SECRET por Bearer ou query). */
function autorizado(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  if (request.headers.get("authorization") === `Bearer ${secret}`) return true;

  const { searchParams } = new URL(request.url);
  return searchParams.get("secret") === secret;
}

/** Cron (a cada minuto): reentrega os postbacks de afiliado pendentes. */
export async function GET(request: Request) {
  if (!autorizado(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const processados = await processarPostbacksPendentes();
  return NextResponse.json({ processados, timestamp: new Date().toISOString() });
}
