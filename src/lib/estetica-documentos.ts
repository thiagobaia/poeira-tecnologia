import { templatesAnamneseParaSubSegmento } from "@/lib/anamnese-templates-padrao";
import { templatesTermoParaSubSegmento } from "@/lib/termos-templates-padrao";
import type { Prisma } from "@/generated/prisma/client";

type DocumentosDb = {
  anamneseTemplate: {
    findMany: (args: {
      where: { accountId: string };
      select: { nome: true };
    }) => Promise<Array<{ nome: string }>>;
    createMany: (args: { data: Prisma.AnamneseTemplateCreateManyInput[] }) => Promise<unknown>;
  };
  termoTemplate: {
    findMany: (args: {
      where: { accountId: string };
      select: { titulo: true };
    }) => Promise<Array<{ titulo: string }>>;
    createMany: (args: { data: Prisma.TermoTemplateCreateManyInput[] }) => Promise<unknown>;
  };
};

export async function seedDocumentosEstetica(
  db: DocumentosDb,
  accountId: string,
  nicho: string,
  subSegmento: string | null,
) {
  if (nicho !== "ESTETICA") return;

  const [anamnesesExistentes, termosExistentes] = await Promise.all([
    db.anamneseTemplate.findMany({
      where: { accountId },
      select: { nome: true },
    }),
    db.termoTemplate.findMany({
      where: { accountId },
      select: { titulo: true },
    }),
  ]);

  const nomesAnamnese = new Set(anamnesesExistentes.map((item) => item.nome));
  const titulosTermo = new Set(termosExistentes.map((item) => item.titulo));

  const anamnesesNovas = templatesAnamneseParaSubSegmento(subSegmento)
    .filter((template) => !nomesAnamnese.has(template.nome))
    .map((template) => ({
      accountId,
      nicho: "ESTETICA" as const,
      subSegmento: template.subSegmentos ? subSegmento : null,
      nome: template.nome,
      perguntas: template.perguntas as unknown as Prisma.InputJsonValue,
      ativo: true,
    }));

  const termosNovos = templatesTermoParaSubSegmento(subSegmento)
    .filter((template) => !titulosTermo.has(template.titulo))
    .map((template) => ({
      accountId,
      nicho: "ESTETICA" as const,
      subSegmento: template.subSegmentos ? subSegmento : null,
      titulo: template.titulo,
      conteudo: template.conteudo,
      ativo: true,
    }));

  if (anamnesesNovas.length > 0) {
    await db.anamneseTemplate.createMany({ data: anamnesesNovas });
  }
  if (termosNovos.length > 0) {
    await db.termoTemplate.createMany({ data: termosNovos });
  }
}
