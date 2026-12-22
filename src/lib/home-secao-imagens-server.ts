import { cache } from "react";
import {
  HOME_SECAO_FALLBACKS,
  HOME_SECAO_IDS,
  grupoHomeSecaoVazio,
  isHomeSecaoId,
  type HomeSecaoId,
  type HomeSecaoImagemItem,
} from "@/lib/home-secao-imagens";
import { prisma } from "@/lib/prisma";

export async function listarHomeSecaoImagensAdmin(): Promise<
  Record<HomeSecaoId, HomeSecaoImagemItem[]>
> {
  const grouped = grupoHomeSecaoVazio();

  try {
    const rows = await prisma.homeSecaoImagem.findMany({
      where: { ativa: true },
      orderBy: [{ ordem: "asc" }, { createdAt: "asc" }],
      select: { id: true, secao: true, url: true, ordem: true },
    });

    for (const row of rows) {
      if (!isHomeSecaoId(row.secao) || !row.url) continue;
      grouped[row.secao].push({
        id: row.id,
        secao: row.secao,
        url: row.url,
        ordem: row.ordem,
      });
    }
  } catch (error) {
    console.error("Falha ao listar imagens da home:", error);
  }

  return grouped;
}

export const obterHomeSecaoImagensComFallback = cache(async () => {
  const grouped = await listarHomeSecaoImagensAdmin();
  const result = {} as Record<HomeSecaoId, string[]>;

  for (const secao of HOME_SECAO_IDS) {
    const urls = grouped[secao].map((item) => item.url).filter(Boolean);
    result[secao] =
      urls.length > 0 ? urls : [HOME_SECAO_FALLBACKS[secao]];
  }

  return result;
});
