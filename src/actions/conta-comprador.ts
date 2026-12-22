"use server";

import { AccountStatus, UserRole } from "@/generated/prisma/client";
import { vincularAfiliadoPorCodigo } from "@/lib/afiliado-comissao";
import { codigoAfiliadoDoCookie } from "@/lib/afiliado-cookie-sessao";
import { auth } from "@/lib/auth";
import { limiteCadastroRapidoEstourado } from "@/lib/cadastro-rapido";
import { ipDaRequisicao, VERSAO_TERMOS_ATUAL } from "@/lib/legal";
import { cadastroPermitido, getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";

export type ContaCompradorState = {
  success: boolean;
  message: string;
  fieldErrors?: { nome?: string; email?: string; senha?: string };
};

const entradaSchema = z.object({
  nome: z
    .string()
    .transform((v) => v.replace(/<[^>]*>/g, "").trim())
    .pipe(z.string().min(2, "Digite seu nome.").max(80, "Nome muito longo.")),
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido.")),
  senha: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres.")
    .max(72, "Senha muito longa."),
  /** Honeypot: campo invisível que só robô preenche. */
  site: z.string().max(0).optional(),
  /** Conta da Central (sem nicho): já nasce com os dias grátis do teste. */
  central: z.boolean().optional(),
});

/**
 * Conta de quem quer comprar uma ferramenta ou acompanhar um contrato: nome,
 * e-mail e senha, numa tela só. Sem captcha (como o cadastro da home):
 * honeypot + limite por IP. O navegador faz o login logo em seguida.
 */
export async function criarContaComprador(entrada: unknown): Promise<ContaCompradorState> {
  const config = await getPlatformConfig();
  const ehCentral = Boolean((entrada as { central?: unknown } | null)?.central === true);
  // A conta da Central é teste do produto (como os nichos); a de comprador, não.
  const gate = cadastroPermitido(config, ehCentral ? "nichos" : "cliente");
  if (!gate.permitido) {
    return { success: false, message: gate.mensagem ?? "Cadastros temporariamente fechados." };
  }
  const session = await auth();
  if (session?.user) {
    return { success: false, message: "Você já está logado." };
  }

  const parsed = entradaSchema.safeParse(entrada);
  if (!parsed.success) {
    const e = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Confira os campos.",
      fieldErrors: { nome: e.nome?.[0], email: e.email?.[0], senha: e.senha?.[0] },
    };
  }
  const { nome, email, senha, site, central } = parsed.data;
  if (site) return { success: false, message: "Não foi possível criar a conta." };

  const ip = await ipDaRequisicao();
  if (limiteCadastroRapidoEstourado(ip)) {
    return { success: false, message: "Muitas contas criadas daqui. Tente de novo mais tarde." };
  }

  if (await prisma.user.findUnique({ where: { email }, select: { id: true } })) {
    return {
      success: false,
      message: "Este e-mail já tem conta.",
      fieldErrors: { email: "Este e-mail já tem conta. Use a aba Entrar." },
    };
  }

  try {
    const senhaHash = await bcrypt.hash(senha, 12);
    // Sem unidade, o painel da pessoa é a Central (painel-da-pessoa.ts); o teste libera os chefes.
    const trialExpiraEm = central ? new Date(Date.now() + config.diasTrial * 86_400_000) : null;
    const accountId = await prisma.$transaction(async (tx) => {
      const account = await tx.account.create({
        data: {
          nome,
          email,
          senha: senhaHash,
          accountType: "CLIENTE",
          status: central ? AccountStatus.TRIAL : AccountStatus.ATIVO,
          trialExpiraEm,
          aceitouTermosEm: new Date(),
          versaoTermosAceita: VERSAO_TERMOS_ATUAL,
          ipAceite: ip,
        },
      });
      await tx.user.create({
        data: { accountId: account.id, nome, email, senha: senhaHash, role: UserRole.CLIENT_ADMIN },
      });
      return account.id;
    });
    await vincularAfiliadoPorCodigo(accountId, await codigoAfiliadoDoCookie()).catch(() => {});
  } catch (error) {
    console.error("[conta-comprador] Falha ao criar conta:", error);
    return { success: false, message: "Não foi possível criar a conta. Tente novamente." };
  }
  return { success: true, message: "Conta criada." };
}
