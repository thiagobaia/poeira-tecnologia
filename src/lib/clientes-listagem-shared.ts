import type { ClienteSegmento } from "@/lib/clientes-segmentacao";

export type ClienteListItem = {
  id: string;
  nome: string;
  telefone: string;
  criadoPor: "APP" | "RECEPCAO";
  totalVisitas: number;
  visitasNoPeriodo: number | null;
  ultimaVisita: string | null;
};

export function buildClientesListagemUrl(
  clientesPath: string,
  params: {
    aba?: ClienteSegmento;
    q?: string;
    page?: number;
  },
) {
  const search = new URLSearchParams();

  if (params.aba && params.aba !== "todos") {
    search.set("aba", params.aba);
  }

  const termo = params.q?.trim();
  if (termo) {
    search.set("q", termo);
  }

  if (params.page && params.page > 1) {
    search.set("page", String(params.page));
  }

  const query = search.toString();
  return query ? `${clientesPath}?${query}` : clientesPath;
}
