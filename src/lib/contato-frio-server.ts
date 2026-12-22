import "server-only";

import { AccountStatus, type DiaSemana, type Nicho } from "@/generated/prisma/client";
import { notificarAdmin } from "@/lib/admin-notificacoes";
import { criarDonoETrial } from "@/lib/cadastro-rapido";
import { DEMO_DIAS, gerarSenhaTemporaria, type NichoDemo, type ServicoDemo } from "@/lib/contato-frio";
import { enviarEmailContatoFrio } from "@/lib/email";
import { resolverLoteNoCadastro } from "@/lib/fundador-lotes";
import { modulosPadrao } from "@/lib/modulos-unidade";
import { CARENCIA_FUNDADOR_MS } from "@/lib/plano-fundador";
import { getPlatformConfig } from "@/lib/platform-config";
import { obterPlanoTrial } from "@/lib/plans";
import { prisma } from "@/lib/prisma";
import { avancarEtapa } from "@/lib/prospeccao/etapa";
import { registrarEvento, type Autor } from "@/lib/prospeccao/eventos";
import { acharOuCriarNegocio } from "@/lib/prospeccao/negocio";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { timeStringToDate } from "@/lib/validations/profissional";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const DIA_MS = 24 * 60 * 60 * 1000;

export type HorarioDemo = { dia: DiaSemana; inicio: string; fim: string };
export type MembroDemo = { nome: string; funcao: string; foto: string | null };

export type DadosDemo = {
  nome: string;
  nicho: NichoDemo;
  subSegmento: string | null;
  slug: string;
  endereco: string;
  cidade: string;
  estado: string;
  telefone: string;
  horarios: HorarioDemo[];
  servicos: ServicoDemo[];
  equipe: MembroDemo[];
  fotoTopo: string | null;
  fotosTrabalhos: string[];
  /** Logo do negócio (URL já guardada nos uploads). */
  logo?: string | null;
  sobre: string;
  temaSlug: string | null;
  corAccent: string | null;
  /** Negócio da prospecção; sem ele, acha ou cria por telefone/nome. */
  leadId?: string | null;
};

/**
 * Demo = conta normal com `isDemo`, tudo numa transação. O mesmo nicho em
 * Account, Subdominio e Unidade (já tivemos pet exibindo barbearia por isso).
 * Sem dono e sem assinatura: a chave só existe na conversão.
 */
