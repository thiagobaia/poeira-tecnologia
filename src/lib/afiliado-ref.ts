/**
 * Indicação de afiliado: formato do cookie `plataforma_ref`. Módulo puro (roda no
 * proxy e no servidor). Quem grava é `lib/afiliado-captura` (proxy); quem lê no
 * cadastro é `lib/afiliado-indicacao`.
 *
 * Regra de atribuição: vale o ÚLTIMO clique com ?ref= válido, por 60 dias.
 */
export const AFILIADO_REF_COOKIE = "plataforma_ref";
/** 60 dias. */
export const AFILIADO_REF_MAX_AGE_SECONDS = 60 * 60 * 24 * 60;
export const AFILIADO_REF_DIAS = 60;

/** Parâmetros de UTM que o link do afiliado carrega até o cadastro. */
export const UTM_CHAVES = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type UtmChave = (typeof UTM_CHAVES)[number];

export type RefIndicacao = {
  codigo: string;
  sub: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  /** Caminho da página onde a pessoa chegou com ?ref= (sem a query). */
  pagina: string | null;
  /** Momento do clique (ISO). */
  em: string;
};

const CODIGO_VALIDO = /^[A-Z0-9_-]{2,40}$/;

/** Código de afiliado normalizado, ou null se não tiver formato de código. */
export function normalizarCodigo(bruto: string | null | undefined): string | null {
  const c = bruto?.trim().toUpperCase() ?? "";
  return CODIGO_VALIDO.test(c) ? c : null;
}

/** Texto curto de campanha: só caracteres comuns de URL, até `max`. */
export function limparParametro(bruto: string | null | undefined, max = 150): string | null {
  if (!bruto) return null;
  const v = bruto.trim().replace(/[^\p{L}\p{N} ._~+\-|:/()[\]{}]/gu, "").slice(0, max).trim();
  return v || null;
}

/** Monta a indicação a partir da URL de chegada. Null se o ?ref= não tiver formato válido. */
export function refDaUrl(url: URL, agora = new Date()): RefIndicacao | null {
  const codigo = normalizarCodigo(url.searchParams.get("ref"));
  if (!codigo) return null;
  const p = url.searchParams;
  return {
    codigo,
    sub: limparParametro(p.get("sub"), 100),
    utm_source: limparParametro(p.get("utm_source")),
    utm_medium: limparParametro(p.get("utm_medium")),
    utm_campaign: limparParametro(p.get("utm_campaign")),
    utm_content: limparParametro(p.get("utm_content")),
    utm_term: limparParametro(p.get("utm_term")),
    pagina: url.pathname.slice(0, 200) || "/",
    em: agora.toISOString(),
  };
}

/** A URL trouxe sub ou UTM? (Sem nada disso, é navegação interna com o mesmo ?ref=.) */
export function refTemCampanha(r: RefIndicacao): boolean {
  return Boolean(r.sub || UTM_CHAVES.some((k) => r[k]));
}

/** JSON cru: o Next já codifica o valor ao gravar o cookie. */
export function serializarRef(r: RefIndicacao): string {
  return JSON.stringify(r);
}

/**
 * Lê o cookie. Aceita o formato antigo (só o código, 30 dias) e o novo (JSON).
 * Nunca lança: valor quebrado vira null.
 */
export function lerRefCookie(valor: string | null | undefined): RefIndicacao | null {
  if (!valor) return null;
  try {
    const bruto = valor.startsWith("{") ? valor : valor.startsWith("%7B") ? decodeURIComponent(valor) : null;
    if (!bruto) {
      const codigo = normalizarCodigo(valor);
      return codigo
        ? { codigo, sub: null, utm_source: null, utm_medium: null, utm_campaign: null, utm_content: null, utm_term: null, pagina: null, em: new Date(0).toISOString() }
        : null;
    }
    const o = JSON.parse(bruto) as Record<string, unknown>;
    const codigo = normalizarCodigo(typeof o.codigo === "string" ? o.codigo : null);
    if (!codigo) return null;
    const txt = (k: string, max = 150) => limparParametro(typeof o[k] === "string" ? (o[k] as string) : null, max);
    const em = typeof o.em === "string" && !Number.isNaN(Date.parse(o.em)) ? o.em : new Date(0).toISOString();
    return {
      codigo,
      sub: txt("sub", 100),
      utm_source: txt("utm_source"),
      utm_medium: txt("utm_medium"),
      utm_campaign: txt("utm_campaign"),
      utm_content: txt("utm_content"),
      utm_term: txt("utm_term"),
      pagina: typeof o.pagina === "string" ? o.pagina.slice(0, 200) : null,
      em,
    };
  } catch {
    return null;
  }
}

/** Só o código do afiliado guardado no cookie (formato antigo ou novo). */
export function codigoDoRefCookie(valor: string | null | undefined): string | null {
  return lerRefCookie(valor)?.codigo ?? null;
}

export const TIPOS_ORIGEM_COMISSAO = ["NICHO", "FERRAMENTA", "SERVICO"] as const;
export type TipoOrigemComissao = (typeof TIPOS_ORIGEM_COMISSAO)[number];

export function rotuloTipoOrigemComissao(tipo: string): string {
  switch (tipo) {
    case "FERRAMENTA":
      return "Ferramenta";
    case "SERVICO":
      return "Serviço";
    default:
      return "Plano";
  }
}
