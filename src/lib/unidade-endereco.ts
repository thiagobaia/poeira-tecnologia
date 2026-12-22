export type UnidadeEnderecoBase = {
  id: string;
  principal: boolean;
  subdominioId: string | null;
  subdominio: { slug: string } | null;
  dominioProprio?: string | null;
};

export type GrupoUnidadesSite<T extends UnidadeEnderecoBase = UnidadeEnderecoBase> =
  {
    chave: string;
    slug: string | null;
    dominioProprio: string | null;
    unidades: T[];
  };

export function dominioProprioDoGrupo<T extends UnidadeEnderecoBase>(
  unidades: T[],
): string | null {
  for (const unidade of unidades) {
    if (unidade.dominioProprio) return unidade.dominioProprio;
  }
  return null;
}

/** Mesma chave de aba-dominio: unidades do mesmo subdomínio viram um site. */
export function agruparUnidadesPorSubdominio<T extends UnidadeEnderecoBase>(
  unidades: T[],
): GrupoUnidadesSite<T>[] {
  const mapa = new Map<string, T[]>();
  for (const unidade of unidades) {
    const chave = unidade.subdominioId ?? `unidade:${unidade.id}`;
    const arr = mapa.get(chave) ?? [];
    arr.push(unidade);
    mapa.set(chave, arr);
  }
  return [...mapa.entries()].map(([chave, us]) => {
    const principal = us.find((u) => u.principal) ?? us[0];
    return {
      chave,
      slug: principal?.subdominio?.slug ?? us[0]?.subdominio?.slug ?? null,
      dominioProprio: dominioProprioDoGrupo(us),
      unidades: us,
    };
  });
}

export function enderecoPublico(opts: {
  slug: string | null | undefined;
  dominioProprio?: string | null;
}): { primario: string; secundario: string | null } {
  if (opts.dominioProprio) {
    return {
      primario: opts.dominioProprio,
      secundario: opts.slug ? `${opts.slug}.poeira.tech` : null,
    };
  }
  return {
    primario: opts.slug
      ? `${opts.slug}.poeira.tech`
      : "Sem subdomínio vinculado",
    secundario: null,
  };
}

export function urlPublicaUnidade(opts: {
  slug: string | null | undefined;
  dominioProprio?: string | null;
  slugPrincipal: string;
  tenantUrl: string;
  unidadeId?: string;
  /** Dono ainda não entrou na unidade: abre o guia de primeira visita. */
  boasVindas?: boolean;
}): string {
  const local = opts.tenantUrl.includes("localhost");
  let base: string;

  if (opts.dominioProprio && !local) {
    base = `https://${opts.dominioProprio}`;
  } else if (!opts.slug) {
    base = opts.tenantUrl;
  } else if (!opts.slugPrincipal) {
    base = local
      ? `http://${opts.slug}.localhost:3000`
      : `https://${opts.slug}.poeira.tech`;
  } else {
    base = opts.tenantUrl.replace(opts.slugPrincipal, opts.slug);
  }

  const params: Array<[string, string]> = [];
  if (opts.unidadeId) params.push(["unidade", opts.unidadeId]);
  if (opts.boasVindas) params.push(["boas-vindas", "1"]);
  if (params.length === 0) return base;

  try {
    const url = new URL(base);
    for (const [k, v] of params) url.searchParams.set(k, v);
    return url.toString();
  } catch {
    const query = params
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join("&");
    return `${base}${base.includes("?") ? "&" : "?"}${query}`;
  }
}
