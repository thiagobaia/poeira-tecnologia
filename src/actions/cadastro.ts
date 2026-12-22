"use server";

import { temaInicialDoNicho } from "@/lib/tenant-site-themes";
import {
  AccountStatus,
  SubscriptionStatus,
  UserRole,
} from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { enviarEmailBoasVindas } from "@/lib/email";
import { ipDaRequisicao, VERSAO_TERMOS_ATUAL } from "@/lib/legal";
import {
  cadastroPermitido,
  getPlatformConfig,
  nichoAceitaCadastro,
  type PlatformConfigData,
} from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { obterPlanoTrial } from "@/lib/plans";
import { cadastroSchema } from "@/lib/validations/auth";
import { dadosServicosPadraoEstetica } from "@/lib/estetica";
import { seedDocumentosEstetica } from "@/lib/estetica-documentos";
import {
  NICHO_LABELS,
  subSegmentoParaUnidade,
  type NichoValue,
} from "@/lib/nicho";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { seedBarbeariaBase, seedOperacaoBase } from "@/lib/cadastro-rapido";
import { lerOrigemDoCookie } from "@/lib/tracking/origem";
import { atribuirIndicacao, lerRefDoCookie, type AtribuicaoFeita } from "@/lib/afiliado-indicacao";
import { enfileirarPostback } from "@/lib/afiliados/postback";
import bcrypt from "bcryptjs";

