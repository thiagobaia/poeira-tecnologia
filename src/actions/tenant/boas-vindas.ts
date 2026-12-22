"use server";

import type { DiaSemana } from "@/generated/prisma/client";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { enviarBoasVindasPosPrimeiraEntrada } from "@/lib/boas-vindas-pos-entrada";
import { respostasDiagnosticoSchema } from "@/lib/diagnostico-barbearia";
import { enviarEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { modulosPadrao } from "@/lib/modulos-unidade";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { timeStringToDate } from "@/lib/validations/profissional";
import { revalidatePath } from "next/cache";

type Resultado = { success: boolean; message: string };

const DIAS: readonly DiaSemana[] = ["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

async function unidadeDoTenant(tenantSlug: string) {
  const { account, session } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return null;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId: account.id },
    select: { id: true, nome: true, subSegmento: true, diagnosticoRespostas: true },
  });
  return unidade ? { unidade, account, session } : null;
}

/** Barbearia que chegou sem modo (contas antigas): hora marcada + ordem de chegada. */
async function garantirModoBarbearia(unidadeId: string) {
  await prisma.unidade.updateMany({
    where: { id: unidadeId, nicho: "BARBEARIA", modoOperacao: null },
    data: { modoOperacao: "AGENDAMENTO", modulosAtivos: modulosPadrao("AGENDAMENTO") },
  });
}

export type ServicosPrimeiraEntrada = {
  servicos: Array<{ id: string; preco: number }>;
  novos: Array<{ nome: string; preco: number }>;
};

/**
 * Passo 1: preço dos serviços que já existem e os novos. Com preço fica
 * ativo; sem preço fica "preço a definir" (inativo, R$ 0), fora do site.
 */
