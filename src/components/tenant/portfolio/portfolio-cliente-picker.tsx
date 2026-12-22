"use client";

import { buscarClientes } from "@/actions/tenant/agenda";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { useEffect, useState } from "react";

type ClienteOpcao = { id: string; nome: string; telefone: string };

type PortfolioClientePickerProps = {
  tenantSlug: string;
  value: string;
  labelExibicao?: string;
  onChange: (id: string, nome?: string) => void;
};

export function PortfolioClientePicker({
  tenantSlug,
  value,
  labelExibicao,
  onChange,
}: PortfolioClientePickerProps) {
  const [busca, setBusca] = useState(labelExibicao ?? "");
  const [resultados, setResultados] = useState<ClienteOpcao[]>([]);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (labelExibicao) setBusca(labelExibicao);
  }, [labelExibicao]);

  useEffect(() => {
    const termo = busca.trim();
    if (termo.length < 2) {
      setResultados([]);
      return;
    }
    const timer = setTimeout(() => {
      void buscarClientes(tenantSlug, termo).then(setResultados);
    }, 250);
    return () => clearTimeout(timer);
  }, [busca, tenantSlug]);

  return (
    <div className="space-y-2">
      <label htmlFor="portfolio-cliente" className="block text-sm font-medium tracking-wide text-concreto">
        Cliente <span className="font-normal text-aco">(opcional)</span>
      </label>
      <input
        id="portfolio-cliente"
        value={busca}
        onChange={(event) => {
          setBusca(event.target.value);
          setAberto(true);
          if (value) onChange("");
        }}
        onFocus={() => setAberto(true)}
        placeholder="Buscar por nome ou telefone"
        className={PANEL_INPUT_CLASS}
        autoComplete="off"
      />
      {aberto && resultados.length > 0 ? (
        <ul className="max-h-40 overflow-y-auto rounded-xl border border-border bg-surface">
          {resultados.map((cliente) => (
            <li key={cliente.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-luz-servico/10"
                onClick={() => {
                  onChange(cliente.id, cliente.nome);
                  setBusca(cliente.nome);
                  setAberto(false);
                }}
              >
                <span className="font-medium text-foreground">{cliente.nome}</span>
                <span className="ml-2 text-aco">{cliente.telefone}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {value ? (
        <button
          type="button"
          className="text-xs text-aco underline underline-offset-2"
          onClick={() => {
            onChange("");
            setBusca("");
          }}
        >
          Remover cliente
        </button>
      ) : null}
    </div>
  );
}