export type CadastroState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export async function cadastrarConta(
  _prevState: CadastroState,
  formData: FormData,
): Promise<CadastroState> {
  const platformConfig = await getPlatformConfig();
  const gate = cadastroPermitido(platformConfig, "nichos");
  if (!gate.permitido) {
    return {
      success: false,
      message: gate.mensagem ?? "Cadastros temporariamente fechados.",
    };
  }

  const session = await auth();
  const raw = {
    nomeCliente: formData.get("nomeCliente"),
    nome: formData.get("nome"),
    email: session?.user?.email ?? formData.get("email"),
    senha: session?.user ? "logged-in-user" : formData.get("senha"),
    subdominio: formData.get("subdominio"),
    nicho: formData.get("nicho"),
    subSegmento: formData.get("subSegmento"),
    planId: formData.get("planId") ?? undefined,
    aceitouTermos: formData.get("aceitouTermos") ?? "",
  };
  const parsed = cadastroSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { nomeCliente, nome, email, senha, subdominio, nicho, subSegmento } =
    parsed.data;
  const subSegmentoUnidade = subSegmentoParaUnidade(nicho, subSegmento);
  if (!nichoAceitaCadastro(platformConfig, nicho)) {
    return {
      success: false,
      message: "Este nicho está indisponível para cadastro.",
      fieldErrors: { nicho: ["Este nicho está indisponível."] },
    };
  }
  const emailNormalizado = email.toLowerCase();

  // Cadastro sempre entra no Trial (planId do formulário é só intenção futura).
  let plano;
  try {
    plano = await obterPlanoTrial();
  } catch (error) {
    console.error("[cadastro] Falha ao obter plano Trial:", error);
    return {
      success: false,
      message:
        "Plano Trial indisponível. Execute scripts/criar-plano-trial.ts ou tente novamente.",
    };
  }

  if (session?.user) {
    return ativarNichoContaExistente({
      userId: session.user.id,
      nomeCliente,
      nome,
      subdominio,
      nicho,
      subSegmento: subSegmentoUnidade,
      planoId: plano.id,
      planoNome: plano.nome,
      codigoAfiliado: formData.get("codigoAfiliado") as string | null,
      cupomUsado: formData.get("cupomUsado") as string | null,
      platformConfig,
    });
  }

  const emailEmUso = await prisma.user.findUnique({
    where: { email: emailNormalizado },
  });

  if (emailEmUso) {
    return {
      success: false,
      message: "Este e-mail já está cadastrado.",
      fieldErrors: { email: ["Este e-mail já está cadastrado."] },
    };
  }

  // Sem captcha no cadastro: o código de e-mail é a prova de humano, então
  // exige aqui no servidor que o e-mail tenha sido confirmado recentemente.
  const verificacao = await prisma.emailVerificationCode.findUnique({
    where: {
      email_tipo: { email: emailNormalizado, tipo: "VERIFICACAO_EMAIL" },
    },
  });
  const emailConfirmado =
    verificacao?.usado === true &&
    verificacao.tentativas < 5 &&
    verificacao.expiraEm.getTime() > Date.now() - 60 * 60 * 1000;
  if (!emailConfirmado) {
    return {
      success: false,
      message: "Confirme seu e-mail com o código antes de criar a conta.",
      fieldErrors: { email: ["Confirme seu e-mail com o código enviado."] },
    };
  }

  const subdominioEmUso = await prisma.subdominio.findUnique({
    where: { slug: subdominio },
  });

  if (subdominioEmUso) {
    return {
      success: false,
      message: "Este subdomínio já está em uso.",
      fieldErrors: { subdominio: ["Este subdomínio já está em uso."] },
    };
  }

  const senhaHash = await bcrypt.hash(senha, 12);
  const trialDias = platformConfig.diasTrial;
  const trialExpiraEm = new Date();
  trialExpiraEm.setDate(trialExpiraEm.getDate() + trialDias);
  const ipAceite = await ipDaRequisicao();
  const origemClique = await lerOrigemDoCookie();

  try {
    const codigoAfiliado = formData.get("codigoAfiliado") as string | null;
    const cupomUsado = formData.get("cupomUsado") as string | null;
    const refAfiliado = await lerRefDoCookie();
    let indicacao: AtribuicaoFeita | null = null;

    await prisma.$transaction(async (tx) => {
      // INVARIANTE: `nicho` deve ser propagado igual em Account, Subdominio e Unidade.
      // O resolver (lookupTenantAccount) usa Subdominio.nicho como fonte de verdade.
      const account = await tx.account.create({
        data: {
          nome,
          email: emailNormalizado,
          senha: senhaHash,
          nicho,
          accountType: "NICHO",
          status: AccountStatus.TRIAL,
          trialExpiraEm,
          aceitouTermosEm: new Date(),
          versaoTermosAceita: VERSAO_TERMOS_ATUAL,
          ipAceite,
          ...origemClique,
        },
      });

      const sub = await tx.subdominio.create({
        data: {
          accountId: account.id,
          slug: subdominio,
          nicho,
        },
      });

      const unidade = await tx.unidade.create({
        data: {
          accountId: account.id,
          nome,
          nicho,
          subSegmento: subSegmentoUnidade,
          subdominioId: sub.id,
          principal: true,
          ativa: true,
        },
      });

      const temaSlug = temaInicialDoNicho(nicho);
      if (temaSlug) {
        await tx.tenantSiteConfig.create({
          data: { unidadeId: unidade.id, accountId: account.id, temaSlug },
        });
      }

      const servicosEstetica = dadosServicosPadraoEstetica(
        account.id,
        unidade.id,
        subSegmentoUnidade,
      );
      if (servicosEstetica.length > 0) {
        await tx.servico.createMany({ data: servicosEstetica });
      }

      await seedDocumentosEstetica(tx, account.id, nicho, subSegmentoUnidade);
      if (nicho === "BARBEARIA") {
        await seedBarbeariaBase(tx, account.id, unidade.id, nomeCliente);
      } else {
        await seedOperacaoBase(tx, {
          accountId: account.id,
          unidadeId: unidade.id,
          nomeDono: nomeCliente,
          nicho,
          subSegmento: subSegmentoUnidade,
        });
      }

      await tx.user.create({
        data: {
          accountId: account.id,
          nome: nomeCliente,
          email: emailNormalizado,
          senha: senhaHash,
          role: UserRole.CLIENT_ADMIN,
        },
      });

      await tx.subscription.create({
        data: {
          accountId: account.id,
          planId: plano.id,
          precoPagoNoMomento: 0,
          status: SubscriptionStatus.ATIVA,
        },
      });

      indicacao = await atribuirIndicacao(tx, {
        accountId: account.id,
        emailCliente: emailNormalizado,
        ref: refAfiliado,
        codigoInformado: codigoAfiliado,
        cupomCodigo: cupomUsado,
        descontoMaximoCupom: platformConfig.descontoMaximoCupom,
      });
    });

    const feita = indicacao as AtribuicaoFeita | null; // atribuída dentro da transação
    if (feita) void enfileirarPostback(feita.afiliadoId, "cadastro", feita.indicacaoId);

    try {
      await enviarEmailBoasVindas({
        para: emailNormalizado,
        nome: nomeCliente.trim().split(/\s+/)[0] || nome,
        negocio: nome,
        subdominio,
        nomePlano: plano.nome,
        trialDias: trialDias,
      });
    } catch (emailError) {
      console.error("[cadastro] Falha ao enviar email de boas-vindas:", emailError);
    }

    await notificarAdmin({
      tipo: "NOVA_CONTA",
      titulo: `Nova conta: ${nome} (${NICHO_LABELS[nicho as NichoValue] ?? nicho})`,
      url: "/admin/contas",
    });

    return {
      success: true,
      message: "Conta criada com sucesso! Faça login para continuar.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível criar a conta. Tente novamente.",
    };
  }
}

