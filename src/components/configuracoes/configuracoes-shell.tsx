"use client";

import { cn } from "@/lib/cn";
import { useEffect, useState, type ReactNode } from "react";
import { AbaConta } from "./aba-conta";
import { AbaFaturamento } from "./aba-faturamento";
import { AbaSeguranca } from "./aba-seguranca";
import { AbaZonaPerigo } from "./aba-zona-perigo";
import type {
  ConfigAbaId,
  DadosPessoaisConfigUi,
  PerfilUsuarioConfigUi,
} from "./types";

const TODAS_ABAS: { id: ConfigAbaId; label: string }[] = [
  { id: "conta", label: "Conta" },
  { id: "faturamento", label: "Faturamento" },
  { id: "seguranca", label: "Segurança" },
  { id: "perigo", label: "Zona de perigo" },
];

export const ABAS_COM_FATURAMENTO: ConfigAbaId[] = [
  "conta",
  "faturamento",
  "seguranca",
  "perigo",
];

export const ABAS_SEM_FATURAMENTO: ConfigAbaId[] = [
  "conta",
  "seguranca",
  "perigo",
];

export type ConfiguracoesShellProps = {
  perfilUsuario: PerfilUsuarioConfigUi;
  dadosPessoais?: DadosPessoaisConfigUi;
  abas?: ConfigAbaId[];
  initialTab?: ConfigAbaId;
  onFotoPerfilChange?: (fotoPerfil: string | null) => void;
  extraConta?: ReactNode;
  extraPerigo?: ReactNode;
  cardContext?: "servicos" | "produtos";
};

export function ConfiguracoesShell({
  perfilUsuario,
  dadosPessoais,
  abas = ABAS_COM_FATURAMENTO,
  initialTab = "conta",
  onFotoPerfilChange,
  extraConta,
  extraPerigo,
  cardContext = "servicos",
}: ConfiguracoesShellProps) {
  const visiveis = TODAS_ABAS.filter((tab) => abas.includes(tab.id));
  const abaInicial =
    visiveis.some((tab) => tab.id === initialTab) ? initialTab : visiveis[0]?.id ?? "conta";
  const [abaAtiva, setAbaAtiva] = useState<ConfigAbaId>(abaInicial);

  useEffect(() => {
    const next =
      visiveis.some((tab) => tab.id === initialTab)
        ? initialTab
        : visiveis[0]?.id ?? "conta";
    setAbaAtiva(next);
    // visiveis é derivado de `abas`; initialTab é a fonte de deep-link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, abas.join("|")]);

  return (
    <section aria-label="Configurações">
      <nav className="border-b border-border">
        <div role="tablist" className="flex gap-1 overflow-x-auto">
          {visiveis.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={abaAtiva === tab.id}
              onClick={() => setAbaAtiva(tab.id)}
              className={cn(
                "-mb-px shrink-0 border-b-2 px-4 py-3 text-[15px] font-medium transition-colors",
                abaAtiva === tab.id
                  ? "border-[var(--accent)] font-semibold text-foreground"
                  : "border-transparent text-aco hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <div className="mt-6 space-y-6">
        {abaAtiva === "conta" ? (
          <AbaConta
            perfilUsuario={perfilUsuario}
            onFotoPerfilChange={onFotoPerfilChange}
            extra={extraConta}
          />
        ) : null}
        {abaAtiva === "faturamento" && dadosPessoais ? (
          <AbaFaturamento dadosPessoais={dadosPessoais} />
        ) : null}
        {abaAtiva === "seguranca" ? <AbaSeguranca /> : null}
        {abaAtiva === "perigo" ? <AbaZonaPerigo extra={extraPerigo} /> : null}
      </div>
    </section>
  );
}
