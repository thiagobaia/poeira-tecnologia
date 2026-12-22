"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { seedDocumentosEstetica } from "@/lib/estetica-documentos";
import {
  parsePerguntasAnamnese,
  parseRespostasAnamnese,
  validarRespostasAnamnese,
  type PerguntaAnamnese,
  type RespostasAnamneseMap,
} from "@/lib/anamnese-tipos";
import { isNichoEstetica } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { getUnidadeNichoContext } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";

export type DocumentoActionState = {
  success: boolean;
  message: string;
};

async function requireContaEstetica(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const contexto = await getUnidadeNichoContext(account.id);
  const nicho = contexto.nicho ?? account.nicho;

  if (!isNichoEstetica(nicho)) {
    throw new Error("Recurso disponível apenas para estética.");
  }

  await seedDocumentosEstetica(
    prisma,
    account.id,
    "ESTETICA",
    contexto.subSegmento,
  );

  return { account, contexto };
}

function revalidateFicha(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/clientes"));
  revalidatePath(getTenantAppPath(tenantSlug, "/configuracoes"));
  revalidatePath(getTenantAppPath(tenantSlug, "/atendimentos"));
}

export async function buscarStatusFichaEstetica(
  tenantSlug: string,
  clienteId: string,
) {
  const { account } = await requireContaEstetica(tenantSlug);

  const cliente = await prisma.cliente.findFirst({
    where: { id: clienteId, accountId: account.id },
    select: { id: true },
  });
  if (!cliente) return { temAnamnese: false, temTermo: false };

  const [anamnese, termo] = await Promise.all([
    prisma.anamneseResposta.count({ where: { clienteId } }),
    prisma.termoAceite.count({ where: { clienteId, aceito: true } }),
  ]);

  return { temAnamnese: anamnese > 0, temTermo: termo > 0 };
}

export async function listarTemplatesAnamnese(tenantSlug: string) {
  const { account } = await requireContaEstetica(tenantSlug);

  const templates = await prisma.anamneseTemplate.findMany({
    where: { accountId: account.id },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      subSegmento: true,
      perguntas: true,
      ativo: true,
      atualizadoEm: true,
    },
  });

  return templates.map((template) => ({
    ...template,
    perguntas: parsePerguntasAnamnese(template.perguntas),
    atualizadoEm: template.atualizadoEm.toISOString(),
  }));
}

export async function salvarTemplateAnamnese(
  tenantSlug: string,
  input: {
    id?: string;
    nome: string;
    perguntas: PerguntaAnamnese[];
  },
): Promise<DocumentoActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const nome = input.nome.trim();
  const perguntas = parsePerguntasAnamnese(input.perguntas);

  if (nome.length < 3) {
    return { success: false, message: "Informe um nome para o template." };
  }
  if (perguntas.length === 0) {
    return { success: false, message: "Adicione ao menos uma pergunta." };
  }

  const data = {
    nome,
    perguntas: perguntas.map((pergunta, index) => ({
      ...pergunta,
      ordem: index + 1,
    })),
  };

  if (input.id) {
    const existente = await prisma.anamneseTemplate.findFirst({
      where: { id: input.id, accountId: account.id },
      select: { id: true },
    });
    if (!existente) return { success: false, message: "Template não encontrado." };
    await prisma.anamneseTemplate.update({ where: { id: input.id }, data });
  } else {
    await prisma.anamneseTemplate.create({
      data: {
        accountId: account.id,
        nicho: "ESTETICA",
        ...data,
      },
    });
  }

  revalidateFicha(tenantSlug);
  return { success: true, message: "Template salvo." };
}

export async function alterarStatusTemplateAnamnese(
  tenantSlug: string,
  id: string,
  ativo: boolean,
): Promise<DocumentoActionState> {
  const { account } = await requireContaEstetica(tenantSlug);
  const existente = await prisma.anamneseTemplate.findFirst({
    where: { id, accountId: account.id },
    select: { id: true },
  });
  if (!existente) return { success: false, message: "Template não encontrado." };

  await prisma.anamneseTemplate.update({ where: { id }, data: { ativo } });
  revalidateFicha(tenantSlug);
  return {
    success: true,
    message: ativo ? "Template reativado." : "Template desativado.",
  };
}

export async function listarAnamnesesCliente(
  tenantSlug: string,
  clienteId: string,
) {
  const { account } = await requireContaEstetica(tenantSlug);

  const respostas = await prisma.anamneseResposta.findMany({
    where: { clienteId, cliente: { accountId: account.id } },
    orderBy: { preenchidoEm: "desc" },
    select: {
      id: true,
      observacoes: true,
      preenchidoEm: true,
      respostas: true,
      template: { select: { id: true, nome: true, perguntas: true } },
    },
  });

  return respostas.map((item) => ({
    id: item.id,
    templateId: item.template.id,
    templateNome: item.template.nome,
    observacoes: item.observacoes,
    preenchidoEm: item.preenchidoEm.toISOString(),
    perguntas: parsePerguntasAnamnese(item.template.perguntas),
    respostas: parseRespostasAnamnese(item.respostas),
  }));
}

export async function salvarAnamneseResposta(
  tenantSlug: string,
  input: {
    clienteId: string;
    templateId: string;
    respostas: RespostasAnamneseMap;
    observacoes?: string;
  },
): Promise<DocumentoActionState> {
  const { account, contexto } = await requireContaEstetica(tenantSlug);
  const unidadeId = contexto.unidadeId;
  if (!unidadeId) {
    return { success: false, message: "Unidade não encontrada." };
  }

  const [cliente, template] = await Promise.all([
    prisma.cliente.findFirst({
      where: { id: input.clienteId, accountId: account.id },
      select: { id: true },
    }),
    prisma.anamneseTemplate.findFirst({
      where: { id: input.templateId, accountId: account.id, ativo: true },
    }),
  ]);

  if (!cliente) return { success: false, message: "Cliente não encontrado." };
  if (!template) return { success: false, message: "Template não encontrado." };

  const perguntas = parsePerguntasAnamnese(template.perguntas);
  const erro = validarRespostasAnamnese(perguntas, input.respostas);
  if (erro) return { success: false, message: erro };

  await prisma.anamneseResposta.create({
    data: {
      templateId: template.id,
      clienteId: cliente.id,
      unidadeId,
      respostas: input.respostas,
      observacoes: input.observacoes?.trim() || null,
    },
  });

  revalidateFicha(tenantSlug);
  return { success: true, message: "Anamnese registrada." };
}
