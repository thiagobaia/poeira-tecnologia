"use client";

import { formatarData } from "@/lib/format";
import { useState } from "react";

const LIMITE = 3;

export type VersaoPublica = {
  id: string;
  versao: string;
  changelog: string | null;
  criadoEm: string;
};

export function FerramentaChangelog({ versoes }: { versoes: VersaoPublica[] }) {
  const [aberto, setAberto] = useState(false);
  if (versoes.length === 0) return null;

  const muitas = versoes.length > LIMITE;
  const visiveis = aberto || !muitas ? versoes : versoes.slice(0, LIMITE);

  return (
    <section className="mt-10">
      <h2 className="font-display text-[20px] font-bold text-foreground">
        Histórico de versões
      </h2>
      <ul className="mt-4 space-y-3">
        {visiveis.map((v) => (
          <li key={v.id} className="rounded-xl border border-border bg-surface p-4">
            <p className="text-[15px] font-bold text-foreground">
              v{v.versao} · {formatarData(v.criadoEm)}
            </p>
            {v.changelog ? (
              <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-muted">
                {v.changelog}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      {muitas ? (
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          className="mt-3 text-[15px] font-semibold text-[var(--ember)]"
        >
          {aberto ? "Ver menos" : `Ver histórico completo (${versoes.length})`}
        </button>
      ) : null}
    </section>
  );
}
