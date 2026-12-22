"use client";

import { useState, useTransition } from "react";

import { alternarRecurso } from "@/actions/admin/recursos";
import { cn } from "@/lib/cn";
import { MARCA } from "@/marca";

export function RecursoChave({ id, nome, ligado }: { id: string; nome: string; ligado: boolean }) {
  const [valor, setValor] = useState(ligado);
  const [erro, setErro] = useState("");
  const [salvando, iniciar] = useTransition();

  return (
    <div className="flex items-center gap-3">
      {erro ? <span className="text-xs text-red-500">{erro}</span> : null}
      <button
        type="button"
        role="switch"
        aria-checked={valor}
        aria-label={`${valor ? "Desligar" : "Ligar"} ${nome}`}
        disabled={salvando}
        onClick={() => {
          const novo = !valor;
          setValor(novo);
          setErro("");
          iniciar(async () => {
            try {
              await alternarRecurso(id, novo);
            } catch {
              setValor(!novo);
              setErro("Não salvou. Tente de novo.");
            }
          });
        }}
        className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60", valor ? "" : "bg-border")}
        style={valor ? { background: MARCA.cor } : undefined}
      >
        <span className={cn("absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform", valor && "translate-x-5")} />
      </button>
    </div>
  );
}
