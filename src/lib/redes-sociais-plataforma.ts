import { z } from "zod";

/** Redes que o rodapé do site da Poeira Tecnologia (não dos clientes: ver redes-sociais.ts) sabe mostrar (ícone + link montado pelo usuário). */
export const REDES = {
  instagram: { nome: "Instagram", url: (u: string) => `https://instagram.com/${u}`, arroba: true },
  tiktok: { nome: "TikTok", url: (u: string) => `https://www.tiktok.com/@${u}`, arroba: true },
  youtube: { nome: "YouTube", url: (u: string) => `https://www.youtube.com/@${u}`, arroba: true },
  facebook: { nome: "Facebook", url: (u: string) => `https://facebook.com/${u}`, arroba: false },
  linkedin: { nome: "LinkedIn", url: (u: string) => `https://www.linkedin.com/company/${u}`, arroba: false },
  x: { nome: "X (Twitter)", url: (u: string) => `https://x.com/${u}`, arroba: true },
  whatsapp: { nome: "WhatsApp", url: (u: string) => `https://wa.me/${u}`, arroba: false },
} as const;

export type RedeId = keyof typeof REDES;

export const REDE_IDS = Object.keys(REDES) as RedeId[];

export type RedeSocial = { rede: RedeId; usuario: string };

export const REDES_PADRAO: RedeSocial[] = [];

export const MAX_REDES = 8;

/**
 * Aceita "@usuario", "usuario" ou o link inteiro do perfil e guarda só o usuário.
 * No WhatsApp guarda só os dígitos do número.
 */
export function normalizarUsuario(rede: RedeId, valor: string): string {
  let v = valor.trim();
  if (rede === "whatsapp") return v.replace(/\D/g, "");
  v = v.replace(/^https?:\/\/[^/]+\//i, "");
  v = v.replace(/^(company|in|c)\//i, "");
  v = v.replace(/^@/, "");
  return v.split(/[/?#]/)[0] ?? "";
}

const itemSchema = z.object({
  rede: z.enum(REDE_IDS as [RedeId, ...RedeId[]]),
  usuario: z.string().trim().min(1).max(100),
});

export const redesSociaisSchema = z.array(itemSchema).max(MAX_REDES);

/** Lê o JSON salvo; qualquer coisa inválida cai no padrão. */
export function lerRedesSociais(valor: unknown): RedeSocial[] {
  if (valor == null) return REDES_PADRAO;
  const r = redesSociaisSchema.safeParse(valor);
  return r.success ? r.data : REDES_PADRAO;
}

export function linkRede({ rede, usuario }: RedeSocial): string {
  return REDES[rede].url(usuario);
}

export function rotuloRede({ rede, usuario }: RedeSocial): string {
  if (rede === "whatsapp") return "WhatsApp";
  return REDES[rede].arroba ? `@${usuario}` : usuario;
}
