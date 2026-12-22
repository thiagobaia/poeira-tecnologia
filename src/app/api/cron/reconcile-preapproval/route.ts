import {
  reconciliarPreapprovalsPendentes,
} from "@/lib/reconcile-preapproval";
import { NextResponse } from "next/server";

/**
 * Fallback administrativo: reconcile PreApproval ↔ Subscription sob demanda.
 *
 * O agendamento periódico NÃO depende mais deste endpoint.
 * Em VPS o worker interno (`src/lib/background/reconcile-worker.ts`)
 * roda a cada 5 min via `instrumentation.ts`.
 *
 * Auth (ainda útil pra invocação manual de emergência):
 *   ?secret=CRON_SECRET ou Authorization: Bearer CRON_SECRET
 *
 * Crontab externo NÃO é mais necessário. Se ainda existir no servidor,
 * comente/desative a linha (exemplo a cada 5 min com curl + CRON_SECRET).
 */
function autorizado(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const { searchParams } = new URL(request.url);
  if (searchParams.get("secret") === secret) return true;

  const auth = request.headers.get("authorization");
  if (auth === `Bearer ${secret}`) return true;

  return false;
}

async function executarCron() {
  const inicio = Date.now();
  const resultado = await reconciliarPreapprovalsPendentes();

  console.log("[reconcile] cron batch (fallback admin)", {
    ...resultado,
    ms: Date.now() - inicio,
  });

  return NextResponse.json({
    ...resultado,
    timestamp: new Date().toISOString(),
    ms: Date.now() - inicio,
  });
}

export async function GET(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return executarCron();
}

/** Alias POST — invocação manual / ferramentas admin. */
export async function POST(request: Request) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return executarCron();
}
