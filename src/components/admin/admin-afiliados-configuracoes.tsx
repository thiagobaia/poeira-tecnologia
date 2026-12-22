"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

export type NivelAdminItem = {
  id: string;
  nivel: number;
  nome: string;
  percentual: string;
  clientesMinimos: number;
};

const inputCls =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent";

export function AdminAfiliadosConfiguracoes({
  niveis,
}: {
  niveis: NivelAdminItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [novoAberto, setNovoAberto] = useState(false);
  const [editando, setEditando] = useState<NivelAdminItem | null>(null);

  async function executar(
    url: string,
    init: RequestInit,
    sucesso: string,
  ) {
    const res = await fetch(url, init);
    const data = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      toast.error(data.error ?? "Erro.");
      return false;
    }
    toast.success(data.message ?? sucesso);
    startTransition(() => router.refresh());
    return true;
  }

  async function popularPadrao() {
    await executar(
      "/api/admin/afiliados/niveis",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ popular: true }),
      },
      "Níveis padrão criados.",
    );
  }

  async function excluir(id: string, nome: string) {
    if (!confirm(`Excluir o nível "${nome}"?`)) return;
    await executar(
      `/api/admin/afiliados/niveis/${id}`,
      { method: "DELETE" },
      "Nível excluído.",
    );
  }

  return (
    <div className="space-y-6">
      <AdminCard static className="space-y-2 p-6">
        <h2 className="font-semibold text-foreground">Programa de afiliados</h2>
        <p className="text-sm text-muted">
          Configure os níveis de comissão. Cada nível define o percentual pago
          e o mínimo de clientes ativos para desbloquear o próximo.
        </p>
      </AdminCard>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-foreground">Níveis de comissão</h3>
          <p className="text-sm text-muted">{niveis.length} configurado{niveis.length === 1 ? "" : "s"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {niveis.length === 0 ? (
            <button
              type="button"
              onClick={popularPadrao}
              disabled={pending}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/5 disabled:opacity-60"
            >
              Popular padrão (Bronze a Diamante)
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setNovoAberto(true)}
            className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            Novo nível
          </button>
        </div>
      </div>

      {niveis.length === 0 ? (
        <AdminCard static className="p-8 text-center text-sm text-muted">
          Nenhum nível cadastrado. Clique em &quot;Novo nível&quot; para começar
          ou popule os níveis padrão.
        </AdminCard>
      ) : (
        <AdminCard static className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-background">
                <tr>
                  {[
                    "Nível",
                    "Nome",
                    "% comissão",
                    "Clientes mínimos",
                    "Ações",
                  ].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium text-foreground">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {niveis.map((n) => (
                  <tr key={n.id}>
                    <td className="px-4 py-3 font-medium">{n.nivel}</td>
                    <td className="px-4 py-3">{n.nome}</td>
                    <td className="px-4 py-3">{n.percentual}%</td>
                    <td className="px-4 py-3">{n.clientesMinimos}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditando(n)}
                          className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-foreground/5"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => excluir(n.id, n.nome)}
                          className="rounded-md border border-red-500/30 px-2.5 py-1 text-xs font-medium text-red-500 hover:bg-red-500/10"
                        >
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      {novoAberto ? (
        <NivelDrawer
          title="Novo nível"
          initial={{
            nivel: String(niveis.length + 1),
            nome: "",
            percentual: "10",
            clientesMinimos: "0",
          }}
          onClose={() => setNovoAberto(false)}
          onSubmit={async (dados) => {
            const ok = await executar(
              "/api/admin/afiliados/niveis",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  nivel: Number(dados.nivel),
                  nome: dados.nome,
                  percentual: Number(dados.percentual),
                  clientesMinimos: Number(dados.clientesMinimos),
                }),
              },
              "Nível criado.",
            );
            if (ok) setNovoAberto(false);
          }}
          incluirNivel
        />
      ) : null}

      {editando ? (
        <NivelDrawer
          title={`Editar nível ${editando.nivel}`}
          initial={{
            nivel: String(editando.nivel),
            nome: editando.nome,
            percentual: editando.percentual,
            clientesMinimos: String(editando.clientesMinimos),
          }}
          onClose={() => setEditando(null)}
          onSubmit={async (dados) => {
            const ok = await executar(
              `/api/admin/afiliados/niveis/${editando.id}`,
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  nome: dados.nome,
                  percentual: Number(dados.percentual),
                  clientesMinimos: Number(dados.clientesMinimos),
                }),
              },
              "Nível atualizado.",
            );
            if (ok) setEditando(null);
          }}
        />
      ) : null}
    </div>
  );
}

type FormValues = {
  nivel: string;
  nome: string;
  percentual: string;
  clientesMinimos: string;
};

function NivelDrawer({
  title,
  initial,
  onClose,
  onSubmit,
  incluirNivel = false,
}: {
  title: string;
  initial: FormValues;
  onClose: () => void;
  onSubmit: (values: FormValues) => Promise<void>;
  incluirNivel?: boolean;
}) {
  const [form, setForm] = useState<FormValues>(initial);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-end bg-black/60"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-labelledby="nivel-drawer-title"
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 id="nivel-drawer-title" className="font-semibold text-foreground">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-full p-1 text-muted hover:bg-foreground/10 hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSalvando(true);
            try {
              await onSubmit(form);
            } finally {
              setSalvando(false);
            }
          }}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {incluirNivel ? (
              <label className="block text-sm text-muted">
                Número do nível
                <input
                  required
                  type="number"
                  min={1}
                  value={form.nivel}
                  onChange={(e) => setForm({ ...form, nivel: e.target.value })}
                  className={`mt-1 ${inputCls}`}
                />
              </label>
            ) : null}
            <label className="block text-sm text-muted">
              Nome
              <input
                required
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                placeholder="Ouro"
                className={`mt-1 ${inputCls}`}
              />
            </label>
            <label className="block text-sm text-muted">
              Comissão (%)
              <input
                required
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={form.percentual}
                onChange={(e) =>
                  setForm({ ...form, percentual: e.target.value })
                }
                className={`mt-1 ${inputCls}`}
              />
            </label>
            <label className="block text-sm text-muted">
              Clientes mínimos
              <input
                required
                type="number"
                min={0}
                value={form.clientesMinimos}
                onChange={(e) =>
                  setForm({ ...form, clientesMinimos: e.target.value })
                }
                className={`mt-1 ${inputCls}`}
              />
            </label>
          </div>

          <footer className="flex gap-3 border-t border-border p-5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-border py-2.5 text-sm text-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="flex-1 rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {salvando ? "Salvando…" : "Salvar"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
