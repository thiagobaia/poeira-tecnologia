import type { PerguntaAnamnese, TipoPerguntaAnamnese } from "@/lib/anamnese-tipos";
import type { SubSegmentoEsteticaValue } from "@/lib/nicho";

function pergunta(
  id: string,
  texto: string,
  tipo: TipoPerguntaAnamnese,
  categoria: string,
  ordem: number,
  obrigatoria = false,
  extra?: { opcoes?: string[]; placeholderDetalhe?: string },
): PerguntaAnamnese {
  return { id, texto, tipo, obrigatoria, ordem, categoria, ...extra };
}

export type AnamneseTemplatePadrao = {
  nome: string;
  subSegmentos: SubSegmentoEsteticaValue[] | null;
  perguntas: PerguntaAnamnese[];
};

const GERAL: AnamneseTemplatePadrao = {
  nome: "Anamnese Geral",
  subSegmentos: null,
  perguntas: [
    pergunta(
      "g1",
      "Possui alguma alergia a cosméticos, medicamentos ou produtos químicos?",
      "SIM_NAO_DETALHE",
      "saude",
      1,
      true,
    ),
    pergunta("g2", "Está gestante ou amamentando?", "SIM_NAO", "saude", 2, true),
    pergunta(
      "g3",
      "Faz uso de algum medicamento contínuo?",
      "SIM_NAO_DETALHE",
      "saude",
      3,
      true,
    ),
    pergunta(
      "g4",
      "Possui alguma doença crônica? (diabetes, hipertensão, problemas de coagulação, etc.)",
      "SIM_NAO_DETALHE",
      "saude",
      4,
      true,
    ),
    pergunta(
      "g5",
      "Já realizou alguma cirurgia recente? (últimos 6 meses)",
      "SIM_NAO_DETALHE",
      "saude",
      5,
    ),
    pergunta(
      "g6",
      "Possui quelóide ou dificuldade de cicatrização?",
      "SIM_NAO",
      "saude",
      6,
    ),
    pergunta(
      "g7",
      "Usa ou usou isotretinoína (Roacutan) nos últimos 6 meses?",
      "SIM_NAO",
      "saude",
      7,
      true,
    ),
    pergunta(
      "g8",
      "Já realizou algum procedimento estético antes?",
      "SIM_NAO_DETALHE",
      "historico",
      8,
    ),
    pergunta(
      "g9",
      "Teve alguma reação adversa a procedimentos anteriores?",
      "SIM_NAO_DETALHE",
      "historico",
      9,
    ),
    pergunta(
      "g10",
      "Qual sua principal queixa ou objetivo com o tratamento?",
      "TEXTO_LONGO",
      "objetivo",
      10,
      true,
    ),
  ],
};

const FACIAL: AnamneseTemplatePadrao = {
  nome: "Anamnese Facial",
  subSegmentos: ["ESTETICA_CORPORAL_FACIAL", "SOBRANCELHA_CILIOS"],
  perguntas: [
    pergunta("f1", "Qual seu tipo de pele?", "SELECAO_UNICA", "pele", 1, true, {
      opcoes: ["Seca", "Oleosa", "Mista", "Normal", "Sensível"],
    }),
    pergunta(
      "f2",
      "Possui manchas, melasma ou hiperpigmentação?",
      "SIM_NAO_DETALHE",
      "pele",
      2,
    ),
    pergunta("f3", "Possui acne ativa ou rosácea?", "SIM_NAO", "pele", 3),
    pergunta("f4", "Usa protetor solar diariamente?", "SIM_NAO", "pele", 4),
    pergunta(
      "f5",
      "Faz uso de ácidos ou tratamentos dermatológicos?",
      "SIM_NAO_DETALHE",
      "pele",
      5,
    ),
    pergunta("f6", "Tem sensibilidade ao sol?", "SIM_NAO", "pele", 6),
  ],
};

const CORPORAL: AnamneseTemplatePadrao = {
  nome: "Anamnese Corporal",
  subSegmentos: ["ESTETICA_CORPORAL_FACIAL"],
  perguntas: [
    pergunta(
      "c1",
      "Pratica atividade física regularmente?",
      "SIM_NAO_DETALHE",
      "corpo",
      1,
    ),
    pergunta("c2", "Possui varizes ou problemas circulatórios?", "SIM_NAO", "corpo", 2),
    pergunta("c3", "Possui prótese metálica ou marcapasso?", "SIM_NAO", "corpo", 3),
    pergunta(
      "c4",
      "Possui alguma restrição de movimento ou dor localizada?",
      "SIM_NAO_DETALHE",
      "corpo",
      4,
    ),
    pergunta(
      "c5",
      "Já fez drenagem linfática ou massagem modeladora antes?",
      "SIM_NAO_DETALHE",
      "corpo",
      5,
    ),
  ],
};

const NAIL: AnamneseTemplatePadrao = {
  nome: "Anamnese Nail",
  subSegmentos: ["NAIL_DESIGNER"],
  perguntas: [
    pergunta(
      "n1",
      "Possui alergia a esmalte, gel, acrílico ou acetona?",
      "SIM_NAO_DETALHE",
      "unhas",
      1,
      true,
    ),
    pergunta("n2", "Possui fungo ou micose nas unhas?", "SIM_NAO", "unhas", 2, true),
    pergunta(
      "n3",
      "Já fez alongamento de unhas antes?",
      "SIM_NAO_DETALHE",
      "unhas",
      3,
    ),
    pergunta("n4", "Suas unhas descamam ou quebram com facilidade?", "SIM_NAO", "unhas", 4),
    pergunta("n5", "Usa luvas no dia a dia? (trabalho, limpeza)", "SIM_NAO", "unhas", 5),
  ],
};

const MICROPIGMENTACAO: AnamneseTemplatePadrao = {
  nome: "Anamnese Micropigmentação",
  subSegmentos: ["SOBRANCELHA_CILIOS"],
  perguntas: [
    pergunta(
      "m1",
      "Já fez micropigmentação antes?",
      "SIM_NAO_DETALHE",
      "procedimento",
      1,
      false,
      { placeholderDetalhe: "Quando e qual técnica?" },
    ),
    pergunta(
      "m2",
      "Já fez extensão de cílios antes?",
      "SIM_NAO_DETALHE",
      "procedimento",
      2,
    ),
    pergunta(
      "m3",
      "Tem alergia a cola de cílios ou pigmentos?",
      "SIM_NAO_DETALHE",
      "procedimento",
      3,
      true,
    ),
    pergunta("m4", "Usa lentes de contato?", "SIM_NAO", "procedimento", 4),
    pergunta(
      "m5",
      "Fez algum procedimento nos olhos recentemente?",
      "SIM_NAO_DETALHE",
      "procedimento",
      5,
    ),
    pergunta(
      "m6",
      "Tem tendência a herpes labial? (se micropigmentação labial)",
      "SIM_NAO",
      "procedimento",
      6,
    ),
  ],
};

export const ANAMNESE_TEMPLATES_PADRAO: AnamneseTemplatePadrao[] = [
  GERAL,
  FACIAL,
  CORPORAL,
  NAIL,
  MICROPIGMENTACAO,
];

export function templatesAnamneseParaSubSegmento(
  subSegmento: string | null,
): AnamneseTemplatePadrao[] {
  return ANAMNESE_TEMPLATES_PADRAO.filter((template) => {
    if (!template.subSegmentos) return true;
    return subSegmento
      ? template.subSegmentos.includes(subSegmento as SubSegmentoEsteticaValue)
      : false;
  });
}
