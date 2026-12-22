import { segmentAssets } from "@/lib/segment-assets";

/** Especialidades do formulário de profissional — sempre do segmento atual. */
export function especialidadesDoProfissional(
  nicho?: string | null,
  subSegmento?: string | null,
): string[] {
  return segmentAssets(nicho, subSegmento).specialties;
}
