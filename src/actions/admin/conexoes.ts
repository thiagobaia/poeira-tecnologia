"use server";

import { revalidatePath } from "next/cache";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { chave, salvarChaves, type NomeChave } from "@/lib/chaves";
import {
  acharCloudflare, dominioDeEmail, pedirVerificacaoEmail, prepararEmail, temProtecao, testarCaptcha, testarClaude, testarMercadoPago, type Dominio,
} from "@/lib/conexoes";
import { enviarEmail } from "@/lib/email";
import { MARCA } from "@/marca";

export type Retorno = { ok: boolean; texto: string; dominio?: Dominio | null };

const erro = (texto: string): Retorno => ({ ok: false, texto });
const limpa = (v: unknown) => String(v ?? "").replace(/["'`\s]/g, "").slice(0, 400);

function guardar(novas: Partial<Record<NomeChave, string>>, texto: string, extra: Partial<Retorno> = {}): Retorno {
  try {
    salvarChaves(novas);
  } catch {
    return erro("A chave está certa, mas não consegui gravar no .env. Confira se a pasta do sistema permite escrita.");
  }
  revalidatePath("/admin", "layout");
  return { ok: true, texto, ...extra };
}

export async function ligarPagamento(token: string, publica: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const [t, p] = [limpa(token) || chave("MP_ACCESS_TOKEN"), limpa(publica) || chave("NEXT_PUBLIC_MP_PUBLIC_KEY")];
  if (!t || !p) return erro("Faltou uma das duas chaves.");
  const r = await testarMercadoPago(t, p);
  if (!r.ok) return erro(r.motivo);
  return guardar({ MP_ACCESS_TOKEN: t, NEXT_PUBLIC_MP_PUBLIC_KEY: p },
    r.dados.teste ? `Ligado em modo de teste (${r.dados.conta}). Para cobrar de verdade, use as credenciais de produção.` : `Ligado. O dinheiro cai em ${r.dados.conta}.`);
}

export async function ligarAvisoPagamento(segredo: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const s = limpa(segredo);
  if (!/^[0-9a-f]{64}$/i.test(s)) return erro("A assinatura secreta tem 64 letras e números. Copie de novo.");
  return guardar({ MP_WEBHOOK_SECRET: s }, "Ligado. O pagamento aparece na hora.");
}

export async function ligarEmail(token: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const t = limpa(token) || chave("RESEND_API_KEY");
  if (!t) return erro("Cole a chave do Resend.");
  const r = await prepararEmail(t);
  if (!r.ok) return erro(r.motivo);
  const { dominio, soEnvio } = r.dados;
  const texto = soEnvio ? "Chave ligada. Ela só envia: confira no Resend se o domínio está verificado."
    : !dominio ? "Chave ligada. Falta o domínio: quando o sistema estiver no ar, volte aqui."
    : dominio.pronto ? "Ligado. O sistema já envia e-mails."
    : "Chave ligada. Falta criar estes registros no seu domínio.";
  return guardar({ RESEND_API_KEY: t }, texto, { dominio });
}

export async function conferirEmail(): Promise<Retorno> {
  await requireSuperAdminAction();
  const t = chave("RESEND_API_KEY");
  const antes = await prepararEmail(t);
  if (!antes.ok) return erro(antes.motivo);
  if (antes.dados.dominio && !antes.dados.dominio.pronto) await pedirVerificacaoEmail(t, antes.dados.dominio.id);
  const r = antes.dados.dominio?.pronto ? antes : await prepararEmail(t);
  if (!r.ok) return erro(r.motivo);
  const d = r.dados.dominio;
  return { ok: Boolean(d?.pronto), dominio: d, texto: d?.pronto ? "Verificado. O sistema já envia e-mails." : "Ainda não apareceu. O domínio leva de minutos a algumas horas: pode sair daqui e voltar depois." };
}

export async function enviarEmailDeTeste(): Promise<Retorno> {
  const sessao = await requireSuperAdminAction();
  const para = sessao.user.email ?? MARCA.email;
  if (!dominioDeEmail()) return erro("Falta o domínio: ele entra quando você coloca o sistema no ar.");
  try {
    const r = await enviarEmail({ para, assunto: `${MARCA.empresa}: e-mail funcionando`, html: "<p>Chegou. Os e-mails do seu sistema estão funcionando.</p>" });
    return r.error ? erro("O Resend não enviou. Confira se o domínio já está verificado.") : { ok: true, texto: `Enviado para ${para}. Confira também o spam.` };
  } catch {
    return erro("O Resend não respondeu. Tente de novo.");
  }
}

export async function ligarIa(token: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const t = limpa(token);
  if (!t) return erro("Cole a chave.");
  const r = await testarClaude(t);
  return r.ok ? guardar({ ANTHROPIC_API_KEY: t }, "Ligada. A IA já responde no painel.") : erro(r.motivo);
}

export async function ligarCaptcha(site: string, segredo: string, resposta: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const [k, s] = [limpa(site), limpa(segredo)];
  if (!k || !s || !resposta) return erro("Cole as duas chaves e resolva o desafio.");
  const r = await testarCaptcha(s, String(resposta).slice(0, 8000));
  return r.ok ? guardar({ NEXT_PUBLIC_HCAPTCHA_SITE_KEY: k, HCAPTCHA_SECRET_KEY: s }, "Ligado. O login agora barra robôs.") : erro(r.motivo);
}

export async function ligarCloudflare(token: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const t = limpa(token);
  if (!t) return erro("Cole o token.");
  const r = await acharCloudflare(t);
  if (!r.ok) return erro(r.motivo);
  return guardar({ CLOUDFLARE_API_TOKEN: t, CLOUDFLARE_ZONE_ID: r.dados.zona, CLOUDFLARE_ACCOUNT_ID: r.dados.conta, CLOUDFLARE_DCV_TARGET: r.dados.alvo }, "Ligado. Achei a zona e a conta sozinho.");
}

export async function conferirProtecao(): Promise<Retorno> {
  await requireSuperAdminAction();
  const r = await temProtecao();
  if (!r.ok) return erro(r.motivo);
  return r.dados ? { ok: true, texto: "Protegido. O Cloudflare está na frente do seu site." } : erro("O site abre, mas ainda direto na VPS. Confira se as duas nuvens estão laranja e espere uns minutos.");
}

const GRUPOS: Record<string, NomeChave[]> = {
  pagamento: ["MP_ACCESS_TOKEN", "NEXT_PUBLIC_MP_PUBLIC_KEY", "MP_WEBHOOK_SECRET"],
  email: ["RESEND_API_KEY"],
  ia: ["ANTHROPIC_API_KEY"],
  captcha: ["NEXT_PUBLIC_HCAPTCHA_SITE_KEY", "HCAPTCHA_SECRET_KEY"],
  cloudflare: ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_DCV_TARGET"],
};

export async function desligar(id: string): Promise<Retorno> {
  await requireSuperAdminAction();
  const nomes = Object.hasOwn(GRUPOS, id) ? GRUPOS[id] : null;
  if (!nomes) return erro("Não achei esta conexão.");
  return guardar(Object.fromEntries(nomes.map((n) => [n, ""])), "Desligado.");
}
