"use server";

import { AccountStatus, Prisma, UserRole } from "@/generated/prisma/client";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { enviarEmailCobrancaServico } from "@/lib/email";
import { gerarLinkCobrancaContrato } from "@/lib/servicos-pagamento";
import { prisma } from "@/lib/prisma";
import {
  CONTRATO_SERVICO_STATUS,
} from "@/lib/servicos-plataforma";
import {
  contratoServicoSchema,
  parseFaqsTexto,
  servicoPlataformaSchema,
  slugifyServicoPlataforma,
  statusContratoSchema,
} from "@/lib/validations/servico-plataforma";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";

export type ServicoPlataformaActionState = {
  success: boolean;
  message: string;
  servicoId?: string;
  contratoId?: string;
  linkPagamento?: string;
  fieldErrors?: Record<string, string[]>;
};

function flattenFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = [];
    errors[key].push(issue.message);
  }
  return errors;
}

function parseServicoForm(formData: FormData) {
  const nome = String(formData.get("nome") ?? "");
  const slugRaw = String(formData.get("slug") ?? "").trim();
  return {
    nome,
    slug: slugRaw || slugifyServicoPlataforma(nome),
    descricao: formData.get("descricao"),
    descricaoCurta: formData.get("descricaoCurta") ?? "",
    icone: formData.get("icone") ?? "",
    imagemCapa: formData.get("imagemCapa") ?? "",
    casesExemplos: formData.get("casesExemplos") ?? "",
    faqsTexto: formData.get("faqsTexto") ?? "",
    ativo: formData.get("ativo") ?? "true",
    destaque: formData.get("destaque") ?? "false",
    ordem: formData.get("ordem") ?? "0",
  };
}

function revalidateServicos(id?: string) {
  revalidatePath("/admin/servicos");
  revalidatePath("/servicos");
  if (id) revalidatePath(`/admin/servicos/${id}`);
}

export async function criarServicoPlataforma(
  _prev: ServicoPlataformaActionState,
  formData: FormData,
): Promise<ServicoPlataformaActionState> {
  await requireSuperAdminAction();
  const parsed = servicoPlataformaSchema.safeParse(parseServicoForm(formData));
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  try {
    const criado = await prisma.servicoPlataforma.create({
      data: {
        nome: parsed.data.nome,
        slug: parsed.data.slug,
        descricao: parsed.data.descricao,
        descricaoCurta: parsed.data.descricaoCurta,
        icone: parsed.data.icone,
        imagemCapa: parsed.data.imagemCapa,
        casesExemplos: parsed.data.casesExemplos,
        faqs: parseFaqsTexto(parsed.data.faqsTexto),
        ativo: parsed.data.ativo,
        destaque: parsed.data.destaque,
        ordem: parsed.data.ordem,
      },
    });
    revalidateServicos(criado.id);
    revalidatePath(`/servicos/${criado.slug}`);
    return { success: true, message: "Serviço criado.", servicoId: criado.id };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    if (code === "P2002") {
      return { success: false, message: "Este slug já está em uso." };
    }
    return { success: false, message: "Não foi possível criar o serviço." };
  }
}

export async function editarServicoPlataforma(
  _prev: ServicoPlataformaActionState,
  formData: FormData,
): Promise<ServicoPlataformaActionState> {
  await requireSuperAdminAction();
  const id = String(formData.get("id") ?? "");
  if (!id) return { success: false, message: "Serviço inválido." };

  const parsed = servicoPlataformaSchema.safeParse(parseServicoForm(formData));
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  try {
    const atualizado = await prisma.servicoPlataforma.update({
      where: { id },
      data: {
        nome: parsed.data.nome,
        slug: parsed.data.slug,
        descricao: parsed.data.descricao,
        descricaoCurta: parsed.data.descricaoCurta,
        icone: parsed.data.icone,
        imagemCapa: parsed.data.imagemCapa,
        casesExemplos: parsed.data.casesExemplos,
        faqs: parseFaqsTexto(parsed.data.faqsTexto),
        ativo: parsed.data.ativo,
        destaque: parsed.data.destaque,
        ordem: parsed.data.ordem,
      },
    });
    revalidateServicos(id);
    revalidatePath(`/servicos/${atualizado.slug}`);
    return { success: true, message: "Serviço atualizado.", servicoId: id };
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    if (code === "P2002") {
      return { success: false, message: "Este slug já está em uso." };
    }
    return { success: false, message: "Não foi possível salvar." };
  }
}

