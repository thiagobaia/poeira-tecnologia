"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { cn } from "@/lib/cn";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

export type MaterialAdminItem = {
  id: string;
  titulo: string;
  descricao: string | null;
  tipo: string;
  texto: string | null;
  url: string | null;
  ativo: boolean;
  ordem: number;
  criadoEm: string;
};

const TIPO_LABEL: Record<string, string> = {
  IMAGEM: "Imagem",
  TEXTO: "Texto",
  LINK: "Link",
  ARQUIVO: "Arquivo",
};

export function AdminAfiliadosMateriais({
  materiais,
}: {
  materiais: MaterialAdminItem[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busca, setBusca] = useState("");
  const [statusFiltro, setStatusFiltro] = useState<"todos" | "ativo" | "oculto">(
    "todos",
  );
  const [drawerAberto, setDrawerAberto] = useState(false);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return materiais.filter((m) => {
      if (statusFiltro === "ativo" && !m.ativo) return false;
      if (statusFiltro === "oculto" && m.ativo) return false;
      if (!termo) return true;
      const campos = `${m.titulo} ${m.descricao ?? ""} ${m.tipo}`.toLowerCase();
      return campos.includes(termo);
    });
  }, [materiais, busca, statusFiltro]);

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/afiliados/materiais/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      toast.error(data.error ?? "Erro.");
      return;
    }
    toast.success(data.message ?? "Atualizado.");
    startTransition(() => router.refresh());
  }

  async function excluir(id: string, tituloItem: string) {
    if (!confirm(`Excluir "${tituloItem}"?`)) return;
    const res = await fetch(`/api/admin/afiliados/materiais/${id}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      toast.error(data.error ?? "Erro.");
      return;
    }
    toast.success(data.message ?? "Excluído.");
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar material por título, descrição ou tipo…"
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
          />
        </div>
        <select
          value={statusFiltro}
          onChange={(e) =>
            setStatusFiltro(e.target.value as "todos" | "ativo" | "oculto")
          }
          aria-label="Status"
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
        >
          <option value="todos">Status: todos</option>
          <option value="ativo">Publicados</option>
          <option value="oculto">Ocultos</option>
        </select>
        <button
          type="button"
          onClick={() => setDrawerAberto(true)}
          className="ml-auto rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          Novo material
        </button>
      </div>

      {filtrados.length === 0 ? (
        <AdminCard static className="p-8 text-center text-sm text-muted">
          {materiais.length === 0
            ? "Nenhum material publicado ainda. Clique em \"Novo material\" para começar."
            : "Nenhum material com esses filtros."}
        </AdminCard>
      ) : (
        <div className="space-y-3">
          {filtrados.map((m) => (
            <div
              key={m.id}
              className="admin-card admin-card--static flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div>
                <p className="font-semibold text-foreground">{m.titulo}</p>
                <p className="mt-1 text-sm text-muted">
                  {TIPO_LABEL[m.tipo] ?? m.tipo}
                  {m.descricao ? ` · ${m.descricao}` : ""}
                  {m.ativo ? "" : " · oculto"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => patch(m.id, { ativo: !m.ativo })}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  {m.ativo ? "Ocultar" : "Publicar"}
                </button>
                <button
                  type="button"
                  onClick={() => excluir(m.id, m.titulo)}
                  className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-500"
                >
                  Excluir
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {drawerAberto ? (
        <NovoMaterialDrawer
          onClose={() => setDrawerAberto(false)}
          onCreated={() => {
            setDrawerAberto(false);
            startTransition(() => router.refresh());
          }}
          pending={pending}
        />
      ) : null}
    </div>
  );
}

function NovoMaterialDrawer({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
  pending: boolean;
}) {
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState("IMAGEM");
  const [texto, setTexto] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onEsc);
    return () => document.removeEventListener("keydown", onEsc);
  }, [onClose]);

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent";

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    const fd = new FormData();
    fd.set("titulo", titulo);
    fd.set("descricao", descricao);
    fd.set("tipo", tipo);
    fd.set("texto", texto);
    fd.set("url", url);
    if (file) fd.set("file", file);

    const res = await fetch("/api/admin/afiliados/materiais", {
      method: "POST",
      body: fd,
    });
    const data = (await res.json()) as { error?: string; message?: string };
    setEnviando(false);
    if (!res.ok) {
      toast.error(data.error ?? "Erro ao publicar.");
      return;
    }
    toast.success(data.message ?? "Material publicado.");
    onCreated();
  }

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-stretch justify-end bg-black/60",
      )}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-labelledby="novo-material-title"
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3
            id="novo-material-title"
            className="font-semibold text-foreground"
          >
            Novo material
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
          onSubmit={criar}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-muted">
                Título
                <input
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className={`mt-1 ${inputCls}`}
                />
              </label>
              <label className="text-sm text-muted">
                Tipo
                <select
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value)}
                  className={`mt-1 ${inputCls}`}
                >
                  <option value="IMAGEM">Imagem / banner</option>
                  <option value="TEXTO">Texto pronto</option>
                  <option value="LINK">Link externo</option>
                  <option value="ARQUIVO">Arquivo</option>
                </select>
              </label>
            </div>
            <label className="block text-sm text-muted">
              Descrição (opcional)
              <input
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className={`mt-1 ${inputCls}`}
              />
            </label>
            {tipo === "TEXTO" ? (
              <label className="block text-sm text-muted">
                Texto
                <textarea
                  required
                  rows={5}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  className={`mt-1 ${inputCls}`}
                />
              </label>
            ) : (
              <>
                <label className="block text-sm text-muted">
                  Arquivo
                  <input
                    type="file"
                    accept={tipo === "IMAGEM" ? "image/*" : undefined}
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="mt-1 block text-sm"
                  />
                </label>
                <label className="block text-sm text-muted">
                  Ou link externo
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://"
                    className={`mt-1 ${inputCls}`}
                  />
                </label>
              </>
            )}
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
              disabled={enviando}
              className="flex-1 rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {enviando ? "Publicando…" : "Publicar material"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