export async function criarDemo(dados: DadosDemo, autor?: Autor): Promise<{ accountId: string; slug: string }> {
  const agora = new Date();
  const nicho = dados.nicho as Nicho;
  const senhaHash = await bcrypt.hash(randomBytes(24).toString("hex"), 10);

  return prisma.$transaction(async (tx) => {
    const leadId =
      dados.leadId ||
      (await acharOuCriarNegocio(
        { nome: dados.nome, telefone: dados.telefone, cidade: dados.cidade, nicho, origem: "contato-frio" },
        tx,
      ));
    const account = await tx.account.create({
      data: {
        leadId,
        nome: dados.nome,
        // Placeholder único: troca pelo e-mail do dono na conversão.
        email: `demo-${dados.slug}-${randomBytes(3).toString("hex")}@demo.plataforma.invalid`,
        senha: senhaHash,
        nicho,
        accountType: "NICHO",
        status: AccountStatus.TRIAL,
        trialExpiraEm: null,
        origemCadastro: "contato-frio",
        isDemo: true,
        demoCriadaEm: agora,
        demoExpiraEm: new Date(agora.getTime() + DEMO_DIAS * DIA_MS),
      },
    });
    const sub = await tx.subdominio.create({
      data: { accountId: account.id, slug: dados.slug, nicho },
    });
    const barbearia = nicho === "BARBEARIA";
    const unidade = await tx.unidade.create({
      data: {
        accountId: account.id,
        nome: dados.nome,
        nicho,
        subSegmento: dados.subSegmento,
        subdominioId: sub.id,
        principal: true,
        ativa: true,
        endereco: dados.endereco || null,
        cidade: dados.cidade || null,
        estado: dados.estado || null,
        // Painel da demo direto, sem telas de primeira entrada nem tour.
        primeiraEntradaEm: agora,
        tourPainelVistoEm: agora,
        ...(barbearia
          ? { modoOperacao: "AGENDAMENTO" as const, modulosAtivos: modulosPadrao("AGENDAMENTO") }
          : {}),
      },
    });
    const ids = { accountId: account.id, unidadeId: unidade.id };

    if (dados.servicos.length > 0) {
      await tx.servico.createMany({
        data: dados.servicos.map((s) => ({
          ...ids,
          nome: s.nome,
          duracaoMinutos: s.duracaoMinutos,
          preco: s.preco,
          categoria: s.categoria ?? null,
          iconeSlug: s.iconeSlug ?? null,
        })),
      });
    }
    // Sem equipe informada, o próprio negócio atende (o agendamento precisa de alguém).
    const equipe = dados.equipe.length > 0 ? dados.equipe : [{ nome: dados.nome, funcao: "Profissional", foto: null }];
    await tx.profissional.createMany({
      data: equipe.map((m) => ({ ...ids, nome: m.nome, especialidade: m.funcao || "Profissional", foto: m.foto })),
    });
    if (dados.horarios.length > 0) {
      await tx.horarioFuncionamento.createMany({
        data: dados.horarios.map((h) => ({
          ...ids,
          diaSemana: h.dia,
          horaInicio: timeStringToDate(h.inicio),
          horaFim: timeStringToDate(h.fim),
        })),
      });
    }
    const fotosHero = dados.fotoTopo ? [dados.fotoTopo] : [];
    await tx.tenantSiteConfig.create({
      data: {
        ...ids,
        sobre: dados.sobre || null,
        fotoCapa: dados.fotoTopo,
        logo: dados.logo ?? null,
        fotosHero,
        galeriaFotosPublicas: dados.fotosTrabalhos,
        endereco: dados.endereco || null,
        logradouro: dados.endereco || null,
        cidade: dados.cidade || null,
        estado: dados.estado || null,
        telefone: dados.telefone || null,
        whatsappNumero: dados.telefone ? dados.telefone.replace(/\D/g, "") : null,
        ...(dados.temaSlug ? { temaSlug: dados.temaSlug } : {}),
        corAccent: dados.corAccent,
      },
    });
    await registrarEvento(
      { leadId, agente: autor ?? "CONTATO_FRIO", tipo: "CONTATO_FRIO_GERADO", texto: `Demo montada: ${dados.nome} (${dados.slug})` },
      tx,
    );
    await avancarEtapa(leadId, "PREVIA_PRONTA", autor ?? "CONTATO_FRIO", tx);
    return { accountId: account.id, slug: dados.slug };
  });
}

export async function reativarDemo(accountId: string) {
  await prisma.account.updateMany({
    where: { id: accountId, isDemo: true },
    data: { demoExpiraEm: new Date(Date.now() + DEMO_DIAS * DIA_MS) },
  });
}

/** Apaga a demo e o subdomínio (cascata). Nunca toca conta real. */
export async function excluirDemo(accountId: string): Promise<boolean> {
  const conta = await prisma.account.findFirst({
    where: { id: accountId, isDemo: true },
    select: { id: true, subdominios: { select: { slug: true } } },
  });
  if (!conta) return false;
  await prisma.$transaction([
    // Unidade antes: o vínculo unidade → subdomínio é Restrict.
    prisma.unidade.deleteMany({ where: { accountId: conta.id } }),
    prisma.account.delete({ where: { id: conta.id } }),
  ]);
  for (const s of conta.subdominios) revalidateTenantPublicPaths(s.slug);
  return true;
}

export type ResultadoConversao =
  | { ok: true; senhaTemporaria: string; email: string; slug: string; emailEnviado: boolean }
  | { ok: false; message: string };

/**
 * Entrega a chave: dono com senha temporária + trial do plano oculto (a mesma
 * função do cadastro rápido), e a conta deixa de ser demo — página indexável,
 * agendamento real.
 */
