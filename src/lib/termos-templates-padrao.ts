import type { SubSegmentoEsteticaValue } from "@/lib/nicho";

export const PLACEHOLDER_NOME_CLIENTE = "[NOME DO CLIENTE]";

export type TermoTemplatePadrao = {
  titulo: string;
  subSegmentos: SubSegmentoEsteticaValue[] | null;
  conteudo: string;
};

const TERMO_PROCEDIMENTO: TermoTemplatePadrao = {
  titulo: "Termo de Consentimento — Procedimento Estético",
  subSegmentos: null,
  conteudo: `Eu, ${PLACEHOLDER_NOME_CLIENTE}, declaro que fui informado(a) sobre o procedimento a ser realizado, seus benefícios, possíveis riscos e cuidados necessários.

Declaro que:
• Respondi a ficha de anamnese com informações verdadeiras
• Fui orientado(a) sobre os cuidados pré e pós-procedimento
• Estou ciente de que os resultados podem variar de pessoa para pessoa
• Não me encontro em nenhuma condição que contraindique o procedimento

Autorizo a realização do procedimento e isento o(a) profissional de responsabilidade por resultados que possam variar conforme minha resposta individual ao tratamento, desde que todos os protocolos de segurança sejam seguidos.`,
};

const TERMO_MICROPIGMENTACAO: TermoTemplatePadrao = {
  titulo: "Termo de Consentimento — Micropigmentação",
  subSegmentos: ["SOBRANCELHA_CILIOS"],
  conteudo: `Eu, ${PLACEHOLDER_NOME_CLIENTE}, declaro que estou ciente de que a micropigmentação é um procedimento semi-permanente com duração média de 8 meses a 1 ano, podendo variar conforme o organismo, tipo de pele e cuidados pós-procedimento.

Declaro que:
• Fui informado(a) sobre a técnica que será utilizada
• Estou ciente de que o pigmento pode clarear ou mudar de tom durante a cicatrização
• Fui orientado(a) sobre os cuidados nos primeiros 7 a 15 dias
• Não possuo contraindicações informadas na ficha de anamnese
• Autorizo o registro fotográfico antes e após o procedimento para fins de acompanhamento

Estou ciente de que será necessário retoque entre 30 e 45 dias após a primeira sessão para resultado final.

O material utilizado é descartável e segue os padrões de higiene exigidos pela Vigilância Sanitária (ANVISA).`,
};

const TERMO_CILIOS: TermoTemplatePadrao = {
  titulo: "Termo de Consentimento — Extensão de Cílios",
  subSegmentos: ["SOBRANCELHA_CILIOS"],
  conteudo: `Eu, ${PLACEHOLDER_NOME_CLIENTE}, declaro que fui informado(a) sobre o procedimento de extensão de cílios, incluindo a técnica utilizada, materiais aplicados e cuidados necessários.

Declaro que:
• Não possuo alergia conhecida aos materiais utilizados (cola, fitas, cílios sintéticos)
• Fui orientado(a) a não molhar os cílios nas primeiras 24 horas
• Estou ciente de que a manutenção deve ser realizada a cada 15 a 20 dias
• Fui informado(a) de que a remoção deve ser feita por profissional capacitado
• Não estou utilizando colírios ou medicamentos oculares sem informar a profissional`,
};

export const TERMO_TEMPLATES_PADRAO: TermoTemplatePadrao[] = [
  TERMO_PROCEDIMENTO,
  TERMO_MICROPIGMENTACAO,
  TERMO_CILIOS,
];

export function templatesTermoParaSubSegmento(
  subSegmento: string | null,
): TermoTemplatePadrao[] {
  return TERMO_TEMPLATES_PADRAO.filter((template) => {
    if (!template.subSegmentos) return true;
    return subSegmento
      ? template.subSegmentos.includes(subSegmento as SubSegmentoEsteticaValue)
      : false;
  });
}

export function substituirNomeClienteNoTermo(conteudo: string, nome: string) {
  return conteudo.replaceAll(PLACEHOLDER_NOME_CLIENTE, nome);
}

export function subSegmentoExigeTermo(subSegmento: string | null | undefined) {
  return (
    subSegmento === "SOBRANCELHA_CILIOS" ||
    subSegmento === "ESTETICA_CORPORAL_FACIAL"
  );
}
