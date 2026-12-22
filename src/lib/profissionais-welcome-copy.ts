import type { NichoValue } from "@/lib/nicho";

const HEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Cada profissional que entrar aqui vira parte da operação da sua barbearia",
  ACADEMIA:
    "Cada instrutor que entrar aqui vira parte da rotina da sua academia",
  PETSHOP:
    "Cada profissional cadastrado fortalece sua operação",
  ESTETICA:
    "Cada profissional que entrar aqui vira parte da operação do seu estúdio",
};

const SUBHEADLINE_BY_NICHO: Record<NichoValue, string> = {
  BARBEARIA:
    "Nome, horários e comissão — cada cadastro organiza a agenda, alimenta insights de equipe e prepara o repasse correto. Sem planilha, sem chute na comissão.",
  ACADEMIA:
    "Nome, horários e comissão — cada cadastro organiza a operação, alimenta insights de equipe e prepara o repasse correto. Sem planilha, sem chute na comissão.",
  PETSHOP:
    "Nome, especialidade e comissão — o sistema organiza a agenda e calcula tudo automaticamente.",
  ESTETICA:
    "Nome, horários e comissão — cada cadastro organiza a operação, alimenta insights de equipe e prepara o repasse correto. Sem planilha, sem chute na comissão.",
};

export function getProfissionaisWelcomeHeadline(nicho: NichoValue): string {
  return HEADLINE_BY_NICHO[nicho];
}

export function getProfissionaisWelcomeSubheadline(nicho: NichoValue): string {
  return SUBHEADLINE_BY_NICHO[nicho];
}
