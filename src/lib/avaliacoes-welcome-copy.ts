import type { NichoValue } from "@/lib/nicho";

const HEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Cada avaliação que chegar aqui conta a história real da sua barbearia",
  ACADEMIA:
    "Cada avaliação que chegar aqui reflete a experiência real da sua academia",
  PETSHOP:
    "Cada avaliação que chegar aqui conta a história real do seu petshop",
  ESTETICA:
    "Cada avaliação que chegar aqui revela a confiança no seu estúdio",
};

const SUBHEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Nota, comentário e resposta pública — cada avaliação fortalece sua reputação na página e prepara insights sobre satisfação. Sem print de WhatsApp, sem depoimento perdido.",
  ACADEMIA:
    "Nota, comentário e resposta pública — cada avaliação fortalece sua reputação na página e prepara insights sobre satisfação. Sem print, sem depoimento perdido.",
  PETSHOP:
    "Nota, comentário e resposta pública — cada avaliação fortalece sua reputação na página e prepara insights sobre satisfação.",
  ESTETICA:
    "Nota, comentário e resposta pública — cada avaliação fortalece sua reputação na página e prepara insights sobre satisfação. Sem print, sem depoimento perdido.",
};

export function getAvaliacoesWelcomeHeadline(nicho: NichoValue): string {
  return HEADLINE_BY_NICHO[nicho];
}

export function getAvaliacoesWelcomeSubheadline(nicho: NichoValue): string {
  return SUBHEADLINE_BY_NICHO[nicho];
}
