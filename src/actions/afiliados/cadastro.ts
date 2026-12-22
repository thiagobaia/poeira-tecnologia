"use server";

import { AfiliadoStatus, UserRole } from "@/generated/prisma/client";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { auth, signIn } from "@/lib/auth";
import { limiteCadastroRapidoEstourado } from "@/lib/cadastro-rapido";
import { ipDaRequisicao } from "@/lib/legal";
import { verificarHcaptcha } from "@/lib/hcaptcha";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { z } from "zod";

export type AfiliadoCadastroState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const schema = z.object({
  nome: z.string().min(2, "Nome muito curto"),
  email: z.string().email("E-mail inválido"),
  telefone: z.string().optional(),
  senha: z.string().min(8, "Mínimo 8 caracteres"),
  codigoIndicacao: z
    .string()
    .min(3, "Mínimo 3 caracteres")
    .max(20, "Máximo 20 caracteres")
    .regex(/^[A-Z0-9]+$/, "Apenas letras maiúsculas e números"),
});

export async function cadastrarAfiliado(
  _prev: AfiliadoCadastroState,
  formData: FormData,
): Promise<AfiliadoCadastroState> {
  const captchaOk = await verificarHcaptcha(formData.get("hcaptchaToken") as string | null);
  if (!captchaOk) {
    return { success: false, message: "Verificação de segurança falhou" };
  }

  const raw = {
    nome: formData.get("nome"),
    email: formData.get("email"),
    telefone: formData.get("telefone") || undefined,
    senha: formData.get("senha"),
    codigoIndicacao: (formData.get("codigoIndicacao") as string)?.toUpperCase(),
  };

  const parsed = schema.safeParse(raw);

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { nome, email, telefone, senha, codigoIndicacao } = parsed.data;
  const emailNorm = email.toLowerCase();

  const emailExiste = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (emailExiste) {
    return {
      success: false,
      message: "Este e-mail já está cadastrado.",
      fieldErrors: { email: ["E-mail já cadastrado."] },
    };
  }

  const codigoExiste = await prisma.afiliado.findUnique({
    where: { codigoIndicacao },
  });
  if (codigoExiste) {
    return {
      success: false,
      message: "Este código já está em uso.",
      fieldErrors: { codigoIndicacao: ["Código já em uso."] },
    };
  }

  const senhaHash = await bcrypt.hash(senha, 12);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const platform = await getPlatformConfig();

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        nome,
        email: emailNorm,
        senha: senhaHash,
        role: UserRole.AFILIADO,
      },
    });

    await tx.afiliado.create({
      data: {
        userId: user.id,
        nome,
        email: emailNorm,
        telefone,
        codigoIndicacao,
        linkIndicacao: `${baseUrl}/?ref=${codigoIndicacao}`,
        status: AfiliadoStatus.ATIVO,
        nivel: 1,
        descontoMaximoCupom: platform.descontoMaximoCupom,
      },
    });
  });

  try {
    await signIn("credentials", {
      email: emailNorm,
      senha,
      redirect: false,
    });
  } catch (error) {
    if (!(error instanceof AuthError)) {
      throw error;
    }
  }

  await notificarAdmin({
    tipo: "NOVO_AFILIADO",
    titulo: `Novo afiliado: ${nome}`,
    url: "/admin#atividade",
  });

  return {
    success: true,
    message: "Conta criada com sucesso! Bem-vindo ao programa de afiliados.",
  };
}

const ativarSchema = z.object({
  codigoIndicacao: z
    .string()
    .min(3, "Mínimo 3 caracteres")
    .max(20, "Máximo 20 caracteres")
    .regex(/^[A-Z0-9]+$/, "Apenas letras maiúsculas e números"),
});

/**
 * Ativa o programa de afiliados na conta já logada — não cria User novo
 * nem altera a role atual (ver FIX-05: acesso por dados, não por role).
 */
