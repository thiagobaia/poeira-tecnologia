"use server";

import { revalidatePath } from "next/cache";

import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { enfileirarPostback, EVENTOS_POSTBACK, novoSegredo, problemaNaUrl } from "@/lib/afiliados/postback";
import { prisma } from "@/lib/prisma";

type Resultado = { ok: true; mensagem: string } | { ok: false; erro: string };
const CAMINHO = "/afiliados/painel/configuracoes";

export async function salvarPostback(url: string, eventos: string[]): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo para salvar." };
  const limpa = (url ?? "").trim();
  const evs = EVENTOS_POSTBACK.filter((e) => eventos?.includes(e));

  if (!limpa) {
    await prisma.afiliado.update({ where: { id: dados.afiliado.id }, data: { postbackUrl: null, postbackEventos: [] } });
    revalidatePath(CAMINHO);
    return { ok: true, mensagem: "Postback desligado." };
  }
  const problema = await problemaNaUrl(limpa);
  if (problema) return { ok: false, erro: problema };
  if (evs.length === 0) return { ok: false, erro: "Escolha pelo menos um evento." };

  await prisma.afiliado.update({
    where: { id: dados.afiliado.id },
    data: { postbackUrl: limpa, postbackEventos: evs, ...(dados.afiliado.postbackSegredo ? {} : { postbackSegredo: novoSegredo() }) },
  });
  revalidatePath(CAMINHO);
  return { ok: true, mensagem: "Postback salvo." };
}

export async function trocarSegredoPostback(): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo." };
  await prisma.afiliado.update({ where: { id: dados.afiliado.id }, data: { postbackSegredo: novoSegredo() } });
  revalidatePath(CAMINHO);
  return { ok: true, mensagem: "Chave nova gerada. Atualize no seu servidor." };
}

export async function enviarPostbackTeste(): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo." };
  if (!dados.afiliado.postbackUrl) return { ok: false, erro: "Salve a URL antes de testar." };
  await enfileirarPostback(dados.afiliado.id, "teste", null, { sub: "teste", valor: 0 });
  revalidatePath(CAMINHO);
  return { ok: true, mensagem: "Teste enviado. Veja o resultado no registro abaixo." };
}
