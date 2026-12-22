import "server-only";

import { chave } from "@/lib/chaves";
import { MARCA } from "@/marca";

/** Fala com cada serviço para saber se a chave funciona. Nenhuma chave sai daqui para a tela. */
export type Registro = { tipo: string; nome: string; valor: string; prioridade?: number };
export type Dominio = { id: string; nome: string; pronto: boolean; registros: Registro[] };
export type Resposta<T> = { ok: true; dados: T } | { ok: false; motivo: string };

const ESPERA = 12_000;
const semInternet = (nome: string) => ({ ok: false as const, motivo: `${nome} não respondeu agora. Tente de novo em instantes.` });

async function pedir(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(ESPERA) });
  const corpo = (await r.json().catch(() => null)) as unknown;
  return { status: r.status, corpo };
}

export async function testarMercadoPago(token: string, publica: string): Promise<Resposta<{ conta: string; teste: boolean }>> {
  try {
    const eu = await pedir("https://api.mercadopago.com/users/me", { headers: { Authorization: `Bearer ${token}` } });
    if (eu.status === 401 || eu.status === 403 || eu.status === 400) return { ok: false, motivo: "O Mercado Pago não aceitou o Access Token. Copie de novo, inteiro." };
    if (eu.status !== 200) return semInternet("O Mercado Pago");
    const meios = await pedir(`https://api.mercadopago.com/v1/payment_methods?public_key=${encodeURIComponent(publica)}`);
    if (meios.status >= 400 && meios.status < 500) return { ok: false, motivo: "O Access Token está certo, mas a Public Key não. Copie de novo." };
    const c = eu.corpo as { nickname?: string; email?: string };
    return { ok: true, dados: { conta: c.email || c.nickname || "sua conta", teste: token.startsWith("TEST-") || publica.startsWith("TEST-") } };
  } catch {
    return semInternet("O Mercado Pago");
  }
}

const dominioDefinido = () => !MARCA.dominio.endsWith(".invalid");
export const dominioDeEmail = () => (dominioDefinido() ? `mail.${MARCA.dominio}` : "");

type DominioResend = { id: string; name: string; status: string; records?: { type: string; name: string; value: string; priority?: number }[] };
const resend = (caminho: string, token: string, init: RequestInit = {}) =>
  pedir(`https://api.resend.com${caminho}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });

/** Chave certa, e o domínio de envio já cadastrado lá (cria se faltar) com os registros para copiar. */
export async function prepararEmail(token: string): Promise<Resposta<{ dominio: Dominio | null; soEnvio: boolean }>> {
  try {
    const lista = await resend("/domains", token);
    const nomeErro = (lista.corpo as { name?: string } | null)?.name;
    if (nomeErro === "restricted_api_key") return { ok: true, dados: { dominio: null, soEnvio: true } };
    if (lista.status === 400 || lista.status === 401 || lista.status === 403) return { ok: false, motivo: "O Resend não aceitou esta chave. Copie de novo, inteira." };
    if (lista.status !== 200) return semInternet("O Resend");
    const nome = dominioDeEmail();
    if (!nome) return { ok: true, dados: { dominio: null, soEnvio: false } };
    const achado = ((lista.corpo as { data?: DominioResend[] }).data ?? []).find((d) => d.name === nome);
    const d = achado
      ? await resend(`/domains/${achado.id}`, token)
      : await resend("/domains", token, { method: "POST", body: JSON.stringify({ name: nome, region: "sa-east-1" }) });
    if (d.status >= 400) {
      const msg = (d.corpo as { message?: string } | null)?.message ?? "";
      return { ok: false, motivo: `A chave está certa, mas o Resend não cadastrou ${nome}${msg ? `: ${msg}` : "."}` };
    }
    const r = d.corpo as DominioResend;
    // O Resend devolve o nome sem o domínio principal quando ele é um subdomínio; o painel de DNS pede assim.
    return { ok: true, dados: { soEnvio: false, dominio: { id: r.id, nome, pronto: r.status === "verified", registros: (r.records ?? []).map((x) => ({ tipo: x.type, nome: x.name, valor: x.value, prioridade: x.priority })) } } };
  } catch {
    return semInternet("O Resend");
  }
}

export async function pedirVerificacaoEmail(token: string, id: string) {
  await resend(`/domains/${encodeURIComponent(id)}/verify`, token, { method: "POST" }).catch(() => null);
}

export async function testarClaude(token: string): Promise<Resposta<null>> {
  try {
    const r = await pedir("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": token, "anthropic-version": "2023-06-01" } });
    if (r.status === 200) return { ok: true, dados: null };
    if (r.status === 401 || r.status === 403) return { ok: false, motivo: "A Anthropic não aceitou esta chave. Copie de novo, inteira." };
    return semInternet("A Anthropic");
  } catch {
    return semInternet("A Anthropic");
  }
}

/** Só o token: a zona, a conta e o alvo de validação a gente acha pelo domínio. */
export async function acharCloudflare(token: string): Promise<Resposta<{ zona: string; conta: string; alvo: string }>> {
  if (!dominioDefinido()) return { ok: false, motivo: "Defina o seu domínio antes: ele entra quando você coloca o sistema no ar." };
  const cabecalho = { headers: { Authorization: `Bearer ${token}` } };
  try {
    const z = await pedir(`https://api.cloudflare.com/client/v4/zones?name=${encodeURIComponent(MARCA.dominio)}`, cabecalho);
    if (z.status === 400 || z.status === 401 || z.status === 403) return { ok: false, motivo: "O Cloudflare não aceitou este token. Confira as permissões e copie de novo." };
    if (z.status !== 200) return semInternet("O Cloudflare");
    const zona = (z.corpo as { result?: { id: string; account: { id: string } }[] }).result?.[0];
    if (!zona) return { ok: false, motivo: `O token funciona, mas não enxerga ${MARCA.dominio}. Crie o token para essa zona.` };
    const u = await pedir(`https://api.cloudflare.com/client/v4/zones/${zona.id}/dcv_delegation/uuid`, cabecalho);
    const uuid = (u.corpo as { result?: { uuid?: string } } | null)?.result?.uuid;
    if (!uuid) return { ok: false, motivo: "Falta a permissão SSL and Certificates > Edit no token." };
    return { ok: true, dados: { zona: zona.id, conta: zona.account.id, alvo: `${uuid}.dcv.cloudflare.com` } };
  } catch {
    return semInternet("O Cloudflare");
  }
}

