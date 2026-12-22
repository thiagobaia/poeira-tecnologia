/**
 * Kit de divulgação do afiliado: criativos prontos (gerados em PNG por
 * /api/afiliados/criativos/[id]) e textos de anúncio por produto. Módulo puro.
 *
 * Limites do Google Ads respeitados: título até 30 caracteres, descrição até 90.
 */
export type IdCriativo = "barbearia" | "petshop" | "estetica";

export type Criativo = {
  id: IdCriativo;
  produto: string;
  /** Selo pequeno do topo da arte. */
  selo: string;
  titulo: string;
  apoio: string;
  destino: string;
  /** Nicho que precisa estar ativo para o criativo aparecer (Central: sempre). */
  nicho?: string;
  /** Foto(s) de public/ usadas na arte. */
  fotos: string[];
  cores: { fundo: string; tinta: string; destaque: string; sobreDestaque: string; suave: string };
  textos: (diasTrial: number) => {
    metaPrincipal: string;
    metaTitulo: string;
    googleTitulos: string[];
    googleDescricoes: string[];
    whatsapp: string;
  };
};

export const CRIATIVOS: Criativo[] = [
  {
    id: "barbearia",
    produto: "Sistema para barbearia",
    selo: "Poeira Tecnologia · Barbearia",
    titulo: "Agenda cheia sem largar a máquina.",
    apoio: "O cliente marca pelo seu link, recebe lembrete e volta. Você só corta.",
    destino: "/sistema-para-barbearia",
    nicho: "BARBEARIA",
    fotos: ["/home/fotos/barbearia.webp"],
    cores: { fundo: "#151311", tinta: "#f4efe6", destaque: "#c9a25a", sobreDestaque: "#151311", suave: "#2a2520" },
    textos: (dias) => ({
      metaPrincipal: `Barbeiro, chega de marcar horário no WhatsApp no meio do corte. Com a Poeira Tecnologia o cliente agenda pelo seu link, recebe lembrete e você vê o caixa do dia na hora. ${dias} dias grátis, sem cartão.`,
      metaTitulo: "Agenda online para barbearia",
      googleTitulos: ["Sistema para Barbearia", "Agenda Online de Barbearia", `${dias} Dias Grátis, Sem Cartão`],
      googleDescricoes: [
        "Cliente agenda pelo link, recebe lembrete e volta. Caixa e comissão dos barbeiros juntos.",
        `Site, agenda e financeiro da barbearia em um lugar. Teste ${dias} dias grátis, sem cartão.`,
      ],
      whatsapp: `Você ainda marca horário da barbearia pelo WhatsApp? Eu uso a Poeira Tecnologia: o cliente agenda sozinho pelo link e recebe lembrete. Dá pra testar ${dias} dias grátis:`,
    }),
  },
  {
    id: "petshop",
    produto: "Sistema para pet shop",
    selo: "Poeira Tecnologia · Pet shop",
    titulo: "Seu pet shop funcionando sozinho.",
    apoio: "Banho, tosa, hotel e passeio: o tutor marca pelo link e o alerta de cada pet aparece na hora.",
    destino: "/sistema-para-pet-shop",
    nicho: "PETSHOP",
    fotos: ["/home/fotos/petshop.webp"],
    cores: { fundo: "#fbf3e6", tinta: "#2b1a0c", destaque: "#c2410c", sobreDestaque: "#ffffff", suave: "#f3e1c7" },
    textos: (dias) => ({
      metaPrincipal: `Suas mãos estão num cachorro molhado e o celular não para? Com a Poeira Tecnologia o tutor agenda banho e tosa pelo seu link, recebe lembrete e você vê as alergias de cada pet antes de começar. ${dias} dias grátis.`,
      metaTitulo: "Sistema para pet shop e banho e tosa",
      googleTitulos: ["Sistema para Pet Shop", "Agenda de Banho e Tosa", `${dias} Dias Grátis, Sem Cartão`],
      googleDescricoes: [
        "Tutor agenda pelo link, recebe lembrete e você vê o histórico do pet. Hotel e passeio.",
        `Agenda, ficha do pet e financeiro do pet shop num lugar só. Teste ${dias} dias grátis.`,
      ],
      whatsapp: `Pra quem tem pet shop ou banho e tosa: a Poeira Tecnologia deixa o tutor marcar sozinho pelo link e mostra a ficha de cada pet. Dá pra testar ${dias} dias grátis:`,
    }),
  },
  {
    id: "estetica",
    produto: "Sistema para estética",
    selo: "Poeira Tecnologia · Estética",
    titulo: "Sua clínica com a agenda em dia.",
    apoio: "Agendamento online, anamnese e termo assinados no celular, e lembrete para a cliente voltar.",
    destino: "/sistema-para-estetica",
    nicho: "ESTETICA",
    fotos: ["/home/fotos/estetica.webp"],
    cores: { fundo: "#f8ecf0", tinta: "#2e1420", destaque: "#9e3f5c", sobreDestaque: "#ffffff", suave: "#e9dcf2" },
    textos: (dias) => ({
      metaPrincipal: `Esteticista, sua cliente marca pelo link, assina anamnese e termo no celular e recebe lembrete do retorno. Tudo na Poeira Tecnologia, com ${dias} dias grátis e sem cartão.`,
      metaTitulo: "Sistema para clínica de estética",
      googleTitulos: ["Sistema para Estética", "Agenda e Anamnese Online", `${dias} Dias Grátis, Sem Cartão`],
      googleDescricoes: [
        "Agenda online, anamnese e termos assinados no celular e lembrete de retorno da cliente.",
        `Agenda, prontuário e financeiro da clínica de estética. Teste ${dias} dias grátis.`,
      ],
      whatsapp: `Pra quem trabalha com estética: a Poeira Tecnologia tem agenda online, anamnese e termo assinados no celular. Dá pra testar ${dias} dias grátis:`,
    }),
  },
];

export const FORMATOS = {
  quadrado: { largura: 1080, altura: 1080, rotulo: "Feed 1080×1080" },
  story: { largura: 1080, altura: 1920, rotulo: "Story 1080×1920" },
} as const;
export type Formato = keyof typeof FORMATOS;
