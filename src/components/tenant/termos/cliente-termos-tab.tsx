"use client";

import {
  listarTemplatesTermo,
  listarTermosCliente,
  previewTermoCliente,
  registrarAceiteTermo,
} from "@/actions/tenant/termos";
import { AssinaturaCanvas } from "@/components/tenant/termos/assinatura-canvas";
import { Button } from "@/components/ui/button";
import { PANEL_SELECT_CLASS } from "@/components/ui/panel-input";
import { formatarDataHora } from "@/lib/format";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

type TermoAceiteItem = {
  id: string;
  titulo: string;
  conteudo: string;
  aceito: boolean;
  assinaturaBase64: string | null;
  aceitoEm: string;
};

export function ClienteTermosTab({
  tenantSlug,
  clienteId,
}: {
  tenantSlug: string;
  clienteId: string;
}) {
  const [aceites, setAceites] = useState<TermoAceiteItem[]>([]);
  const [templates, setTemplates] = useState<Array<{ id: string; titulo: string }>>(
    [],
  );
  const [modo, setModo] = useState<"lista" | "solicitar" | "ver">("lista");
  const [selecionado, setSelecionado] = useState<TermoAceiteItem | null>(null);
  const [termoId, setTermoId] = useState("");
  const [preview, setPreview] = useState<{ titulo: string; conteudo: string } | null>(
    null,
  );
  const [assinatura, setAssinatura] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [pending, startTransition] = useTransition();

  const carregar = useCallback(async () => {
    setCarregando(true);
    const [lista, todos] = await Promise.all([
      listarTermosCliente(tenantSlug, clienteId),
      listarTemplatesTermo(tenantSlug),
    ]);
    setAceites(lista);
    const ativos = todos.filter((item) => item.ativo);
    setTemplates(ativos.map((item) => ({ id: item.id, titulo: item.titulo })));
    setTermoId(ativos[0]?.id ?? "");
    setCarregando(false);
  }, [clienteId, tenantSlug]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  useEffect(() => {
    if (modo !== "solicitar" || !termoId) {
      setPreview(null);
      return;
    }
    void previewTermoCliente(tenantSlug, termoId, clienteId).then(setPreview);
  }, [clienteId, modo, tenantSlug, termoId]);

  if (carregando) {
    return <p className="cartao cartao-apoio px-5 py-12 text-center text-[15px]">Carregando…</p>;
  }

  if (modo === "solicitar") {
    return (
      <div className="cartao config-corpo space-y-5 p-6 sm:p-7">
        <label className="block space-y-1.5">
          <span className="text-sm">Termo</span>
          <select
            value={termoId}
            onChange={(event) => {
              setTermoId(event.target.value);
              setAssinatura(null);
            }}
            className={PANEL_SELECT_CLASS}
          >
            {templates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.titulo}
              </option>
            ))}
          </select>
        </label>

        {preview ? (
          <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-[20px] bg-[var(--trilho)] p-5 text-[15px] leading-relaxed">
            {preview.conteudo}
          </div>
        ) : null}

        <div className="space-y-2">
          <p className="text-sm font-medium">Assine com o dedo ou o mouse</p>
          <AssinaturaCanvas onChange={setAssinatura} />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setModo("lista")}>
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={pending || !assinatura || !termoId}
            onClick={() => {
              if (!assinatura) {
                toast.error("Peça ao cliente para assinar o termo.");
                return;
              }
              startTransition(async () => {
                const result = await registrarAceiteTermo(tenantSlug, {
                  clienteId,
                  termoId,
                  assinaturaBase64: assinatura,
                });
                if (!result.success) {
                  toast.error(result.message);
                  return;
                }
                toast.success(result.message);
                setModo("lista");
                await carregar();
              });
            }}
          >
            {pending ? "Salvando…" : "Confirmar"}
          </Button>
        </div>
      </div>
    );
  }

  if (modo === "ver" && selecionado) {
    return (
      <div className="cartao space-y-5 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-medium">{selecionado.titulo}</p>
            <p className="text-sm text-muted">
              Assinado em {formatarDataHora(selecionado.aceitoEm)}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => setModo("lista")}>
            Voltar
          </Button>
        </div>
        <div className="whitespace-pre-wrap rounded-[20px] bg-[var(--trilho)] p-5 text-[15px] leading-relaxed">
          {selecionado.conteudo}
        </div>
        {selecionado.assinaturaBase64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={selecionado.assinaturaBase64}
            alt="Assinatura do cliente"
            className="h-28 w-full rounded-[20px] bg-white object-contain"
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="cartao p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[17px] font-medium tracking-[-0.015em]">Termos</h3>
        <Button type="button" size="sm" onClick={() => setModo("solicitar")}>
          Pegar assinatura
        </Button>
      </div>

      {aceites.length === 0 ? (
        <p className="cartao-apoio py-10 text-center text-[15px]">Nenhum termo assinado ainda.</p>
      ) : (
        <ul className="mt-3">
          {aceites.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setSelecionado(item);
                  setModo("ver");
                }}
                className="linha-folha -mx-3 block w-[calc(100%+1.5rem)] rounded-2xl px-3 py-2.5 text-left"
              >
                <p className="text-[15px] font-medium">{item.titulo}</p>
                <p className="text-sm text-muted">
                  {item.aceito ? "Assinado" : "Pendente"} · {formatarDataHora(item.aceitoEm)}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