export async function converterDemo(
  accountId: string,
  dono: { nome: string; email: string; whatsapp: string },
): Promise<ResultadoConversao> {
  const email = dono.email.trim().toLowerCase();
  const conta = await prisma.account.findFirst({
    where: { id: accountId, isDemo: true },
    select: {
      id: true,
      nome: true,
      nicho: true,
      subdominios: { select: { slug: true }, take: 1 },
    },
  });
  if (!conta) return { ok: false, message: "Demo não encontrada (ou já convertida)." };
  const slug = conta.subdominios[0]?.slug;
  if (!slug) return { ok: false, message: "Demo sem endereço." };

  const [emUso, contaComEmail] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    prisma.account.findUnique({ where: { email }, select: { id: true } }),
  ]);
  if (emUso || contaComEmail) return { ok: false, message: "Esse e-mail já tem conta na Poeira Tecnologia." };

  const senhaTemporaria = gerarSenhaTemporaria();
  const senhaHash = await bcrypt.hash(senhaTemporaria, 12);
  const [plano, config] = await Promise.all([obterPlanoTrial(), getPlatformConfig()]);
  const agora = new Date();
  const trialExpiraEm = new Date(agora.getTime() + config.diasTrial * DIA_MS);
  const fundadorPlanoId = await resolverLoteNoCadastro(conta.nicho, null).catch(() => null);

  await prisma.$transaction(async (tx) => {
    await tx.account.update({
      where: { id: conta.id },
      data: {
        email,
        senha: senhaHash,
        isDemo: false,
        convertidaEm: agora,
        origemCadastro: "contato-frio",
        status: AccountStatus.TRIAL,
        trialExpiraEm,
        // Mesmo cadastro, mesma oferta: vaga de fundador se o lote tiver.
        elegivelFundador: fundadorPlanoId != null,
        fundadorPlanoId,
        fundadorExpiraEm: fundadorPlanoId
          ? new Date(trialExpiraEm.getTime() + CARENCIA_FUNDADOR_MS)
          : null,
      },
    });
    await criarDonoETrial(tx, {
      accountId: conta.id,
      nomeDono: dono.nome.trim(),
      email,
      senhaHash,
      planoId: plano.id,
      mustChangePassword: true,
    });
    await tx.user.update({
      where: { email },
      data: { telefone: dono.whatsapp.trim() || null },
    });
  });
  revalidateTenantPublicPaths(slug);

  let emailEnviado = true;
  await enviarEmailContatoFrio({
    para: email,
    nome: dono.nome.trim().split(/\s+/)[0] || dono.nome,
    negocio: conta.nome,
    subdominio: slug,
    senhaTemporaria,
    trialAte: trialExpiraEm,
  })
    .then((r) => {
      // Resend devolve o erro em vez de lançar.
      if (r?.error) throw r.error;
    })
    .catch((error) => {
    emailEnviado = false;
    console.error("[contato-frio] e-mail de conversão falhou:", error);
  });

  await notificarAdmin({
    tipo: "CONTATO_FRIO_CONVERTIDO",
    titulo: `Conta convertida do contato frio: ${conta.nome}`,
    descricao: `${dono.nome} · ${email}`,
    url: `/admin/contas?busca=${encodeURIComponent(email)}`,
    chave: `contato-frio:${conta.id}`,
  });

  return { ok: true, senhaTemporaria, email, slug, emailEnviado };
}

/**
 * Agendamento da demo: tudo igual até "Confirmar", mas nada é gravado. Monta
 * a mesma resposta da API pra tela de confirmado (print e vídeo do fluxo).
 */
export async function simularAgendamentoDemo(params: {
  unidadeId: string | null;
  servicoIds: string[];
  profissionalId: string | null;
  dateKey: string;
  horaInicio: string;
}) {
  const [servicos, profissional] = await Promise.all([
    prisma.servico.findMany({
      where: { id: { in: params.servicoIds }, ...(params.unidadeId ? { unidadeId: params.unidadeId } : {}) },
      select: { nome: true, duracaoMinutos: true, preco: true },
    }),
    prisma.profissional.findFirst({
      where: {
        ...(params.profissionalId ? { id: params.profissionalId } : {}),
        ...(params.unidadeId ? { unidadeId: params.unidadeId } : {}),
        ativo: true,
      },
      select: { nome: true },
    }),
  ]);
  // Horário de Brasília (UTC−3), como a grade do agendamento.
  const inicio = new Date(`${params.dateKey}T${params.horaInicio}:00-03:00`);
  const duracao = servicos.reduce((t, s) => t + s.duracaoMinutos, 0) || 30;
  return {
    demo: true,
    codigo: "",
    dataHoraInicio: inicio.toISOString(),
    dataHoraFim: new Date(inicio.getTime() + duracao * 60_000).toISOString(),
    profissionalNome: profissional?.nome ?? "",
    servicosNomes: servicos.map((s) => s.nome),
    valorTotal: servicos.reduce((t, s) => t + Number(s.preco), 0),
  };
}