/** O desafio resolvido na tela prova que as duas chaves combinam: sem isso, um erro trancaria o login. */
export async function testarCaptcha(segredo: string, resposta: string): Promise<Resposta<null>> {
  try {
    const r = await pedir("https://api.hcaptcha.com/siteverify", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ secret: segredo, response: resposta }).toString() });
    if ((r.corpo as { success?: boolean } | null)?.success) return { ok: true, dados: null };
    return r.status >= 500 ? semInternet("O hCaptcha") : { ok: false, motivo: "O Secret não combina com a Site key. Confira os dois e resolva o desafio de novo." };
  } catch {
    return semInternet("O hCaptcha");
  }
}

/** O Cloudflare está na frente do site? Ele assina cada resposta com o cf-ray. */
export async function temProtecao(): Promise<Resposta<boolean>> {
  if (!dominioDefinido()) return { ok: false, motivo: "Defina o seu domínio antes: ele entra quando você coloca o sistema no ar." };
  try {
    const r = await fetch(`https://${MARCA.dominio}/login`, { method: "HEAD", cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(ESPERA) });
    return { ok: true, dados: r.headers.has("cf-ray") };
  } catch {
    return { ok: false, motivo: `Não consegui abrir https://${MARCA.dominio}. Se acabou de mudar, espere alguns minutos.` };
  }
}

export type Ligadas = { pagamento: boolean; webhook: boolean; email: boolean; ia: boolean; captcha: boolean; cloudflare: boolean };
export function ligadas(): Ligadas {
  return {
    pagamento: Boolean(chave("MP_ACCESS_TOKEN") && chave("NEXT_PUBLIC_MP_PUBLIC_KEY")),
    webhook: Boolean(chave("MP_WEBHOOK_SECRET")),
    email: Boolean(chave("RESEND_API_KEY")),
    ia: Boolean(chave("ANTHROPIC_API_KEY")),
    captcha: Boolean(chave("NEXT_PUBLIC_HCAPTCHA_SITE_KEY") && chave("HCAPTCHA_SECRET_KEY")),
    cloudflare: Boolean(chave("CLOUDFLARE_API_TOKEN") && chave("CLOUDFLARE_ZONE_ID")),
  };
}