export async function ativarAfiliadoContaLogada(
  _prev: AfiliadoCadastroState,
  formData: FormData,
): Promise<AfiliadoCadastroState> {
  const session = await auth();
  if (!session?.user) {
    return { success: false, message: "Faça login para continuar." };
  }

  const jaAfiliado = await prisma.afiliado.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (jaAfiliado) {
    return { success: true, message: "Você já é afiliado." };
  }

  const parsed = ativarSchema.safeParse({
    codigoIndicacao: (formData.get("codigoIndicacao") as string)?.toUpperCase(),
  });
  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique o código de indicação.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { codigoIndicacao } = parsed.data;
  const codigoExiste = await prisma.afiliado.findUnique({ where: { codigoIndicacao } });
  if (codigoExiste) {
    return {
      success: false,
      message: "Este código já está em uso.",
      fieldErrors: { codigoIndicacao: ["Código já em uso."] },
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { nome: true, email: true, telefone: true },
  });
  if (!user) return { success: false, message: "Usuário não encontrado." };

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const platform = await getPlatformConfig();

  await prisma.afiliado.create({
    data: {
      userId: session.user.id,
      nome: user.nome,
      email: user.email,
      telefone: user.telefone,
      codigoIndicacao,
      linkIndicacao: `${baseUrl}/?ref=${codigoIndicacao}`,
      status: AfiliadoStatus.ATIVO,
      nivel: 1,
      descontoMaximoCupom: platform.descontoMaximoCupom,
    },
  });

  await notificarAdmin({
    tipo: "NOVO_AFILIADO",
    titulo: `Novo afiliado: ${user.nome}`,
    url: "/admin#atividade",
  });

  return {
    success: true,
    message: "Programa de afiliados ativado na sua conta!",
  };
}

const rapidoSchema = z.object({
  nome: z.string().trim().min(2, "Digite seu nome.").max(80, "Nome muito longo."),
  email: z.email("E-mail inválido."),
  senha: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres.")
    .max(72, "Senha muito longa."),
  codigoIndicacao: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, "O código precisa de pelo menos 3 caracteres.")
    .max(20, "O código pode ter no máximo 20 caracteres.")
    .regex(/^[A-Z0-9]+$/, "Use só letras e números, sem espaço."),
  /** Honeypot: campo invisível que só robô preenche. */
  site: z.string().max(0).optional(),
});

export type AfiliadoRapidoState = {
  success: boolean;
  message: string;
  fieldErrors?: Partial<Record<"nome" | "email" | "senha" | "codigoIndicacao", string>>;
};

/**
 * Cadastro rápido da página /afiliados (sem captcha: honeypot + limite por
 * IP, como o cadastro da home). Cria o usuário afiliado já ativo; o login é
 * feito no navegador logo depois.
 */
export async function cadastrarAfiliadoRapido(entrada: unknown): Promise<AfiliadoRapidoState> {
  const parsed = rapidoSchema.safeParse(entrada);
  if (!parsed.success) {
    const erros = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Confira os campos destacados.",
      fieldErrors: {
        nome: erros.nome?.[0],
        email: erros.email?.[0],
        senha: erros.senha?.[0],
        codigoIndicacao: erros.codigoIndicacao?.[0],
      },
    };
  }
  const { nome, email, senha, codigoIndicacao, site } = parsed.data;
  if (site) return { success: false, message: "Não foi possível criar a conta." };

  const ip = await ipDaRequisicao();
  if (limiteCadastroRapidoEstourado(ip)) {
    return { success: false, message: "Muitas contas criadas daqui. Tente de novo mais tarde." };
  }

  const emailNorm = email.toLowerCase();
  const [emailExiste, codigoExiste] = await Promise.all([
    prisma.user.findUnique({ where: { email: emailNorm }, select: { id: true } }),
    prisma.afiliado.findUnique({ where: { codigoIndicacao }, select: { id: true } }),
  ]);
  if (emailExiste) {
    return {
      success: false,
      message: "Este e-mail já tem conta.",
      fieldErrors: { email: "Este e-mail já tem conta. Entre e ative o programa por lá." },
    };
  }
  if (codigoExiste) {
    return {
      success: false,
      message: "Este código já está em uso.",
      fieldErrors: { codigoIndicacao: "Esse código já é de outra pessoa. Tente outro." },
    };
  }

  const senhaHash = await bcrypt.hash(senha, 12);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const platform = await getPlatformConfig();

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { nome, email: emailNorm, senha: senhaHash, role: UserRole.AFILIADO },
      });
      await tx.afiliado.create({
        data: {
          userId: user.id,
          nome,
          email: emailNorm,
          codigoIndicacao,
          linkIndicacao: `${baseUrl}/?ref=${codigoIndicacao}`,
          status: AfiliadoStatus.ATIVO,
          nivel: 1,
          descontoMaximoCupom: platform.descontoMaximoCupom,
        },
      });
    });
  } catch (error) {
    console.error("[afiliados] cadastro rápido", error);
    return { success: false, message: "Não foi possível criar a conta. Tente novamente." };
  }

  await notificarAdmin({
    tipo: "NOVO_AFILIADO",
    titulo: `Novo afiliado: ${nome} (página de afiliados)`,
    url: "/admin#atividade",
  });

  return { success: true, message: "Conta de afiliado criada." };
}
