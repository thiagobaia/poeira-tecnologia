export const HOME_SECAO_IDS = [
  "site_profissional",
  "agendamento",
  "gestao_completa",
  "relatorios",
  "solucao_destaque_BARBEARIA",
  "solucao_destaque_PETSHOP",
  "solucao_destaque_ESTETICA",
] as const;

export type HomeSecaoId = (typeof HOME_SECAO_IDS)[number];

export const HOME_SECAO_LABELS: Record<HomeSecaoId, string> = {
  site_profissional: "Site profissional automático",
  agendamento: "Agendamento online",
  gestao_completa: "Gestão completa",
  relatorios: "Relatórios e inteligência",
  solucao_destaque_BARBEARIA: "Solução em destaque — Barbearia",
  solucao_destaque_PETSHOP: "Solução em destaque — Petshop",
  solucao_destaque_ESTETICA: "Solução em destaque — Estética",
};

export const HOME_SECAO_FALLBACKS: Record<HomeSecaoId, string> = {
  site_profissional: "/home/cenas/ceu-final-1280.webp",
  agendamento: "/home/cenas/ceu-final-1280.webp",
  gestao_completa: "/home/cenas/ceu-final-1280.webp",
  relatorios: "/home/cenas/ceu-final-1280.webp",
  solucao_destaque_BARBEARIA: "/home/cenas/ceu-final-1280.webp",
  solucao_destaque_PETSHOP: "/home/cenas/ceu-final-1280.webp",
  solucao_destaque_ESTETICA: "/home/cenas/ceu-final-1280.webp",
};

export const HOME_SECAO_GRUPOS = [
  {
    titulo: "Benefícios",
    descricao: "Mockups das seções da página Soluções.",
    secoes: [
      "gestao_completa",
      "site_profissional",
      "agendamento",
      "relatorios",
    ] as const satisfies readonly HomeSecaoId[],
  },
  {
    titulo: "Solução em destaque",
    descricao: "Imagens por nicho na home pública.",
    secoes: [
      "solucao_destaque_BARBEARIA",
      "solucao_destaque_PETSHOP",
      "solucao_destaque_ESTETICA",
    ] as const satisfies readonly HomeSecaoId[],
  },
];

export const HOME_UPLOAD_SUBDIR = "home-secoes";
export const HOME_SECAO_MAX_IMAGENS = 12;

export type HomeSecaoImagemItem = {
  id: string;
  secao: HomeSecaoId;
  url: string;
  ordem: number;
};

export function isHomeSecaoId(value: unknown): value is HomeSecaoId {
  return (
    typeof value === "string" &&
    (HOME_SECAO_IDS as readonly string[]).includes(value)
  );
}

export function grupoHomeSecaoVazio(): Record<
  HomeSecaoId,
  HomeSecaoImagemItem[]
> {
  return {
    site_profissional: [],
    agendamento: [],
    gestao_completa: [],
    relatorios: [],
    solucao_destaque_BARBEARIA: [],
    solucao_destaque_PETSHOP: [],
    solucao_destaque_ESTETICA: [],
  };
}
