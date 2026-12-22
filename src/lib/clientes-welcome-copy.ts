import type { NichoValue } from "@/lib/nicho";
import { textosDoSegmento } from "@/lib/segmento-textos";

export function getClientesWelcomeHeadline(nicho: NichoValue): string {
  return textosDoSegmento(nicho).onboardingTitle;
}

export function getClientesWelcomeSubheadline(nicho: NichoValue): string {
  return textosDoSegmento(nicho).onboardingSubtitle;
}
