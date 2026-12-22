import { labelTemperamento, temperamentoPedeCuidado } from "@/lib/petshop";

/** Aparece só quando pede cuidado: "Dócil" em toda linha vira enfeite e some o que importa. */
export function TemperamentoBadge({ temperamento }: { temperamento: string | null | undefined }) {
  if (!temperamentoPedeCuidado(temperamento)) return null;
  return (
    <span className="selo-pet" data-tipo={temperamento === "AGRESSIVO" ? "perigo" : "atencao"}>
      {labelTemperamento(temperamento)}
    </span>
  );
}

export function VacinaAtrasadaSelo() {
  return (
    <span className="selo-pet" data-tipo="perigo">
      Vacina atrasada
    </span>
  );
}
