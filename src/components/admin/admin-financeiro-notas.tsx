"use client";

import { AdminCard } from "@/components/admin/admin-page-shell";
import { formatarDataHora } from "@/lib/format";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const TIPO_LABEL: Record<string, string> = {
  SUBSCRIPTION: "Assinatura",
  FERRAMENTA: "Ferramenta",
  SERVICO: "Serviço",
};

export type NotaAdmin = {
  id: string;
  transacaoTipo: string;
  transacaoId: string;
  numero: string | null;
  arquivo: string;
  criadoEm: string;
  clienteNome: string;
  clienteEmail: string;
};

type Props = {
  notas: NotaAdmin[];
  inicio: string;
  fim: string;
};

export function AdminFinanceiroNotas({ notas, inicio, fim }: Props) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState<string>("todos");
  const [drawerAberto, setDrawerAberto] = useState(false);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return notas.filter((n) => {
      if (tipoFiltro !== "todos" && n.transacaoTipo !== tipoFiltro) return false;
      if (!termo) return true;
      const campos = `${n.clienteNome} ${n.clienteEmail} ${n.numero ?? ""} ${n.transacaoId}`.toLowerCase();
      return campos.includes(termo);
    });
  }, [notas, busca, tipoFiltro]);

  return (
    <div className="space-y-4">
      <AdminCard static className="p-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const de = (form.elements.namedItem("inicio") as HTMLInputElement).value;
            const ate = (form.elements.namedItem("fim") as HTMLInputElement).value;
            router.push(
              `/admin/financeiro/notas?inicio=${encodeURIComponent(de)}&fim=${encodeURIComponent(ate)}`,
            );
          }}
        >
          <label className="text-[15px]">
            <span className="mb-1 block font-medium">De</span>
            <input
              name="inicio"
              type="date"
              defaultValue={inicio}
              className="rounded-xl border border-border bg-surface px-3 py-2.5 text-[15px]"
            />
          </label>
          <label className="text-[15px]">
            <span className="mb-1 block font-medium">Até</span>
            <input
              name="fim"
              type="date"
              defaultValue={fim}
              className="rounded-xl border border-border bg-surface px-3 py-2.5 text-[15px]"
            />
          </label>
          <button
            type="submit"
            className="rounded-xl bg-[#1F5C3F] px-4 py-2.5 text-[15px] font-medium text-white"
          >
            Filtrar período
          </button>
          <div className="ml-auto">
            <button
              type="button"
              onClick={() => setDrawerAberto(true)}
              className="rounded-xl bg-accent px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-accent-hover"
            >
              Anexar NF
            </button>
          </div>
        </form>
      </AdminCard>

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[220px] flex-1">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por cliente, e-mail, número ou ID da transação…"
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
          />
        </div>
        <select
          value={tipoFiltro}
          onChange={(e) => setTipoFiltro(e.target.value)}
          aria-label="Tipo"
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
        >
          <option value="todos">Tipo: todos</option>
          <option value="SUBSCRIPTION">Assinatura</option>
          <option value="FERRAMENTA">Ferramenta</option>
          <option value="SERVICO">Serviço</option>
        </select>
      </div>

      <AdminCard static className="overflow-x-auto p-0">
        {filtradas.length === 0 ? (
          <p className="p-5 text-[15px] text-muted">
            {notas.length === 0
              ? "Nenhuma nota no período."
              : "Nenhum resultado com esses filtros."}
          </p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-[15px]">
            <thead>
              <tr className="border-b border-border text-muted">
                <th className="px-3 py-3 font-medium">Data</th>
                <th className="px-3 py-3 font-medium">Cliente</th>
                <th className="px-3 py-3 font-medium">Tipo</th>
                <th className="px-3 py-3 font-medium">Número</th>
                <th className="px-3 py-3 font-medium">Arquivo</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.map((n) => (
                <tr key={n.id} className="border-b border-border/70">
                  <td className="px-3 py-3">{formatarDataHora(n.criadoEm)}</td>
                  <td className="px-3 py-3">
                    <p className="font-medium">{n.clienteNome}</p>
                    <p className="text-sm text-muted">{n.clienteEmail}</p>
                  </td>
                  <td className="px-3 py-3">
                    {TIPO_LABEL[n.transacaoTipo] ?? n.transacaoTipo}
                  </td>
                  <td className="px-3 py-3">{n.numero ?? "—"}</td>
                  <td className="px-3 py-3">
                    <a
                      href={n.arquivo}
                      className="text-[#1F5C3F] underline"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Baixar PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>

      {drawerAberto ? (
        <AnexarNfDrawer
          onClose={() => setDrawerAberto(false)}
          onSuccess={() => {
            setDrawerAberto(false);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function AnexarNfDrawer({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [enviando, setEnviando] = useState(false);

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
        aria-labelledby="anexar-nf-title"
        className="flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-border px-5 py-4">
          <h3 id="anexar-nf-title" className="font-semibold text-foreground">
            Anexar nota fiscal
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
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fileInput = form.elements.namedItem("arquivo") as HTMLInputElement;
            const file = fileInput.files?.[0];
            if (!file) {
              toast.error("Selecione o PDF da NF.");
              return;
            }
            const body = new FormData();
            body.set("arquivo", file);
            body.set(
              "transacaoTipo",
              (form.elements.namedItem("transacaoTipo") as HTMLSelectElement).value,
            );
            body.set(
              "transacaoId",
              (form.elements.namedItem("transacaoId") as HTMLInputElement).value.trim(),
            );
            body.set(
              "accountId",
              (form.elements.namedItem("accountId") as HTMLInputElement).value.trim(),
            );
            const numero = (form.elements.namedItem("numero") as HTMLInputElement).value.trim();
            if (numero) body.set("numero", numero);
            setEnviando(true);
            void (async () => {
              try {
                const res = await fetch("/api/admin/financeiro/notas", {
                  method: "POST",
                  body,
                });
                const data = (await res.json()) as { error?: string };
                if (!res.ok) {
                  toast.error(data.error ?? "Não foi possível salvar a NF.");
                  return;
                }
                toast.success("Nota fiscal anexada.");
                onSuccess();
              } catch {
                toast.error("Falha no upload.");
              } finally {
                setEnviando(false);
              }
            })();
          }}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-3 overflow-y-auto p-5 text-[15px]">
            <p className="rounded-xl border border-border bg-background p-3 text-sm text-muted">
              Vincule o PDF da NF a uma transação existente (assinatura,
              ferramenta ou serviço). O cliente baixa direto no painel dele.
            </p>
            <label className="block">
              <span className="mb-1 block font-medium">Tipo</span>
              <select
                name="transacaoTipo"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              >
                <option value="SUBSCRIPTION">Assinatura (tentativa)</option>
                <option value="FERRAMENTA">Ferramenta</option>
                <option value="SERVICO">Serviço</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">ID da transação</span>
              <input
                name="transacaoId"
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">ID da conta</span>
              <input
                name="accountId"
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">Número da NF</span>
              <input
                name="numero"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium">PDF</span>
              <input
                name="arquivo"
                type="file"
                accept="application/pdf"
                required
                className="w-full text-[15px]"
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
              disabled={enviando}
              className="flex-1 rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {enviando ? "Enviando…" : "Anexar NF"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
