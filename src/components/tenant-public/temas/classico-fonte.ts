import { Archivo } from "next/font/google";

/** Fonte única do Clássico: Archivo variável (largura 62% nos títulos). */
export const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});
