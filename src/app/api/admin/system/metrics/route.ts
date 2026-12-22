import { requireSuperAdminAction } from "@/lib/auth-guards";
import { NextResponse } from "next/server";
import { execSync } from "node:child_process";
import os from "node:os";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function lerDiscoGB(): { totalGB: number; usadoGB: number } {
  const comandos = ["df -BG / | tail -1", "df -g / | tail -1"];
  for (const comando of comandos) {
    try {
      const df = execSync(comando, {
        timeout: 3000,
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString()
        .trim()
        .split(/\s+/);
      const totalGB = parseInt(df[1], 10);
      const usadoGB = parseInt(df[2], 10);
      if (Number.isFinite(totalGB) && Number.isFinite(usadoGB) && totalGB > 0) {
        return { totalGB, usadoGB };
      }
    } catch {
      // Linux usa -BG; macOS (dev) usa -g.
    }
  }
  return { totalGB: 0, usadoGB: 0 };
}

function lerUptime(): number {
  try {
    return os.uptime();
  } catch {
    return 0;
  }
}

export async function GET() {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const cpus = os.cpus();
  const loadAvg = os.loadavg()[0];
  const cpuUso = Math.round((loadAvg / Math.max(cpus.length, 1)) * 100);

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;

  const { totalGB: discoTotal, usadoGB: discoUsado } = lerDiscoGB();

  return NextResponse.json({
    cpu: {
      uso: cpuUso,
      nucleos: cpus.length,
      cargaMedia: Math.round(loadAvg * 100) / 100,
    },
    ram: {
      totalGB: Math.round((totalMem / 1073741824) * 10) / 10,
      usadoGB: Math.round((usedMem / 1073741824) * 10) / 10,
      livreGB: Math.round((freeMem / 1073741824) * 10) / 10,
      uso: Math.round((usedMem / totalMem) * 100),
    },
    disco: {
      totalGB: discoTotal,
      usadoGB: discoUsado,
      livreGB: discoTotal - discoUsado,
      uso: discoTotal > 0 ? Math.round((discoUsado / discoTotal) * 100) : 0,
    },
    uptime: lerUptime(),
    origem: "real" as const,
    timestamp: new Date().toISOString(),
  });
}
