export function buildAvaliacoesListagemUrl(
  avaliacoesPath: string,
  params: { page?: number; responder?: string } = {},
): string {
  const search = new URLSearchParams();

  if (params.page && params.page > 1) {
    search.set("page", String(params.page));
  }

  if (params.responder) {
    search.set("responder", params.responder);
  }

  const query = search.toString();
  return query ? `${avaliacoesPath}?${query}` : avaliacoesPath;
}
