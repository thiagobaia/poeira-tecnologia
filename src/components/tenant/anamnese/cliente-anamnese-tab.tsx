"use client";

import {
  listarAnamnesesCliente,
  listarTemplatesAnamnese,
} from "@/actions/tenant/anamnese";
import { AnamneseFormulario } from "@/components/tenant/anamnese/anamnese-formulario";
import { AnamnesePerguntaCampo } from "@/components/tenant/anamnese/anamnese-pergunta-campo";
import { Button } from "@/components/ui/button";
import {
  agruparPerguntasPorCategoria,
  labelCategoriaAnamnese,
  type PerguntaAnamnese,
  type RespostasAnamneseMap,
} from "@/lib/anamnese-tipos";
import { formatarDataHora } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";

type HistoricoItem = {
  id: string;
  templateNome: string;
  observacoes: string | null;
  preenchidoEm: string;
  perguntas: PerguntaAnamnese[];
  respostas: RespostasAnamneseMap;
};

export function ClienteAnamneseTab({
  tenantSlug,
  clienteId,
}: {
  tenantSlug: string;
  clienteId: string;
}) {
  const [historico, setHistorico] = useState<HistoricoItem[]>([]);
  const [templates, setTemplates] = useState<
    Array<{ id: string; nome: string; perguntas: PerguntaAnamnese[] }>
  >([]);
  const [modo, setModo] = useState<"lista" | "nova" | "ver">("lista");
  const [selecionada, setSelecionada] = useState<HistoricoItem | null>(null);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const [respostas, todosTemplates] = await Promise.all([
      listarAnamnesesCliente(tenantSlug, clienteId),
      listarTemplatesAnamnese(tenantSlug),
    ]);
    setHistorico(respostas);
    setTemplates(
      todosTemplates
        .filter((item) => item.ativo)
        .map((item) => ({
          id: item.id,
          nome: item.nome,
          perguntas: item.perguntas,
        })),
    );
    setCarregando(false);
  }, [clienteId, tenantSlug]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  if (carregando) {
    return <p className="cartao cartao-apoio px-5 py-12 text-center text-[15px]">Carregando…</p>;
  }

  if (modo === "nova") {
    return (
      <AnamneseFormulario
        tenantSlug={tenantSlug}
        clienteId={clienteId}
        templates={templates}
        onCancel={() => setModo("lista")}
        onSaved={async () => {
          setModo("lista");
          await carregar();
        }}
      />
    );
  }

  if (modo === "ver" && selecionada) {
    const grupos = agruparPerguntasPorCategoria(selecionada.perguntas);
    return (
      <div className="cartao space-y-6 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[17px] font-medium">{selecionada.templateNome}</p>
            <p className="text-sm text-muted">
              {formatarDataHora(selecionada.preenchidoEm)}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => setModo("lista")}>
            Voltar
          </Button>
        </div>
        {grupos.map((grupo) => (
          <section key={grupo.categoria} className="space-y-3">
            <h4 className="text-[17px] font-medium tracking-[-0.015em]">
              {labelCategoriaAnamnese(grupo.categoria)}
            </h4>
            {grupo.perguntas.map((pergunta) => (
              <AnamnesePerguntaCampo
                key={pergunta.id}
                pergunta={pergunta}
                valor={selecionada.respostas[pergunta.id]}
                somenteLeitura
              />
            ))}
          </section>
        ))}
        {selecionada.observacoes ? (
          <p className="text-sm text-muted">
            Observações: {selecionada.observacoes}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="cartao p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[17px] font-medium tracking-[-0.015em]">Anamnese</h3>
        <Button type="button" size="sm" onClick={() => setModo("nova")}>
          Nova anamnese
        </Button>
      </div>

      {historico.length === 0 ? (
        <p className="cartao-apoio py-10 text-center text-[15px]">Ainda não foi preenchida.</p>
      ) : (
        <ul className="mt-3">
          {historico.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setSelecionada(item);
                  setModo("ver");
                }}
                className="linha-folha -mx-3 block w-[calc(100%+1.5rem)] rounded-2xl px-3 py-2.5 text-left"
              >
                <p className="text-[15px] font-medium">{item.templateNome}</p>
                <p className="text-sm text-muted">
                  {formatarDataHora(item.preenchidoEm)}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
