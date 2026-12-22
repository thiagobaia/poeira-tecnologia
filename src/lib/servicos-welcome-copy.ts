import type { NichoValue } from "@/lib/nicho";

const HEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA: "Vamos construir o catálogo da sua barbearia",
  ACADEMIA: "Vamos montar o catálogo da sua academia",
  PETSHOP: "Monte o catálogo do seu petshop",
  ESTETICA: "Vamos montar o catálogo do seu estúdio",
};

const SUBHEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Corte, barba, combo — cada serviço que você define aqui vira referência na agenda, no site e nas decisões do dia a dia. Sem planilha, sem adivinhação.",
  ACADEMIA:
    "Aulas, planos e avaliações — cada serviço que você define aqui organiza a operação e prepara o que vem depois. Sem planilha, sem adivinhação.",
  PETSHOP:
    "Serviços, pacotes e produtos — tudo que você oferece num lugar só.",
    ESTETICA:
    "Procedimentos, pacotes e cuidados — cada serviço que você define aqui organiza a agenda, o site e o portfolio. Sem planilha, sem adivinhação.",
};

export function getServicosWelcomeHeadline(nicho: NichoValue): string {
  return HEADLINE_BY_NICHO[nicho];
}

export function getServicosWelcomeSubheadline(nicho: NichoValue): string {
  return SUBHEADLINE_BY_NICHO[nicho];
}
