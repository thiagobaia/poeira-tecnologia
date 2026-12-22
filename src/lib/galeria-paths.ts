import type { NichoValue } from "@/lib/nicho";

export type GaleriaNichoFotoItem = {
  id: string;
  url: string;
  ordem: number;
};

export const GALERIA_MAX_FOTOS = 12;
export const GALERIA_UPLOAD_SUBDIR = "galeria-nicho";
export const GALERIA_UPLOAD_SUBDIR_LEGACY = "galeria";
export const GALERIA_PADRAO_BARBEARIA_COUNT = 8;

export const GALERIA_SEGMENTOS_ORDEM: NichoValue[] = [
  "BARBEARIA",
  "PETSHOP",
  "ACADEMIA",
  "ESTETICA",
];

export function galeriaPadraoBarbeariaUrls(): string[] {
  return Array.from({ length: GALERIA_PADRAO_BARBEARIA_COUNT }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return `/galeria-barbearia/galeria-${number}.jpg`;
  });
}

export function isGaleriaPadraoBarbeariaPath(
  path: string | null | undefined,
): boolean {
  return Boolean(
    path && /^\/galeria-barbearia\/galeria-0[1-8]\.jpg$/.test(path),
  );
}
