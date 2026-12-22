import type { LucideProps } from "lucide-react";
import { Bath, DoorOpen, PawPrint, Scissors, Sparkles } from "lucide-react";

/**
 * Ícone do atendimento por nicho (mesmo mapa de `iconeAtendimentoDoNicho`):
 * tesoura só na barbearia, banho no pet shop, brilho na estética.
 */
export function IconeAtendimento({
  nicho,
  subSegmento,
  ...props
}: LucideProps & { nicho?: string | null; subSegmento?: string | null }) {
  if (subSegmento === "DOG_WALKER") return <PawPrint {...props} />;
  if (subSegmento === "HOTEL_CRECHE") return <DoorOpen {...props} />;
  if (nicho === "PETSHOP") return <Bath {...props} />;
  if (nicho === "ESTETICA") return <Sparkles {...props} />;
  return <Scissors {...props} />;
}
