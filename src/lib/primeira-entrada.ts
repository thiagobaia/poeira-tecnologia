import { vocabDe } from "@/lib/nicho-vocabulario";

/** O que muda por nicho nas telas de primeira entrada (serviços, horário, site no ar). */
export type TextosPrimeiraEntrada = {
  negocio: string;
  negocioPossessivo: string;
  cliente: string;
  clientes: string;
  exemploNome: string;
  /**
   * Linhas do passo de serviços quando a unidade nasceu sem nenhum (barbearia).
   * Vazio: uma linha em branco. Pet e estética já nascem com os do subsegmento.
   */
  servicosSugeridos: string[];
};

export function textosPrimeiraEntrada(
  nicho: string | null | undefined,
  subSegmento?: string | null,
): TextosPrimeiraEntrada {
  const v = vocabDe(nicho, subSegmento);
  const base = {
    negocio: v.negocio,
    negocioPossessivo: v.negocioPossessivo,
    cliente: v.cliente.toLowerCase(),
    clientes: v.clientes.toLowerCase(),
  };
  if (nicho === "PETSHOP") {
    return { ...base, exemploNome: "Ex: Pet Feliz", servicosSugeridos: [] };
  }
  if (nicho === "ESTETICA") {
    return { ...base, exemploNome: "Ex: Studio Bella", servicosSugeridos: [] };
  }
  return {
    ...base,
    exemploNome: "Ex: Barbearia do João",
    servicosSugeridos: ["Corte", "Barba", "Corte + barba"],
  };
}