export async function salvarServicosPrimeiraEntrada(
  tenantSlug: string,
  dados: ServicosPrimeiraEntrada,
): Promise<Resultado & { criados?: string[] }> {
  const ctx = await unidadeDoTenant(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const { unidade, account } = ctx;

  const precoValido = (p: number) => Number.isFinite(p) && p >= 0 && p <= 100000;
  if (![...dados.servicos, ...dados.novos].every((s) => precoValido(s.preco))) {
    return { success: false, message: "Confira os preços." };
  }
  const novos = dados.novos.map((n) => ({ ...n, nome: n.nome.trim().slice(0, 80) }));
  if (novos.some((n) => n.nome.length < 2)) {
    return { success: false, message: "Coloque o nome de cada serviço novo." };
  }

  // Ids dos criados, na ordem: voltar ao passo e continuar de novo não duplica.
  const criados = await prisma.$transaction(async (tx) => {
    for (const s of dados.servicos) {
      await tx.servico.updateMany({
        where: { id: s.id, unidadeId: unidade.id },
        data: { preco: s.preco, ...(s.preco > 0 ? { ativo: true } : {}) },
      });
    }
    const ids: string[] = [];
    for (const n of novos) {
      const criado = await tx.servico.create({
        data: {
          accountId: account.id,
          unidadeId: unidade.id,
          nome: n.nome,
          preco: n.preco,
          duracaoMinutos: 30,
          ativo: n.preco > 0,
        },
        select: { id: true },
      });
      ids.push(criado.id);
    }
    return ids;
  });
  await garantirModoBarbearia(unidade.id);

  revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
  return { success: true, message: "Pronto.", criados };
}

export type HorarioPrimeiraEntrada = {
  dias: DiaSemana[];
  inicio: string;
  fim: string;
  /** Hotel e creche: vagas por dia (o mesmo campo da hospedagem). */
  vagas?: number;
};

/** Passo 2: dias e horário de funcionamento (e vagas, no hotel/creche). */
export async function salvarHorarioPrimeiraEntrada(
  tenantSlug: string,
  dados: HorarioPrimeiraEntrada,
): Promise<Resultado> {
  const ctx = await unidadeDoTenant(tenantSlug);
  if (!ctx) return { success: false, message: "Unidade não encontrada." };
  const { unidade, account } = ctx;

  const dias = dados.dias.filter((d) => DIAS.includes(d));
  if (dias.length === 0) return { success: false, message: "Escolha ao menos um dia." };
  if (!HORA.test(dados.inicio) || !HORA.test(dados.fim) || dados.inicio >= dados.fim) {
    return { success: false, message: "Confira o horário de abrir e fechar." };
  }
  const vagas =
    unidade.subSegmento === "HOTEL_CRECHE" && dados.vagas !== undefined
      ? Math.round(dados.vagas)
      : null;
  if (vagas !== null && (!Number.isFinite(vagas) || vagas < 0 || vagas > 500)) {
    return { success: false, message: "Confira as vagas por dia (0 a 500)." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.horarioFuncionamento.deleteMany({ where: { unidadeId: unidade.id } });
    await tx.horarioFuncionamento.createMany({
      data: dias.map((diaSemana) => ({
        accountId: account.id,
        unidadeId: unidade.id,
        diaSemana,
        horaInicio: timeStringToDate(dados.inicio),
        horaFim: timeStringToDate(dados.fim),
      })),
    });
    if (vagas !== null) {
      await tx.unidade.update({ where: { id: unidade.id }, data: { vagasHospedagem: vagas } });
    }
  });
  await garantirModoBarbearia(unidade.id);

  revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
  return { success: true, message: "Pronto." };
}

/**
 * Fim da primeira entrada: dali em diante o dono cai direto no painel. Conta
 * do quiz recebe o e-mail de boas-vindas agora, com o endereço definitivo.
 */
export async function concluirPrimeiraEntrada(tenantSlug: string): Promise<void> {
  const ctx = await unidadeDoTenant(tenantSlug);
  if (!ctx) return;
  await garantirModoBarbearia(ctx.unidade.id);
  const { count } = await prisma.unidade.updateMany({
    where: { id: ctx.unidade.id, primeiraEntradaEm: null },
    data: { primeiraEntradaEm: new Date() },
  });
  if (count > 0 && respostasDiagnosticoSchema.safeParse(ctx.unidade.diagnosticoRespostas).success) {
    await enviarBoasVindasPosPrimeiraEntrada(ctx.unidade.id).catch((error) =>
      console.error("[boas-vindas] Falha no e-mail de boas-vindas:", error),
    );
  }
}

export type RespostasConfiguracao = {
  atendeHoje: string;
  quando: string;
};

/**
 * "Quero que a Poeira Tecnologia configure pra mim": avisa no sino do admin e por e-mail
 * (PLATAFORMA_EMAIL_AVISOS), com as respostas — mesmo se o dono não tocar em
 * "enviar" no WhatsApp, o pedido chega.
 */
export async function pedirConfiguracaoPlataforma(
  tenantSlug: string,
  respostas: RespostasConfiguracao,
): Promise<void> {
  const ctx = await unidadeDoTenant(tenantSlug);
  if (!ctx || ctx.session.user.acessoAdmin) return;
  const { unidade, account } = ctx;
  const dono = await prisma.user.findFirst({
    where: { accountId: account.id, role: "CLIENT_ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { nome: true, email: true, telefone: true },
  });
  const linhas = [
    `Negócio: ${unidade.nome}`,
    `Dono: ${dono?.nome ?? "—"}`,
    `E-mail: ${dono?.email ?? account.email}`,
    `Telefone: ${dono?.telefone ?? "—"}`,
    `Já atende clientes: ${respostas.atendeHoje || "—"}`,
    `Quando quer começar: ${respostas.quando || "—"}`,
    `Site: ${tenantSlug}`,
  ];
  const dia = new Date().toISOString().slice(0, 10);

  await notificarAdmin({
    tipo: "PEDIU_CONFIGURACAO",
    titulo: `Pediu configuração: ${unidade.nome}`,
    descricao: linhas.slice(1).join(" · "),
    url: `/admin/contas?busca=${encodeURIComponent(dono?.email ?? account.email)}`,
    chave: `pediu-configuracao:${account.id}:${dia}`,
  });

  const para = process.env.PLATAFORMA_EMAIL_AVISOS?.trim();
  if (para) {
    await enviarEmail({
      para,
      assunto: `Pediu configuração: ${unidade.nome}`,
      html: `<p>Um cliente pediu para a Poeira Tecnologia configurar a conta.</p><ul>${linhas
        .map((l) => `<li>${l.replace(/[<>&]/g, "")}</li>`)
        .join("")}</ul>`,
    }).catch((error) => console.error("[boas-vindas] e-mail de aviso falhou:", error));
  }
}
