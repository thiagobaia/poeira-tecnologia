"use client";

import { Switch } from "@/components/ui/switch";
import type { FerramentaDownloadItem } from "@/lib/validations/ferramenta";
import { Plus, Trash2 } from "lucide-react";

type Props = {
  downloads: FerramentaDownloadItem[];
  onAdicionar: () => void;
  onAtualizar: (idx: number, patch: Partial<FerramentaDownloadItem>) => void;
  onRemover: (idx: number) => void;
};

function tipoSelect(tipo: string | undefined): "arquivo" | "externo" {
  return tipo === "externo" ? "externo" : "arquivo";
}

export function FerramentaFormDownloads({
  downloads,
  onAdicionar,
  onAtualizar,
  onRemover,
}: Props) {
  function removerComConfirmacao(idx: number, label: string) {
    const nome = label.trim() || `download ${idx + 1}`;
    if (!window.confirm(`Remover “${nome}”?`)) return;
    onRemover(idx);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Adicione links de download extras — APK, PDF, material complementar,
        etc. As versões da ferramenta continuam sendo publicadas na aba{" "}
        <strong>Versões</strong>. Marque <strong>Download gratuito</strong> para
        liberar um arquivo de amostra sem exigir compra.
      </p>

      {downloads.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted">Nenhum download extra cadastrado.</p>
          <button
            type="button"
            onClick={onAdicionar}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#1F5C3F] px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Adicionar download
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {downloads.map((d, i) => (
            <div
              key={i}
              className="rounded-xl border border-border bg-background p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-foreground">
                  Download {i + 1}
                </p>
                <button
                  type="button"
                  onClick={() => removerComConfirmacao(i, d.label)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-sm text-red-500"
                  aria-label="Remover download"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    Nome
                  </label>
                  <input
                    value={d.label}
                    onChange={(e) => onAtualizar(i, { label: e.target.value })}
                    placeholder="Ex.: APK versão 1.0"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">
                    URL
                  </label>
                  <input
                    value={d.url}
                    onChange={(e) => onAtualizar(i, { url: e.target.value })}
                    placeholder="https://…"
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      Tipo
                    </label>
                    <select
                      value={tipoSelect(d.tipo)}
                      onChange={(e) => onAtualizar(i, { tipo: e.target.value })}
                      className="rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    >
                      <option value="arquivo">Arquivo</option>
                      <option value="externo">Link externo</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-foreground">
                    <Switch
                      checked={Boolean(d.gratuito)}
                      onCheckedChange={(checked) =>
                        onAtualizar(i, { gratuito: checked })
                      }
                      aria-label="Download gratuito"
                    />
                    Download gratuito
                  </label>
                </div>
                <p className="text-xs text-muted">
                  {d.gratuito
                    ? "Qualquer pessoa pode baixar este arquivo, mesmo sem comprar a ferramenta."
                    : "Só quem comprou a ferramenta consegue acessar este arquivo."}
                </p>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={onAdicionar}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border px-4 py-3 text-sm font-semibold text-foreground hover:border-[#1F5C3F]/50"
          >
            <Plus className="h-4 w-4" />
            Adicionar download
          </button>
        </div>
      )}
    </div>
  );
}