export async function alternarStatusServicoPlataforma(id: string) {
  await requireSuperAdminAction();
  const atual = await prisma.servicoPlataforma.findUnique({
    where: { id },
    select: { ativo: true, slug: true },
  });
  if (!atual) return { success: false, message: "Serviço não encontrado." };
  await prisma.servicoPlataforma.update({
    where: { id },
    data: { ativo: !atual.ativo },
  });
  revalidateServicos(id);
  revalidatePath(`/servicos/${atual.slug}`);
  return {
    success: true,
    message: atual.ativo ? "Serviço desativado." : "Serviço ativado.",
  };
}

const ACCOUNT_SELECT_CONTRATO = {
  id: true,
  email: true,
  nome: true,
  cpf: true,
  telefone: true,
  cep: true,
  logradouro: true,
  numero: true,
  createdAt: true,
} satisfies Prisma.AccountSelect;

/** Busca uma account pelo e-mail (ou pelo user vinculado) ou cria uma nova. */
async function resolverOuCriarClienteAvulso(dados: {
  nome: string;
  email: string;
  telefone?: string;
}) {
  const emailNormalizado = dados.email.toLowerCase();

  const existente = await prisma.account.findUnique({
    where: { email: emailNormalizado },
    select: ACCOUNT_SELECT_CONTRATO,
  });
  if (existente) {
    return existente;
  }

  const userExistente = await prisma.user.findUnique({
    where: { email: emailNormalizado },
    select: {
      id: true,
      accountId: true,
      senha: true,
      telefone: true,
    },
  });

  if (userExistente?.accountId) {
    const accountDoUser = await prisma.account.findUnique({
      where: { id: userExistente.accountId },
      select: ACCOUNT_SELECT_CONTRATO,
    });
    if (accountDoUser) {
      return accountDoUser;
    }
  }

  const senhaHash =
    userExistente?.senha ??
    (await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12));

  return prisma.$transaction(async (tx) => {
    const account = await tx.account.create({
      data: {
        nome: dados.nome,
        email: emailNormalizado,
        senha: senhaHash,
        telefone: dados.telefone ?? userExistente?.telefone,
        accountType: "CLIENTE",
        status: AccountStatus.ATIVO,
      },
      select: ACCOUNT_SELECT_CONTRATO,
    });

    if (userExistente) {
      if (!userExistente.accountId) {
        await tx.user.update({
          where: { id: userExistente.id },
          data: { accountId: account.id },
        });
      }
    } else {
      await tx.user.create({
        data: {
          accountId: account.id,
          nome: dados.nome,
          email: emailNormalizado,
          senha: senhaHash,
          telefone: dados.telefone,
          role: UserRole.CLIENT_ADMIN,
        },
      });
    }

    return account;
  });
}

