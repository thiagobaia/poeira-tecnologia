import { prisma } from "@/lib/prisma";
import { MARCA } from "@/marca";

/**
 * Os segmentos que o dono vende. Quem manda é Admin > Configurações > "Segmentos que você vende":
 * desligado some da one page, do cadastro, do login, do rodapé e do mapa do site, e a página dele volta para o início.
 * O que veio marcado na montagem (MARCA.nichos) é só o ponto de partida da instalação.
 */
export const SEGMENTOS = [
  { nicho: "BARBEARIA", id: "barbearia", nome: "Barbearia", href: "/sistema-para-barbearia" },
  { nicho: "PETSHOP", id: "petshop", nome: "Pet shop", href: "/sistema-para-pet-shop" },
  { nicho: "ESTETICA", id: "estetica", nome: "Estética", href: "/sistema-para-estetica" },
] as const;

export type Segmento = (typeof SEGMENTOS)[number];
export type SegmentoNicho = Segmento["nicho"];

const filtrar = (lista: readonly string[]) => SEGMENTOS.filter((s) => lista.includes(s.nicho));

export async function segmentosLigados(): Promise<Segmento[]> {
  let salvos: readonly string[] = MARCA.nichos;
  try {
    const linha = await prisma.platformConfig.findUnique({ where: { id: "singleton" }, select: { nichosDisponiveis: true } });
    if (linha) salvos = linha.nichosDisponiveis;
  } catch {
    // Banco fora do ar: vale o que veio na montagem.
  }
  const ligados = filtrar(salvos);
  return ligados.length ? ligados : [...SEGMENTOS];
}
