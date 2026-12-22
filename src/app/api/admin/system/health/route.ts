import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

/** "desconectado": ainda não ligaram (não é falha, não acende o alerta). */
type ServiceStatus = "online" | "offline" | "degradado" | "desconhecido" | "desconectado";

async function checkDatabase(): Promise<{ status: ServiceStatus; latencyMs: number }> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "online", latencyMs: Date.now() - start };
  } catch {
    return { status: "offline", latencyMs: -1 };
  }
}

async function checkExternalService(url: string, timeoutMs = 3000): Promise<ServiceStatus> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      method: "GET",
      headers: { Accept: "application/json" },
    });
    // 401/403 = API no ar, só falta auth (sandbox/prod). 2xx = online.
    if (res.ok || res.status === 401 || res.status === 403) return "online";
    if (res.status >= 500) return "degradado";
    return "degradado";
  } catch {
    return "desconhecido";
  }
}

/** O WhatsApp da empresa (Atendimento): API oficial ativa ou QR Code conectado. */
async function whatsappDaPlataforma(): Promise<ServiceStatus> {
  const { PLATAFORMA } = await import("@/lib/crm-plataforma/id");
  const oficial = await prisma.whatsappOficial.findUnique({ where: { unidadeId: PLATAFORMA }, select: { ativo: true } }).catch(() => null);
  if (oficial?.ativo) return "online";
  const { getEstado } = await import("@/lib/baileys-sessions");
  return getEstado(PLATAFORMA) === "CONECTADO" ? "online" : "desconectado";
}

export async function GET() {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const [database, mercadoPago, resend] = await Promise.all([
    checkDatabase(),
    checkExternalService("https://api.mercadopago.com/v1/payment_methods"),
    checkExternalService("https://api.resend.com"),
  ]);

  const services = [
    { nome: "Banco de dados", slug: "database", status: database.status, latencia: database.latencyMs, icone: "🗄️" },
    { nome: "API principal", slug: "api", status: "online" as ServiceStatus, latencia: null, icone: "⚡" },
    { nome: "Mercado Pago", slug: "mercadopago", status: mercadoPago, latencia: null, icone: "💳" },
    { nome: "Resend (Email)", slug: "resend", status: resend, latencia: null, icone: "📧" },
    { nome: "Cloudflare", slug: "cloudflare", status: "desconhecido" as ServiceStatus, latencia: null, icone: "☁️" },
    { nome: "WhatsApp", slug: "whatsapp", status: await whatsappDaPlataforma(), latencia: null, icone: "📱" },
    { nome: "Storage", slug: "storage", status: "online" as ServiceStatus, latencia: null, icone: "💾" },
  ];

  const statusGeral = services.some((s) => s.status === "offline")
    ? "offline"
    : services.some((s) => s.status === "degradado")
      ? "degradado"
      : "online";

  return NextResponse.json({ services, statusGeral, timestamp: new Date().toISOString() });
}
