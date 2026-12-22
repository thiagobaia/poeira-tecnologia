import { ocultaProfissionaisSidebar, vocabDe } from "@/lib/nicho-vocabulario";

/**
 * Passos do tour de primeira vez no painel da unidade. Cada passo aponta
 * pra um elemento com `data-tour="<alvo>"`; quando o alvo está escondido
 * (sidebar fechada no celular), o tour usa `alvoMobile` — o botão Menu.
 */
export type PainelTourPasso = {
  alvo: string;
  alvoMobile?: string;
  titulo: string;
  texto: string;
  /** Complemento mostrado quando o passo cai no alvo mobile. */
  dicaMobile?: string;
};

export type PainelTourFinal = {
  titulo: string;
  texto: string;
  cta: string;
};

/**
 * Curto de propósito: quem chega aqui acabou de pôr preço e horário. Só mostra
 * onde marcar e onde mexer depois.
 */
export function montarPainelTour({
  nicho,
  subSegmento,
}: {
  nicho?: string | null;
  subSegmento?: string | null;
}): { passos: PainelTourPasso[] } {
  const v = vocabDe(nicho, subSegmento);
  const hotel = subSegmento === "HOTEL_CRECHE";
  const dicaMobile = "No celular, fica no menu lá em cima.";
  const menu = { alvoMobile: "menu-mobile", dicaMobile };
  return {
    passos: [
      {
        alvo: "marcar",
        titulo: hotel ? "Reserve por aqui" : "Marque por aqui",
        texto: hotel
          ? "Alguém ligou ou mandou mensagem? Escolha as datas e a vaga já fica guardada."
          : "Alguém ligou ou mandou mensagem? Escolha o horário e pronto. Quem marca pelo site entra sozinho.",
      },
      {
        alvo: "nav-catalogo",
        ...menu,
        titulo: "Seus serviços",
        texto: "Preço, duração e foto. É o que aparece no seu site.",
      },
      ...(ocultaProfissionaisSidebar(subSegmento)
        ? []
        : [
            {
              alvo: "nav-equipe",
              ...menu,
              titulo: "Sua equipe",
              texto: "Trabalha com mais gente? Cadastre aqui e cada um ganha a própria agenda e comissão.",
            },
          ]),
      {
        alvo: "nav-site",
        ...menu,
        titulo: "Seu site já está no ar",
        texto: `Troque fotos e cores quando quiser e mande o link pros seus ${v.clientes.toLowerCase()}.`,
      },
    ],
  };
}
