"use client";

import { excluirVersaoFerramenta } from "@/actions/admin/ferramenta-versoes";
import {
  FerramentaVersaoEditor,
  type VersaoItem,
} from "@/components/admin/ferramenta-versao-editor";
import { Button } from "@/components/ui/button";
import { formatarDataHora } from "@/lib/format";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";

type Modo = { tipo: "lista" } | { tipo: "nova" } | { tipo: "editar"; versao: VersaoItem };

export function FerramentaVersoesForm({
  ferramentaId,
  versoes,
}: {
  ferramentaId: string;
  versoes: VersaoItem[];
}) {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>({ tipo: "lista" });
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  const voltarLista = useCallback(() => {
    setModo({ tipo: "lista" });
    router.refresh();
  }, [router]);

  async function excluir(v: VersaoItem) {
    if (!window.confirm(`Excluir a versão v${v.versao}? Esta ação não pode ser desfeita.`)) {
      return;
    }
    setExcluindoId(v.id);
    try {
      const result = await excluirVersaoFerramenta({
        id: v.id,
        ferramentaId,
      });
      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }
      toast.error(result.message);
    } finally {
      setExcluindoId(null);
    }
  }

  if (modo.tipo !== "lista") {
    return (
      <div className="space-y-4">
        <h3 className="text-[15px] font-semibold">
          {modo.tipo === "editar"
            ? `Editar versão v${modo.versao.versao}`
            : "Nova versão"}
        </h3>
        <FerramentaVersaoEditor
          key={modo.tipo === "editar" ? modo.versao.id : "nova"}
          ferramentaId={ferramentaId}
          versao={modo.tipo === "editar" ? modo.versao : undefined}
          onCancel={() => setModo({ tipo: "lista" })}
          onSuccess={voltarLista}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">Versões publicadas</h3>
        {versoes.length > 0 ? (
          <Button type="button" onClick={() => setModo({ tipo: "nova" })}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nova versão
          </Button>
        ) : null}
      </div>

      {versoes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center">
          <p className="text-[15px] text-muted">Nenhuma versão publicada</p>
          <Button
            type="button"
            className="mt-4"
            onClick={() => setModo({ tipo: "nova" })}
          >
            Publicar primeira versão
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {versoes.map((v, i) => (
            <li
              key={v.id}
              className="rounded-xl border border-border bg-surface px-4 py-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
                    v{v.versao}
                    {i === 0 ? (
                      <span className="rounded-full bg-[#1F5C3F]/15 px-2 py-0.5 text-xs font-semibold text-[#1F5C3F]">
                        Atual
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">
                    {formatarDataHora(v.criadoEm)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModo({ tipo: "editar", versao: v })}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    type="button"
                    disabled={excluindoId === v.id}
                    onClick={() => excluir(v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-sm font-medium text-red-500 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir
                  </button>
                </div>
              </div>
              {v.changelog ? (
                <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-[15px] text-muted">
                  {v.changelog}
                </p>
              ) : null}
              {v.linkDownload ? (
                <a
                  href={v.linkDownload}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block truncate text-sm text-[#1F5C3F] underline"
                >
                  {v.linkDownload}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
