import { getRootDomain } from "@/lib/tenant";
import { MARCA } from "@/marca";

/**
 * Cloudflare for SaaS: o alvo de validação do SSL da SUA zona
 * (Cloudflare → SSL/TLS → Custom Hostnames). Vazio: sem Cloudflare, o HTTPS sai pelo Caddy.
 */
export const DCV_DELEGATION_TARGET = process.env.CLOUDFLARE_DCV_TARGET?.trim() ?? "";
/** Para onde o domínio do cliente aponta (o registro * do seu domínio já cobre). */
export const FALLBACK_ORIGIN = `fallback.${MARCA.dominio}`;
/** Hostname intermediário para apex — o cliente aponta CNAME/ALIAS aqui, nunca o IP da VPS. */
export const EDGE_ORIGIN = `edge.${MARCA.dominio}`;


const DOMINIO_RE =
  /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** Normaliza entrada do usuário para hostname (sem protocolo, www ou barra). */
export function normalizarDominio(input: string): string {
  let dominio = input.trim().toLowerCase();
  dominio = dominio.replace(/^https?:\/\//, "");
  dominio = dominio.replace(/\/.*$/, "");
  dominio = dominio.replace(/^www\./, "");
  return dominio;
}

/** Valida formato e regras de negócio. Retorna mensagem de erro ou null se ok. */
export function validarDominio(dominio: string): string | null {
  if (!dominio || dominio.length > 253) {
    return "Informe um domínio válido.";
  }

  if (/^\d+\.\d+\.\d+\.\d+$/.test(dominio)) {
    return "Informe um domínio válido, não um endereço IP.";
  }

  if (!DOMINIO_RE.test(dominio)) {
    return "Formato de domínio inválido.";
  }

  const rootDomain = getRootDomain();
  if (
    dominio === rootDomain ||
    dominio === `www.${rootDomain}` ||
    dominio.endsWith(`.${rootDomain}`)
  ) {
    return "Use um domínio externo — não um endereço Plataforma.";
  }

  return null;
}

/** Validação leve para o client (mesmas regras, sem depender de env). */
export function validarDominioClient(dominio: string, rootDomain = "plataforma.com.br"): string | null {
  if (!dominio || dominio.length > 253) {
    return "Informe um domínio válido.";
  }

  if (/^\d+\.\d+\.\d+\.\d+$/.test(dominio)) {
    return "Informe um domínio válido, não um endereço IP.";
  }

  if (!DOMINIO_RE.test(dominio)) {
    return "Formato de domínio inválido.";
  }

  if (
    dominio === rootDomain ||
    dominio === `www.${rootDomain}` ||
    dominio.endsWith(`.${rootDomain}`)
  ) {
    return "Use um domínio externo — não um endereço Plataforma.";
  }

  return null;
}