export async function criarContratoServico(
  _prev: ServicoPlataformaActionState,
  formData: FormData,
): Promise<ServicoPlataformaActionState> {
  await requireSuperAdminAction();
  const parsed = contratoServicoSchema.safeParse({
    servicoId: formData.get("servicoId"),
    accountId: formData.get("accountId"),
    novoClienteNome: formData.get("novoClienteNome") ?? "",
    novoClienteEmail: formData.get("novoClienteEmail") ?? "",
    novoClienteTelefone: formData.get("novoClienteTelefone") ?? "",
    tipo: formData.get("tipo"),
    valor: formData.get("valor"),
    descricao: formData.get("descricao") ?? "",
    enviarEmail: formData.get("enviarEmail") ?? "false",
  });
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do contrato.",
      fieldErrors: flattenFieldErrors(parsed.error.issues),
    };
  }

  const servico = await prisma.servicoPlataforma.findUnique({
    where: { id: parsed.data.servicoId },
    select: { id: true, nome: true },
  });
  if (!servico) {
    return { success: false, message: "Serviço não encontrado." };
  }

  let account;
  try {
    account = parsed.data.accountId
      ? await prisma.account.findUnique({
          where: { id: parsed.data.accountId },
          select: ACCOUNT_SELECT_CONTRATO,
        })
      : await resolverOuCriarClienteAvulso({
          nome: parsed.data.novoClienteNome!,
          email: parsed.data.novoClienteEmail!,
          telefone: parsed.data.novoClienteTelefone,
        });
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    if (code === "P2002") {
      return {
        success: false,
        message: "Este e-mail já está em uso por outra conta.",
        fieldErrors: { novoClienteEmail: ["E-mail já cadastrado."] },
      };
    }
    return { success: false, message: "Não foi possível resolver o cliente." };
  }
  if (!account) {
    return { success: false, message: "Cliente não encontrado." };
  }

  const contrato = await prisma.contratoServico.create({
    data: {
      servicoId: servico.id,
      accountId: account.id,
      tipo: parsed.data.tipo,
      valor: new Prisma.Decimal(parsed.data.valor),
      descricao: parsed.data.descricao,
      status: "NEGOCIACAO",
    },
  });

  try {
    const cobranca = await gerarLinkCobrancaContrato({
      contratoId: contrato.id,
      conta: account,
      servicoNome: servico.nome,
      valor: parsed.data.valor,
      tipo: parsed.data.tipo,
    });

    if (parsed.data.enviarEmail) {
      await enviarEmailCobrancaServico({
        para: account.email,
        nome: account.nome,
        servicoNome: servico.nome,
        valor: parsed.data.valor,
        tipo: parsed.data.tipo,
        link: cobranca.link,
      });
    }

    revalidatePath("/admin/servicos/contratos");
    revalidatePath("/conta/servicos");
    revalidatePath("/conta/servicos/contratos");
    return {
      success: true,
      message: parsed.data.enviarEmail
        ? "Contrato criado e link enviado por e-mail."
        : "Contrato criado. Copie o link de pagamento.",
      contratoId: contrato.id,
      linkPagamento: cobranca.link,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao gerar cobrança.";
    revalidatePath("/admin/servicos/contratos");
    return {
      success: true,
      message: `Contrato criado, mas a cobrança falhou: ${message}`,
      contratoId: contrato.id,
    };
  }
}

export async function atualizarStatusContratoServico(
  contratoId: string,
  status: string,
) {
  await requireSuperAdminAction();
  const parsed = statusContratoSchema.safeParse(status);
  if (!parsed.success) return { success: false, message: "Status inválido." };
  if (!CONTRATO_SERVICO_STATUS.includes(parsed.data)) {
    return { success: false, message: "Status inválido." };
  }
  const anterior = await prisma.contratoServico.findUnique({
    where: { id: contratoId },
    select: { status: true, accountId: true, valor: true },
  });
  await prisma.contratoServico.update({
    where: { id: contratoId },
    data: { status: parsed.data },
  });
  if (
    parsed.data === "ATIVO" &&
    anterior &&
    anterior.status !== "ATIVO" &&
    anterior.status !== "CONCLUIDO"
  ) {
    if (Number(anterior.valor ?? 0) > 0) {
      const { gerarComissaoAfiliado } = await import("@/lib/afiliado-comissao");
      const agora = new Date();
      await gerarComissaoAfiliado({
        accountId: anterior.accountId,
        tipoOrigem: "SERVICO",
        origemId: contratoId,
        valorPago: Number(anterior.valor),
        mesReferencia: agora.getMonth() + 1,
        anoReferencia: agora.getFullYear(),
      });
    }
  }
  revalidatePath("/admin/servicos/contratos");
  revalidatePath("/conta/servicos");
  revalidatePath("/conta/servicos/contratos");
  return { success: true, message: "Status atualizado." };
}

export async function excluirContratoServico(contratoId: string) {
  await requireSuperAdminAction();
  const contrato = await prisma.contratoServico.findUnique({
    where: { id: contratoId },
    select: { id: true, status: true },
  });
  if (!contrato) {
    return { success: false, message: "Contrato não encontrado." };
  }
  try {
    await prisma.contratoServico.delete({ where: { id: contratoId } });
    revalidatePath("/admin/servicos/contratos");
    revalidatePath("/conta/servicos");
    revalidatePath("/conta/servicos/contratos");
    return { success: true, message: "Contrato excluído." };
  } catch (err) {
    console.error("excluirContratoServico", err);
    return {
      success: false,
      message: "Não foi possível excluir. Pode haver registros vinculados.",
    };
  }
}