async function ativarNichoContaExistente(params: {
  userId: string;
  nomeCliente: string;
  nome: string;
  subdominio: string;
  nicho: NichoValue;
  subSegmento: string | null;
  planoId: string;
  planoNome: string;
  codigoAfiliado: string | null;
  cupomUsado: string | null;
  platformConfig: PlatformConfigData;
}): Promise<CadastroState> {
  const {
    userId,
    nomeCliente,
    nome,
    subdominio,
    nicho,
    subSegmento,
    planoId,
    planoNome,
    codigoAfiliado,
    cupomUsado,
    platformConfig,
  } = params;
  const refAfiliado = await lerRefDoCookie();
  let indicacao: AtribuicaoFeita | null = null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      accountId: true,
      nome: true,
      email: true,
      senha: true,
    },
  });
  if (!user) {
    return { success: false, message: "Faça login para continuar." };
  }

  if (user.accountId) {
    const account = await prisma.account.findUnique({
      where: { id: user.accountId },
      select: { accountType: true, status: true },
    });
    if (account && account.accountType !== "CLIENTE") {
      const temUnidade = await prisma.unidade.count({
        where: { accountId: user.accountId },
      });
      if (temUnidade > 0 || account.status === AccountStatus.TRIAL) {
        return {
          success: false,
          message: "Você já tem um negócio nesta conta.",
        };
      }
    }
  }

  const subdominioEmUso = await prisma.subdominio.findUnique({
    where: { slug: subdominio },
  });
  if (subdominioEmUso) {
    return {
      success: false,
      message: "Este subdomínio já está em uso.",
      fieldErrors: { subdominio: ["Este subdomínio já está em uso."] },
    };
  }

  const trialDias = platformConfig.diasTrial;
  const trialExpiraEm = new Date();
  trialExpiraEm.setDate(trialExpiraEm.getDate() + trialDias);
  const ipAceite = await ipDaRequisicao();
  const origemClique = await lerOrigemDoCookie();
  const emailNormalizado = user.email.toLowerCase();

  try {
    await prisma.$transaction(async (tx) => {
      // INVARIANTE: `nicho` deve ser propagado igual em Account, Subdominio e Unidade.
      // O resolver (lookupTenantAccount) usa Subdominio.nicho como fonte de verdade.
      let accountId = user.accountId;

      if (accountId) {
        await tx.account.update({
          where: { id: accountId },
          data: {
            nome,
            nicho,
            accountType: "NICHO",
            status: AccountStatus.TRIAL,
            trialExpiraEm,
            aceitouTermosEm: new Date(),
            versaoTermosAceita: VERSAO_TERMOS_ATUAL,
            ipAceite,
          },
        });
      } else {
        const account = await tx.account.create({
          data: {
            nome,
            email: emailNormalizado,
            senha: user.senha,
            nicho,
            accountType: "NICHO",
            status: AccountStatus.TRIAL,
            trialExpiraEm,
            aceitouTermosEm: new Date(),
            versaoTermosAceita: VERSAO_TERMOS_ATUAL,
            ipAceite,
            ...origemClique,
          },
        });
        accountId = account.id;
        await tx.user.update({
          where: { id: user.id },
          data: { accountId, nome: nomeCliente },
        });
      }

      if (!accountId) {
        throw new Error("Conta não criada.");
      }

      const sub = await tx.subdominio.create({
        data: { accountId, slug: subdominio, nicho },
      });

      const unidade = await tx.unidade.create({
        data: {
          accountId,
          nome,
          nicho,
          subSegmento,
          subdominioId: sub.id,
          principal: true,
          ativa: true,
        },
      });

      const temaSlug = temaInicialDoNicho(nicho);
      if (temaSlug) {
        await tx.tenantSiteConfig.create({
          data: { unidadeId: unidade.id, accountId: accountId, temaSlug },
        });
      }

      const servicosEstetica = dadosServicosPadraoEstetica(
        accountId,
        unidade.id,
        subSegmento,
      );
      if (servicosEstetica.length > 0) {
        await tx.servico.createMany({ data: servicosEstetica });
      }

      await seedDocumentosEstetica(tx, accountId, nicho, subSegmento);
      if (nicho === "BARBEARIA") {
        await seedBarbeariaBase(tx, accountId, unidade.id, nomeCliente);
      } else {
        await seedOperacaoBase(tx, { accountId, unidadeId: unidade.id, nomeDono: nomeCliente, nicho, subSegmento });
      }

      await tx.subscription.create({
        data: {
          accountId,
          planId: planoId,
          precoPagoNoMomento: 0,
          status: SubscriptionStatus.ATIVA,
        },
      });

      if (user.accountId) {
        await tx.user.update({
          where: { id: user.id },
          data: { nome: nomeCliente },
        });
      }

      indicacao = await atribuirIndicacao(tx, {
        accountId,
        emailCliente: emailNormalizado,
        ref: refAfiliado,
        codigoInformado: codigoAfiliado,
        cupomCodigo: cupomUsado,
        descontoMaximoCupom: platformConfig.descontoMaximoCupom,
      });
    });

    const feita = indicacao as AtribuicaoFeita | null; // atribuída dentro da transação
    if (feita) void enfileirarPostback(feita.afiliadoId, "cadastro", feita.indicacaoId);

    try {
      await enviarEmailBoasVindas({
        para: emailNormalizado,
        nome: nomeCliente.trim().split(/\s+/)[0] || nome,
        negocio: nome,
        subdominio,
        nomePlano: planoNome,
        trialDias,
      });
    } catch (emailError) {
      console.error("[cadastro] Falha ao enviar email de boas-vindas:", emailError);
    }

    await notificarAdmin({
      tipo: "NOVA_CONTA",
      titulo: `Nova conta: ${nome} (${NICHO_LABELS[nicho as NichoValue] ?? nicho})`,
      url: "/admin/contas",
    });

    return {
      success: true,
      message: "Trial ativado! Entrando no painel do seu negócio.",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível ativar o trial. Tente novamente.",
    };
  }
}
