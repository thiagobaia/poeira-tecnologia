/**
 * Worker interno de reconcile PreApproval ↔ Subscription.
 * Roda a cada 5 min no processo Node do Next.js (VPS).
 * Não bloqueia o boot — agenda o primeiro tick e o intervalo.
 * Também efetiva trocas de método agendadas (≤3 dias da renovação).
 */

import { reconciliarPreapprovalsPendentes } from "@/lib/reconcile-preapproval";
import { efetivarTrocasMetodoPendentes } from "@/lib/troca-metodo-pagamento";
import { retomarPreapprovalsPosCortesia } from "@/lib/cortesia-server";

const INTERVAL_MS = 5 * 60 * 1000;

type GlobalReconcileWorker = typeof globalThis & {
  __plataformaReconcileWorker?: {
    started: boolean;
    lastRunAt: Date | null;
    timer: ReturnType<typeof setInterval> | null;
    running: boolean;
  };
};

function state() {
  const g = globalThis as GlobalReconcileWorker;
  if (!g.__plataformaReconcileWorker) {
    g.__plataformaReconcileWorker = {
      started: false,
      lastRunAt: null,
      timer: null,
      running: false,
    };
  }
  return g.__plataformaReconcileWorker;
}

async function rodarCiclo(motivo: "boot" | "interval") {
  const s = state();
  if (s.running) {
    console.log("[reconcile-worker] ciclo ignorado — já em execução", {
      motivo,
      lastRunAt: s.lastRunAt?.toISOString() ?? null,
    });
    return;
  }

  s.running = true;
  const inicio = Date.now();
  console.log("[reconcile-worker] início", {
    motivo,
    lastRunAt: s.lastRunAt?.toISOString() ?? null,
  });

  try {
    const [resultado, trocas, cortesias] = await Promise.all([
      reconciliarPreapprovalsPendentes(),
      efetivarTrocasMetodoPendentes(),
      retomarPreapprovalsPosCortesia(),
    ]);
    s.lastRunAt = new Date();
    console.log("[reconcile-worker] fim", {
      motivo,
      candidatas: resultado.candidatas,
      synced: resultado.synced,
      skipped: resultado.skipped,
      noop: resultado.noop,
      recusados: resultado.recusados,
      expirados: resultado.expirados,
      erros: resultado.erros,
      trocasMetodo: trocas,
      cortesiasRetomadas: cortesias,
      ms: Date.now() - inicio,
      lastRunAt: s.lastRunAt.toISOString(),
    });
  } catch (err) {
    s.lastRunAt = new Date();
    console.error("[reconcile-worker] erro no ciclo", {
      motivo,
      ms: Date.now() - inicio,
      err,
      lastRunAt: s.lastRunAt.toISOString(),
    });
  } finally {
    s.running = false;
  }
}

/**
 * Inicia o worker uma vez por processo. Seguro sob HMR (singleton em globalThis).
 * Primeiro ciclo async no boot; depois a cada 5 minutos.
 */
export function startReconcileWorker() {
  const s = state();
  if (s.started) {
    console.log("[reconcile-worker] já iniciado — skip", {
      lastRunAt: s.lastRunAt?.toISOString() ?? null,
    });
    return;
  }
  s.started = true;

  console.log("[reconcile-worker] registrado", {
    intervalMs: INTERVAL_MS,
  });

  void rodarCiclo("boot");

  s.timer = setInterval(() => {
    void rodarCiclo("interval");
  }, INTERVAL_MS);

  if (typeof s.timer === "object" && s.timer && "unref" in s.timer) {
    (s.timer as NodeJS.Timeout).unref?.();
  }
}

export function getReconcileWorkerLastRunAt(): Date | null {
  return state().lastRunAt;
}
