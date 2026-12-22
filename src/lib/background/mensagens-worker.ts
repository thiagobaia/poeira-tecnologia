/** Lembretes e pedidos de avaliação: uma volta a cada 10 min no processo do servidor. */
import { rodarAutomaticas } from "@/lib/conversas/automaticas";

const INTERVALO_MS = 10 * 60 * 1000;
const g = globalThis as typeof globalThis & { __mensagensWorker?: { rodando: boolean } };

async function volta() {
  const s = g.__mensagensWorker;
  if (!s || s.rodando) return;
  s.rodando = true;
  try {
    const r = await rodarAutomaticas();
    if (r.enviados) console.log("[mensagens-worker]", r);
  } catch (e) {
    console.error("[mensagens-worker]", e instanceof Error ? e.message : e);
  } finally {
    s.rodando = false;
  }
}

export function startMensagensWorker() {
  if (g.__mensagensWorker) return;
  g.__mensagensWorker = { rodando: false };
  // A primeira volta espera o WhatsApp reconectar.
  setTimeout(() => void volta(), 90_000).unref?.();
  setInterval(() => void volta(), INTERVALO_MS).unref?.();
}
