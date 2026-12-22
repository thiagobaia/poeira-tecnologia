"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { cn } from "@/lib/cn";

type Modo = "PLATAFORMA" | "CLIENTE" | "DESLIGADA";
type Provedor = { id: string; nome: string; modelo: string; ondePegar: string };
type Estado = { modo: Modo; provedor: string | null; ultimos4: string | null; modelo: string | null; provedores: Provedor[] };

const API = "/api/admin/configuracoes/ia-conversas";

const MODOS: { id: Modo; titulo: string; texto: string }[] = [
  { id: "PLATAFORMA", titulo: "Eu forneço a IA", texto: "A sua chave atende todos os negócios. Você paga o uso e cobra no plano." },
  { id: "CLIENTE", titulo: "Cada negócio usa a própria chave", texto: "O dono cola a chave dele em Conversas e paga direto ao provedor." },
  { id: "DESLIGADA", titulo: "Sem IA", texto: "As conversas ficam só com a equipe." },
];

const campo = "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-foreground/30";

export function AdminIaConversasTab() {
  const [e, setE] = useState<Estado | null>(null);
  const [provedor, setProvedor] = useState("ANTHROPIC");
  const [chave, setChave] = useState("");
  const [modelo, setModelo] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function carregar() {
    const j = (await (await fetch(API, { cache: "no-store" })).json()) as Estado;
    setE(j);
    setModelo((m) => m || j.provedores.find((p) => p.id === "ANTHROPIC")?.modelo || "");
  }

  useEffect(() => {
    const t = setTimeout(() => void carregar(), 0);
    return () => clearTimeout(t);
  }, []);

  async function mudarModo(modo: Modo) {
    if (!e || modo === e.modo) return;
    setE({ ...e, modo });
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ modo }) });
    if (!r.ok) {
      toast.error("Não deu para salvar.");
      return void carregar();
    }
    toast.success("Salvo.");
  }

  async function salvarChave() {
    setOcupado(true);
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provedor, chave, modelo }) });
    setOcupado(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(j.mensagem ?? "A chave não passou no teste.");
    toast.success(j.mensagem);
    setChave("");
    await carregar();
  }

  async function apagar() {
    await fetch(API, { method: "DELETE" });
    await carregar();
  }

  if (!e) return <p className="text-sm text-muted">Carregando…</p>;

  return (
    <div className="space-y-4">
      <AdminCard static className="p-5">
        <h3 className="mb-3 font-semibold">Quem paga a IA das conversas</h3>
        <div className="grid gap-2 md:grid-cols-3">
          {MODOS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => void mudarModo(m.id)}
              aria-pressed={e.modo === m.id}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                e.modo === m.id ? "border-foreground bg-foreground/[0.04]" : "border-border hover:bg-foreground/[0.02]",
              )}
            >
              <span className="block font-semibold">{m.titulo}</span>
              <span className="mt-1 block text-sm text-muted">{m.texto}</span>
            </button>
          ))}
        </div>
      </AdminCard>

      {e.modo === "PLATAFORMA" ? (
        <AdminCard static className="p-5">
          <h3 className="mb-1 font-semibold">Sua chave de IA</h3>
          <p className="mb-4 text-sm text-muted">Testamos antes de guardar. Ela fica cifrada e nenhum negócio vê. Com OpenAI ou Gemini, a IA também transcreve os áudios.</p>
          {e.provedor ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 text-sm">
              <span>
                {e.provedores.find((p) => p.id === e.provedor)?.nome} · {e.modelo} · final {e.ultimos4}
              </span>
              <button type="button" className="underline" onClick={() => void apagar()}>Trocar</button>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-[200px_minmax(0,1fr)_200px_auto]">
              <select
                className={campo}
                value={provedor}
                onChange={(ev) => {
                  setProvedor(ev.target.value);
                  setModelo(e.provedores.find((p) => p.id === ev.target.value)?.modelo ?? "");
                }}
                aria-label="Provedor"
              >
                {e.provedores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
              </select>
              <input className={campo} value={chave} onChange={(ev) => setChave(ev.target.value)} placeholder="Cole a chave" autoComplete="off" aria-label="Chave" />
              <input className={campo} value={modelo} onChange={(ev) => setModelo(ev.target.value)} placeholder="Modelo" aria-label="Modelo" />
              <button
                type="button"
                disabled={ocupado || chave.trim().length < 10}
                onClick={() => void salvarChave()}
                className="rounded-lg bg-foreground px-4 py-2.5 text-sm font-semibold text-background disabled:opacity-50"
              >
                {ocupado ? "Testando…" : "Testar e salvar"}
              </button>
            </div>
          )}
        </AdminCard>
      ) : null}
    </div>
  );
}
