"use client";

import { Check, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";

type Setor = { id: string; nome: string; cor: string; membros: string[]; conversas: number };
type Pessoa = { userId: string; nome: string; cargo: string };

const API = "/api/admin/crm/setores";
const CORES = ["#1F5C3F", "#059669", "#d97706", "#db2777", "#7c3aed", "#0891b2", "#dc2626", "#475569"];
const CARGO: Record<string, string> = { SUPORTE: "Suporte", FINANCEIRO: "Financeiro", MARKETING: "Marketing", COMERCIAL: "Comercial", TECNICO: "Técnico", ADMIN: "Gestão" };
const campo = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-foreground/30";

/** Setores do atendimento, como o SectorManager do Pulso. */
export function CrmSetores({ aoMudar }: { aoMudar: () => void }) {
  const [setores, setSetores] = useState<Setor[] | null>(null);
  const [equipe, setEquipe] = useState<Pessoa[]>([]);
  const [novo, setNovo] = useState("");
  const [apagando, setApagando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const r = await fetch(API, { cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    setSetores(j.setores);
    setEquipe(j.equipe);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void carregar(), 0);
    return () => clearTimeout(t);
  }, [carregar]);

  async function chamar(metodo: "POST" | "PATCH" | "DELETE", corpo?: object, url = API) {
    const r = await fetch(url, { method: metodo, headers: { "content-type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      toast.error(j.erro ?? "Não deu para salvar.");
      return false;
    }
    await carregar();
    aoMudar();
    return true;
  }

  async function criar() {
    if (!novo.trim()) return;
    if (await chamar("POST", { nome: novo, cor: CORES[(setores?.length ?? 0) % CORES.length] })) {
      setNovo("");
      toast.success("Setor criado.");
    }
  }

  function trocarMembro(s: Setor, userId: string) {
    const membros = s.membros.includes(userId) ? s.membros.filter((m) => m !== userId) : [...s.membros, userId];
    setSetores((l) => l?.map((x) => (x.id === s.id ? { ...x, membros } : x)) ?? l);
    void chamar("PATCH", { id: s.id, membros });
  }

  if (!setores) return <p className="text-sm text-muted">Carregando…</p>;

  return (
    <div className="space-y-5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void criar();
        }}
      >
        <input className={campo} value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Novo setor (ex.: Pós-venda)" maxLength={40} aria-label="Nome do novo setor" />
        <button type="submit" disabled={!novo.trim()} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-sm font-semibold text-background disabled:opacity-40">
          <Plus className="size-4" aria-hidden /> Criar
        </button>
      </form>

      <p className="rounded-lg bg-foreground/[0.04] px-3 py-2.5 text-sm text-muted">
        Conversa nova cai na <strong className="text-foreground">Entrada</strong>, que toda a equipe vê. Dali alguém transfere para o setor certo.
        Cada pessoa vê só os setores marcados para ela. Setor sem ninguém marcado fica aberto para todos. Você, como admin, vê tudo.
      </p>

      {setores.length === 0 ? <p className="text-sm text-muted">Nenhum setor ainda. Crie o primeiro acima.</p> : null}

      <ul className="space-y-3">
        {setores.map((s) => (
          <li key={s.id} className="rounded-xl border border-border p-3.5">
            <div className="flex items-center gap-2">
              <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: s.cor }} aria-hidden />
              <input
                className={cn(campo, "font-semibold")}
                defaultValue={s.nome}
                maxLength={40}
                aria-label={`Nome do setor ${s.nome}`}
                onBlur={(e) => {
                  const nome = e.target.value.trim();
                  if (!nome) e.target.value = s.nome;
                  else if (nome !== s.nome) void chamar("PATCH", { id: s.id, nome }).then((ok) => ok && toast.success("Nome salvo."));
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
              />
              <button type="button" onClick={() => setApagando(apagando === s.id ? null : s.id)} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-600" aria-label={`Apagar ${s.nome}`}>
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>

            {apagando === s.id ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-foreground">
                <span className="flex-1">
                  Apagar {s.nome}? {s.conversas ? `As ${s.conversas} conversas dele voltam para a Entrada.` : "Não tem conversas."}
                </span>
                <button type="button" onClick={() => setApagando(null)} className="rounded-md px-2 py-1 text-muted">Cancelar</button>
                <button type="button" onClick={() => void chamar("DELETE", undefined, `${API}?id=${encodeURIComponent(s.id)}`).then(() => setApagando(null))} className="rounded-md bg-red-600 px-3 py-1 font-semibold text-white">
                  Apagar
                </button>
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Cor">
              {CORES.map((cor) => (
                <button
                  key={cor}
                  type="button"
                  role="radio"
                  aria-checked={s.cor === cor}
                  aria-label={cor}
                  onClick={() => void chamar("PATCH", { id: s.id, cor })}
                  className={cn("grid size-6 place-items-center rounded-full", s.cor === cor && "ring-2 ring-foreground/40 ring-offset-2 ring-offset-surface")}
                  style={{ backgroundColor: cor }}
                >
                  {s.cor === cor ? <Check className="size-3.5 text-white" aria-hidden /> : null}
                </button>
              ))}
            </div>

            <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
              Quem atende {s.membros.length ? `(${s.membros.length})` : "· aberto para todos"}
            </p>
            {equipe.length === 0 ? (
              <p className="text-sm text-muted">Ninguém na equipe ainda. Cadastre em Equipe.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {equipe.map((p) => {
                  const marcado = s.membros.includes(p.userId);
                  return (
                    <button
                      key={p.userId}
                      type="button"
                      aria-pressed={marcado}
                      onClick={() => trocarMembro(s, p.userId)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors",
                        marcado ? "border-transparent bg-foreground text-background" : "border-border text-foreground hover:bg-foreground/[0.04]",
                      )}
                    >
                      {marcado ? <Check className="size-3.5" aria-hidden /> : null}
                      {p.nome}
                      <span className="text-xs opacity-60">{CARGO[p.cargo] ?? p.cargo}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
