/**
 * Link de indicação: destino + ?ref= + sub + UTMs. Módulo puro (cliente e servidor).
 */
export type DestinoLink = { id: string; grupo: string; rotulo: string; caminho: string };

export type CamposLink = {
  sub?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_term?: string | null;
};

export const ORIGEM_PADRAO = "https://poeira.tech";

/** Domínio dos links: o do link salvo do afiliado, senão o da Poeira Tecnologia. */
export function origemDosLinks(linkIndicacao: string | null | undefined): string {
  try {
    if (linkIndicacao) return new URL(linkIndicacao).origin;
  } catch {
    // link salvo inválido
  }
  return ORIGEM_PADRAO;
}

/** Monta o link final. Âncora do destino (#planos) vai para o fim. */
export function montarLink(origem: string, caminho: string, codigo: string, campos: CamposLink = {}): string {
  const url = new URL(caminho, origem);
  url.searchParams.set("ref", codigo);
  for (const [k, v] of Object.entries(campos)) {
    const t = typeof v === "string" ? v.trim() : "";
    if (t) url.searchParams.set(k, t);
  }
  // Macros de anúncio ({{ad.name}}, {campaignid}) precisam chegar intactas ao gerenciador.
  return url.toString().replace(/%7B/gi, "{").replace(/%7D/gi, "}");
}

/** Páginas fixas. Soluções por nicho entram só se o nicho estiver ativo; ferramentas vêm do banco. */
export function destinosFixos(nichosAtivos: string[]): DestinoLink[] {
  const n = (nicho: string) => nichosAtivos.length === 0 || nichosAtivos.includes(nicho);
  const lista: Array<DestinoLink & { nicho?: string }> = [
    { id: "home", grupo: "Poeira Tecnologia", rotulo: "Página principal", caminho: "/" },
    { id: "solucoes", grupo: "Poeira Tecnologia", rotulo: "Planos (todas as soluções)", caminho: "/planos" },
    { id: "lp-barbearia", grupo: "Soluções", rotulo: "Sistema para barbearia", caminho: "/sistema-para-barbearia", nicho: "BARBEARIA" },
    { id: "lp-petshop", grupo: "Soluções", rotulo: "Sistema para pet shop", caminho: "/sistema-para-pet-shop", nicho: "PETSHOP" },
    { id: "lp-estetica", grupo: "Soluções", rotulo: "Sistema para estética", caminho: "/sistema-para-estetica", nicho: "ESTETICA" },
    { id: "ferramentas", grupo: "Ferramentas", rotulo: "Todas as ferramentas", caminho: "/ferramentas" },
    { id: "servicos", grupo: "Serviços", rotulo: "Serviços da Poeira Tecnologia", caminho: "/servicos" },
  ];
  return lista.filter((d) => !d.nicho || n(d.nicho)).map((d) => ({ id: d.id, grupo: d.grupo, rotulo: d.rotulo, caminho: d.caminho }));
}

export const PREDEFINICOES_UTM: Array<{ id: string; rotulo: string; campos: CamposLink }> = [
  {
    id: "meta",
    rotulo: "Meta Ads",
    campos: { sub: "{{campaign.name}}", utm_source: "facebook", utm_medium: "paid_social", utm_campaign: "{{campaign.name}}", utm_content: "{{ad.name}}" },
  },
  {
    id: "google",
    rotulo: "Google Ads",
    campos: { sub: "{campaignid}", utm_source: "google", utm_medium: "cpc", utm_campaign: "{campaignid}", utm_content: "{creative}", utm_term: "{keyword}" },
  },
  { id: "organico", rotulo: "Orgânico", campos: { sub: "", utm_source: "instagram", utm_medium: "organico", utm_campaign: "", utm_content: "" } },
];
