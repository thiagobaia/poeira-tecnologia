"use server";

import { revalidatePath } from "next/cache";

import { limparParametro } from "@/lib/afiliado-ref";
import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { prisma } from "@/lib/prisma";

type Resultado = { ok: true } | { ok: false; erro: string };

export type LinkParaSalvar = {
  nome: string;
  destino: string;
  sub?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
};

const LIMITE_LINKS = 200;

export async function salvarLinkAfiliado(entrada: LinkParaSalvar): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo para salvar." };
  const nome = (entrada.nome ?? "").trim().slice(0, 80);
  if (!nome) return { ok: false, erro: "Dê um nome ao link (ex.: Meta · pet · vídeo A)." };
  const destino = typeof entrada.destino === "string" ? entrada.destino.trim() : "";
  if (!destino.startsWith("/") || destino.startsWith("//") || destino.length > 200) {
    return { ok: false, erro: "Destino inválido." };
  }
  const total = await prisma.afiliadoLink.count({ where: { afiliadoId: dados.afiliado.id } });
  if (total >= LIMITE_LINKS) return { ok: false, erro: `Limite de ${LIMITE_LINKS} links salvos. Exclua os que não usa mais.` };

  await prisma.afiliadoLink.create({
    data: {
      afiliadoId: dados.afiliado.id,
      nome,
      destino,
      sub: limparParametro(entrada.sub, 100),
      utmSource: limparParametro(entrada.utm_source),
      utmMedium: limparParametro(entrada.utm_medium),
      utmCampaign: limparParametro(entrada.utm_campaign),
      utmContent: limparParametro(entrada.utm_content),
      utmTerm: limparParametro(entrada.utm_term),
    },
  });
  revalidatePath("/afiliados/painel/links");
  return { ok: true };
}

export async function excluirLinkAfiliado(id: string): Promise<Resultado> {
  const dados = await afiliadoDaSessao();
  if (!dados) return { ok: false, erro: "Entre de novo para excluir." };
  const r = await prisma.afiliadoLink.deleteMany({ where: { id, afiliadoId: dados.afiliado.id } });
  if (r.count === 0) return { ok: false, erro: "Link não encontrado." };
  revalidatePath("/afiliados/painel/links");
  return { ok: true };
}
