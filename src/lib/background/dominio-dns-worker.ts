/**
 * Worker interno de verificação DNS de domínios próprios.
 * Roda a cada 15 min no processo Node do Next.js (VPS).
 */

import { verificarTodosDominios } from "@/lib/dominio-proprio-server";

const INTERVAL_MS = 15 * 60 * 1000;

type GlobalDnsWorker = typeof globalThis & {
  __plataformaDominioDnsWorker?: {
    started: boolean;
    lastRunAt: Date | null;
    timer: ReturnType<typeof setInterval> | null;
    running: boolean;
  };
};

function state() {
  const g = globalThis as GlobalDnsWorker;
  if (!g.__plataformaDominioDnsWorker) {
    g.__plataformaDominioDnsWorker = {
      started: false,
      lastRunAt: null,
      timer: null,
      running: false,
    };
  }
  return g.__plataformaDominioDnsWorker;
}

async function rodarCiclo(motivo: "boot" | "interval") {
  const s = state();
  if (s.running) {
    console.log("[dominio-dns-worker] ciclo ignorado — já em execução", {
      motivo,
    });
    return;
  }

  s.running = true;
  const inicio = Date.now();
  try {
    const resultado = await verificarTodosDominios();
    s.lastRunAt = new Date();
    console.log("[dominio-dns-worker] fim", {
      motivo,
      ...resultado,
      ms: Date.now() - inicio,
    });
  } catch (err) {
    s.lastRunAt = new Date();
    console.error("[dominio-dns-worker] erro no ciclo", { motivo, err });
  } finally {
    s.running = false;
  }
}

export function startDominioDnsWorker() {
  const s = state();
  if (s.started) return;
  s.started = true;
  console.log("[dominio-dns-worker] registrado", { intervalMs: INTERVAL_MS });
  void rodarCiclo("boot");
  s.timer = setInterval(() => {
    void rodarCiclo("interval");
  }, INTERVAL_MS);
  if (typeof s.timer === "object" && s.timer && "unref" in s.timer) {
    (s.timer as NodeJS.Timeout).unref?.();
  }
}
