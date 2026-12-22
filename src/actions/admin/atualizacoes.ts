"use server";

import { revalidatePath } from "next/cache";

import { chamar, conexao, consultarLoja, lembrar, lerLink } from "@/lib/atualizacoes";
import { requireSuperAdminAction } from "@/lib/auth-guards";

export type PixBonus = { valor: number; copia: string; qr: string };

/** Pix do bônus, gerado na loja e mostrado aqui. */
export async function gerarPixBonus(): Promise<{ pix: PixBonus } | { erro: string }> {
  await requireSuperAdminAction();
  const c = await conexao();
  if (!c) return { erro: "Este sistema ainda não está ligado à sua compra." };
  try {
    const r = await chamar(c, "/api/loja/upgrade", { method: "POST", segundos: 25 });
    const j = (await r.json()) as Partial<PixBonus> & { erro?: string };
    if (!r.ok || !j.copia || !j.qr || !j.valor) return { erro: j.erro ?? "O Pix não saiu. Tente de novo." };
    return { pix: { valor: j.valor, copia: j.copia, qr: j.qr } };
  } catch {
    return { erro: "A loja não respondeu. Tente de novo em instantes." };
  }
}

/** O Pix já caiu? */
export async function bonusLiberado(): Promise<boolean> {
  await requireSuperAdminAction();
  const s = await consultarLoja();
  return s.tipo === "ok" && s.loja.liberado;
}

/** Sistema antigo, sem o acesso no .env: o dono cola o link da compra uma vez. */
export async function ligarCompra(link: string): Promise<{ erro?: string }> {
  await requireSuperAdminAction();
  const c = lerLink(String(link ?? ""));
  if (!c) return { erro: "Cole o link inteiro, do jeito que chegou no e-mail da compra." };
  const s = await consultarLoja(c);
  if (s.tipo === "fora") return { erro: "A loja não respondeu. Tente de novo em instantes." };
  if (s.tipo !== "ok") return { erro: "Este link não abriu nenhuma compra. Confira se copiou inteiro." };
  await lembrar(c);
  revalidatePath("/admin/atualizacoes");
  return {};
}
