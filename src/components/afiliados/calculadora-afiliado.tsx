"use client";

import { formatarMoeda } from "@/lib/format";
import { useId, useState } from "react";

export type NivelCalculadora = {
  nome: string;
  percentual: number;
  clientesMinimos: number;
};

/** Nível alcançado com N clientes ativos (o maior mínimo que N cobre). */
function nivelPara(niveis: NivelCalculadora[], clientes: number): NivelCalculadora | null {
  let atual: NivelCalculadora | null = null;
  for (const n of niveis) {
    if (clientes >= Math.max(1, n.clientesMinimos)) atual = n;
  }
  return atual ?? niveis[0] ?? null;
}

/** Simulador: quantos negócios ativos você indica → quanto entra por mês. */
export function CalculadoraAfiliado({
  niveis,
  plano,
}: {
  niveis: NivelCalculadora[];
  plano: { nome: string; preco: number };
}) {
  const id = useId();
  const [clientes, setClientes] = useState(10);
  const ordenados = [...niveis].sort((a, b) => a.clientesMinimos - b.clientesMinimos);
  const nivel = nivelPara(ordenados, clientes);
  const pct = nivel?.percentual ?? 0;
  const mensal = (clientes * plano.preco * pct) / 100;

  return (
    <div className="pp-calc">
      <label htmlFor={id} className="pp-calc__rotulo">
        Negócios ativos que você indicou: <strong>{clientes}</strong>
      </label>
      <input
        id={id}
        type="range"
        min={1}
        max={60}
        step={1}
        value={clientes}
        onChange={(e) => setClientes(Number(e.target.value))}
        className="pp-calc__slider"
      />
      <div className="pp-calc__resultado" aria-live="polite">
        <div>
          <p className="pp-calc__valor">{formatarMoeda(mensal)}</p>
          <p className="pp-muted">por mês, todo mês</p>
        </div>
        <div>
          <p className="pp-calc__valor pp-calc__valor--menor">{formatarMoeda(mensal * 12)}</p>
          <p className="pp-muted">em 12 meses</p>
        </div>
        <div>
          <p className="pp-calc__valor pp-calc__valor--menor">
            {nivel?.nome ?? "—"} · {pct.toLocaleString("pt-BR")}%
          </p>
          <p className="pp-muted">seu nível de comissão</p>
        </div>
      </div>
      <p className="pp-muted" style={{ fontSize: "0.9375rem" }}>
        Simulação com todos no plano {plano.nome} ({formatarMoeda(plano.preco)}/mês). O valor real
        depende do plano que cada negócio assina e de ele continuar ativo.
      </p>
    </div>
  );
}
