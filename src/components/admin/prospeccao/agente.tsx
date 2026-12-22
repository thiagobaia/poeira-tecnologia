import type { AgenteProspeccao } from "@/generated/prisma/enums";
import { cn } from "@/lib/cn";
import { AGENTES } from "@/lib/prospeccao/agentes";
import { Bot, MessageCircle, PanelsTopLeft, Search, Store } from "lucide-react";

const ICONE = { PREVIAS: PanelsTopLeft, CONTATO_FRIO: Store, CONVERSA: MessageCircle, EXTERNO: Bot } as const;

/** Marca do agente: círculo na cor dele com o símbolo. */
export function AgenteMarca({ agente, tamanho = 32, className }: { agente: AgenteProspeccao; tamanho?: number; className?: string }) {
  const icone = Math.round(tamanho * 0.5);
  const Icone = agente === "RASTRO" ? null : ICONE[agente];
  return (
    <span
      {...AGENTES[agente].atributo}
      aria-hidden
      style={{ width: tamanho, height: tamanho }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--chefe-suave)] text-[var(--chefe)] shadow-[inset_0_0_0_1px_var(--chefe-linha)]",
        className,
      )}
    >
      {Icone ? <Icone size={icone} strokeWidth={1.9} /> : <Search size={icone} strokeWidth={1.9} />}
    </span>
  );
}

/** Nome do agente na cor dele (texto curto, peso 600). O externo usa o nome da chave. */
export function AgenteNome({ agente, nome }: { agente: AgenteProspeccao; nome?: string | null }) {
  return (
    <span {...AGENTES[agente].atributo} className="font-semibold text-[var(--chefe)]">
      {(agente === "EXTERNO" && nome) || AGENTES[agente].nome}
    </span>
  );
}
