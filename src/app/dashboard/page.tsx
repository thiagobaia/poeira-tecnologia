import { chave } from "@/lib/chaves";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type {
  CapacidadeDominioVitrine,
  CapacidadeUnidadesVitrine,
  MeuPacoteItem,
  PacoteVitrineItem,
  TipoPacoteVitrine,
} from "@/components/dashboard/aba-pacotes";
import { AccountStatus, SubscriptionStatus } from "@/generated/prisma/client";
import {
  encontrarNovaTentativaAposCancelamento,
  encontrarUltimaTentativaPagamentoParaTimeline,
  fimPeriodoPago,
  metodoEhCartao,
} from "@/lib/assinatura-acesso";
import { sincronizarAcessosProvisoriosDaConta } from "@/lib/acesso-provisorio-server";
import { sincronizarStatusAposPeriodoPago } from "@/lib/assinatura-acesso-server";
import { auth } from "@/lib/auth";
import {
  mensagemBloqueioAcessoUnidade,
} from "@/lib/acesso-provisorio";
import { valorMensalConta } from "@/lib/conta-valor";
import {
  derivarApresentacaoBilling,
  serializarApresentacaoBilling,
  type PaymentAttemptParaApresentacao,
} from "@/lib/apresentacao-billing";
import {
  assinaturaParaEstadoCanonico,
  estadoCanonicoParaModoExibicao,
  estadoContaCanonico,
  mensagemDominioSeProvisorio,
} from "@/lib/estado-conta-canonico";
import {
  cancelarPreapprovalOrfaoSeRecusado,
  carregarContextoFlagsCanonico,
} from "@/lib/estado-conta-canonico-server";
import {
  statusUiDeContrato,
  statusUiDeFerramenta,
  statusUiDePaymentAttempt,
} from "@/lib/admin-financeiro";
import { enriquecerHistoricoCobrancas } from "@/lib/historico-cobrancas";
import { mensagemDeAvisoCheckoutQuery } from "@/lib/checkout-guard";
import {
  cobraEmRetry,
  cobraRecusada,
} from "@/lib/mp-cobranca-status";
import {
  contaTemDominioProprio,
  getCapacidadeDominios,
  getCapacidadeUnidadesExtras,
  getLimiteUnidades,
  planoCobrePacote,
  unidadesDoConteudoPacote,
} from "@/lib/pacotes-acesso";
import {
  avaliarElegibilidadePacotes,
} from "@/lib/pacotes-elegibilidade";
import { nomesPlanosComDominioProprio } from "@/lib/pacotes-elegibilidade-server";
import { getContaNavFlags } from "@/lib/conta-nav-flags";
import { painelDaPessoa } from "@/lib/painel-da-pessoa";
import { prisma } from "@/lib/prisma";
import { montarSnapshotTimelinePagamento } from "@/lib/reconciliar-assinatura-manual";
import { reconciliarVigenteDaContaSeStale } from "@/lib/reconcile-preapproval";
import { getSiteBrandLogos } from "@/lib/site-config";
import { getRootDomain } from "@/lib/tenant";
import { normalizeUploadPublicUrl } from "@/lib/uploads";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Poeira Tecnologia — Dashboard" };

function calcularDiasRestantes(data: Date): number {
  const agora = new Date();
  const diffMs = data.getTime() - agora.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function resumoConteudoPacote(
  tipo: string,
  conteudo: unknown,
): string | null {
  if (!conteudo || typeof conteudo !== "object" || Array.isArray(conteudo)) {
    return null;
  }
  const c = conteudo as Record<string, unknown>;
  if (tipo === "TEMAS" && Array.isArray(c.temas)) {
    return `${c.temas.length} tema(s)`;
  }
  if (tipo === "PALETAS" && Array.isArray(c.paletas)) {
    return `${c.paletas.length} paleta(s)`;
  }
  if (tipo === "UNIDADES") {
    const n =
      typeof c.unidadesExtras === "number"
        ? c.unidadesExtras
        : Number(c.unidadesExtras);
    if (Number.isFinite(n) && n > 0) {
      return `+${n} unidade(s) por unidade de pacote`;
    }
  }
  if (tipo === "DOMINIO") {
    return "1 domínio próprio por unidade";
  }
  return null;
}

type Props = {
  searchParams: Promise<{
    aba?: string;
    tipo?: string;
    avisoCheckout?: string;
  }>;
};

export default async function DashboardPage({ searchParams }: Props) {
  const session = await auth();
  const params = await searchParams;

  if (!session?.user) {
    // Link de outra tela para uma aba (ex.: domínio): volta para ela após o login.
    redirect(
      params.aba
        ? `/login?redirect=${encodeURIComponent(`/dashboard?aba=${params.aba}`)}`
        : "/login",
    );
  }

  const accountId = session.user.accountId;
  // Cada pessoa vê um painel só: sem unidade/nicho, vai pro afiliado ou pra página inicial.
  const painel = await painelDaPessoa({ userId: session.user.id, accountId });
  if (!accountId || painel.principal !== "negocio") {
    redirect(painel.href);
  }

  // Reconcile on-demand da vigente se mpStatus authorized/pending e stale >3min.
  // Timeout 3s → segue com estado antigo (não bloqueia o painel).
  await reconciliarVigenteDaContaSeStale(accountId);

  // Expira Account.CANCELADO quando o período pago pós-cancelamento acabou.
  // Também reconcilia acesso provisório expirado (uma vez).
  const [, accountStatusSync] = await Promise.all([
    sincronizarAcessosProvisoriosDaConta(accountId),
    sincronizarStatusAposPeriodoPago(accountId),
  ]);

  const tenantAccount = await prisma.account.findUnique({
    where: { id: accountId },
    select: {
      id: true,
      nome: true,
      nicho: true,
      status: true,
      trialExpiraEm: true,
      mpCardId: true,
      boasVindasVistaEm: true,
      mostrarBoasVindas: true,
      cpf: true,
      telefone: true,
      cep: true,
      logradouro: true,
      numero: true,
      complemento: true,
      bairro: true,
      cidade: true,
      estado: true,
      subdominios: {
        orderBy: { createdAt: "asc" },
        select: { slug: true },
        take: 1,
      },
      unidades: {
        where: { principal: true },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: {
          subdominio: { select: { slug: true } },
        },
      },
    },
  });

  if (!tenantAccount) {
    redirect("/");
  }

  // Garante status sincronizado na resposta (race com update acima).
  tenantAccount.status = accountStatusSync;

  const [
    historicoRaw,
    dbUser,
    maxUnidadesEfetivo,
    temDominioEfetivo,
    valorMensal,
    logos,
    pacotesAtivos,
    accountPacotesAtivos,
    capacidadeDominio,
    capacidadeUnidades,
    planosComDominio,
  ] = await Promise.all([
    prisma.subscription.findMany({
      where: { accountId },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
      take: 50,
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        nome: true,
        sobrenome: true,
        email: true,
        telefone: true,
        fotoPerfil: true,
      },
    }),
    getLimiteUnidades(accountId),
    contaTemDominioProprio(accountId),
    valorMensalConta(accountId),
    getSiteBrandLogos(),
    prisma.pacote.findMany({
      where: { ativo: true },
      orderBy: [{ tipo: "asc" }, { nome: "asc" }],
    }),
    prisma.accountPacote.findMany({
      where: { accountId, ativo: true, suspensoPorPlano: false },
      include: {
        pacote: {
          select: {
            id: true,
            nome: true,
            descricao: true,
            tipo: true,
            preco: true,
            conteudo: true,
            ativo: true,
          },
        },
      },
      orderBy: { criadoEm: "asc" },
    }),
    getCapacidadeDominios(accountId),
    getCapacidadeUnidadesExtras(accountId),
    nomesPlanosComDominioProprio(),
  ]);

  let subscriptionsConta = historicoRaw;
  let historicoCobranças = await enriquecerHistoricoCobrancas(
    accountId,
    subscriptionsConta,
  );

  const flagsCtx = await carregarContextoFlagsCanonico(accountId);

  // Fonte única — painel e pós-checkout NÃO divergem.
  let estadoCanonico = estadoContaCanonico(
    {
      status: tenantAccount.status,
      trialExpiraEm: tenantAccount.trialExpiraEm,
    },
    subscriptionsConta,
    undefined,
    flagsCtx,
  );
  if (estadoCanonico.estado === "RECUSADO") {
    const cancelou = await cancelarPreapprovalOrfaoSeRecusado({
      accountId,
      subscriptions: subscriptionsConta,
    });
    if (cancelou) {
      subscriptionsConta = await prisma.subscription.findMany({
        where: { accountId },
        include: { plan: true },
        orderBy: { criadaEm: "desc" },
        take: 50,
      });
      historicoCobranças = await enriquecerHistoricoCobrancas(
        accountId,
        subscriptionsConta,
      );
      estadoCanonico = estadoContaCanonico(
        {
          status: tenantAccount.status,
          trialExpiraEm: tenantAccount.trialExpiraEm,
        },
        subscriptionsConta,
        undefined,
        flagsCtx,
      );
    }
  }

  const elegibilidadePacotes = avaliarElegibilidadePacotes(
    tenantAccount.status,
    subscriptionsConta,
  );
  // Fonte única: modo da UI canônica (gates) — apresentação é ortogonal.
  const modoPlano = estadoCanonicoParaModoExibicao(estadoCanonico.estado);
  const assinatura = assinaturaParaEstadoCanonico(
    estadoCanonico.estado,
    subscriptionsConta,
  );

  const paymentAttemptsRaw = await prisma.paymentAttempt.findMany({
    where: {
      subscription: { accountId },
    },
    orderBy: { criadaEm: "desc" },
    take: 40,
  });
  const paymentAttempts: PaymentAttemptParaApresentacao[] =
    paymentAttemptsRaw.map((a) => ({
      id: a.id,
      subscriptionId: a.subscriptionId,
      status: a.status,
      motivo: a.motivo,
      metodoPagamento: a.metodoPagamento,
      criadaEm: a.criadaEm,
      atualizadaEm: a.atualizadaEm,
      mpStatus: a.mpStatus,
      mpStatusDetail: a.mpStatusDetail,
      valor: Number(a.valor),
      expiraEm: a.expiraEm,
      pixQrCode: a.pixQrCode,
      pixQrCodeBase64: a.pixQrCodeBase64,
      pixTicketUrl: a.pixTicketUrl,
    }));

  const apresentacaoBilling = derivarApresentacaoBilling(
    {
      status: tenantAccount.status,
      trialExpiraEm: tenantAccount.trialExpiraEm,
    },
    subscriptionsConta,
    paymentAttempts,
  );
  const apresentacao = serializarApresentacaoBilling(apresentacaoBilling);

  const mudancaPlanoCampos =
    apresentacao.modo === "plano_ativo" && assinatura
      ? await prisma.subscription.findUnique({
          where: { id: assinatura.id },
          select: {
            proximoPlanoId: true,
            upgradeParaPlanoId: true,
            proximoPlano: { select: { nome: true, preco: true } },
            upgradeParaPlano: { select: { nome: true } },
          },
        })
      : null;
  const acessoAte =
    modoPlano === "ativo" ||
    modoPlano === "cancelado_com_acesso" ||
    modoPlano === "vencido"
      ? (assinatura ? fimPeriodoPago(assinatura) : null)
      : null;
  const metodoAssinatura = assinatura?.metodoPagamento ?? null;
  // Retry de cartão só na assinatura ATIVA com cartão + avisoRenovação / recycling.
  // Nunca usar PreApproval antigo de tentativa falha quando o plano ativo é Pix.
  const alertaCobranca =
    modoPlano === "ativo" &&
    assinatura &&
    metodoEhCartao(metodoAssinatura) &&
    (estadoCanonico.avisoRenovacao ||
      cobraEmRetry(assinatura.mpStatus) ||
      (cobraRecusada(assinatura.mpStatus) &&
        assinatura.status !== SubscriptionStatus.ATIVA))
      ? estadoCanonico.avisoRenovacao || cobraEmRetry(assinatura.mpStatus)
        ? ("retry" as const)
        : ("recusado" as const)
      : null;
  const plano = assinatura?.plan ?? null;
  const nomePlanoExibicao =
    estadoCanonico.planoNome ??
    (modoPlano === "nenhum_plano"
      ? "Nenhum plano ativo"
      : modoPlano === "cancelado"
        ? "Assinatura cancelada"
        : (assinatura?.plan.nome ?? "Plano"));
  const trialExpiraEm = tenantAccount.trialExpiraEm;
  const trialAtivo =
    modoPlano === "trial" &&
    estadoCanonico.temAcessoGeral &&
    trialExpiraEm !== null &&
    trialExpiraEm > new Date();
  const trialVencido =
    modoPlano === "trial" &&
    ((tenantAccount.status === AccountStatus.TRIAL &&
      trialExpiraEm !== null &&
      trialExpiraEm <= new Date()) ||
      tenantAccount.status === AccountStatus.VENCIDO);
  const diasRestantes =
    trialAtivo && trialExpiraEm
      ? calcularDiasRestantes(trialExpiraEm)
      : (estadoCanonico.diasRestantes ?? 0);

  // DECISÃO 4 / fonte única: unidades seguem temAcessoGeral.
  const acessoUnidadePermitido = estadoCanonico.temAcessoGeral;
  const mensagemBloqueioUnidade = acessoUnidadePermitido
    ? null
    : mensagemBloqueioAcessoUnidade(modoPlano);

  // Domínio: temAcessoDominio (false no PROVISORIO) para o gate.
  // Mensagem "aguarda confirmação" só se o plano escolhido INCLUI domínio;
  // senão, cadeado normal de "plano não permite".
  const planoIncluiDominio = Boolean(
    assinatura?.plan.temDominioCustom ?? capacidadeDominio.planoIncluiDominio,
  );
  const dominioBloqueadoProvisorio =
    Boolean(mensagemDominioSeProvisorio(estadoCanonico.estado)) &&
    planoIncluiDominio;
  const temDominioGate =
    estadoCanonico.temAcessoDominio ||
    (temDominioEfetivo &&
      estadoCanonico.estado === "ATIVO" &&
      estadoCanonico.temAcessoGeral);
  const mensagemDominioBloqueado = dominioBloqueadoProvisorio
    ? mensagemDominioSeProvisorio(estadoCanonico.estado)
    : null;

  const dataRenovacao =
    modoPlano === "ativo"
      ? (assinatura?.proximaCobranca ?? assinatura?.renovaEm ?? null)
      : modoPlano === "cancelado_com_acesso"
        ? acessoAte
        : null;
  const diasAteRenovar =
    modoPlano === "ativo" && dataRenovacao
      ? calcularDiasRestantes(dataRenovacao)
      : modoPlano === "cancelado_com_acesso" && acessoAte
        ? calcularDiasRestantes(acessoAte)
        : (estadoCanonico.diasRestantes ?? null);

  const valorMensalExibicao =
    assinatura && valorMensal.precoPlano === 0 && modoPlano !== "trial"
      ? Number(assinatura.precoPagoNoMomento) + valorMensal.precoPacotes
      : valorMensal.total;

  const slugPrincipal =
    tenantAccount.unidades[0]?.subdominio?.slug ??
    tenantAccount.subdominios[0]?.slug ??
    "";

  const rootDomain = getRootDomain();
  const isDev = process.env.NODE_ENV === "development";
  const tenantUrl = slugPrincipal
    ? isDev
      ? `http://${slugPrincipal}.localhost:3000`
      : `https://${slugPrincipal}.${rootDomain}`
    : isDev
      ? "http://localhost:3000"
      : `https://${rootDomain}`;

  const jaPossuiIds = new Set(
    accountPacotesAtivos
      .filter((ap) => ap.pacote.ativo)
      .map((ap) => ap.pacoteId),
  );

  const meusPacotes: MeuPacoteItem[] = accountPacotesAtivos
    .filter((ap) => ap.pacote.ativo)
    .map((ap) => {
      const qtd = Math.max(1, ap.quantidade);
      const qtdCancelando = Math.max(0, ap.quantidadeCancelamentoAgendada ?? 0);
      const unitario = Number(ap.pacote.preco);
      const unidadesPor =
        ap.pacote.tipo === "UNIDADES"
          ? unidadesDoConteudoPacote(ap.pacote.conteudo)
          : 1;
      const descricao =
        ap.pacote.descricao?.trim() ||
        (ap.pacote.tipo === "UNIDADES"
          ? `+${unidadesPor * qtd} unidades extras`
          : resumoConteudoPacote(ap.pacote.tipo, ap.pacote.conteudo));
      return {
        accountPacoteId: ap.id,
        pacoteId: ap.pacoteId,
        nome: ap.pacote.nome,
        descricao,
        tipo: ap.pacote.tipo as TipoPacoteVitrine,
        precoUnitario: unitario,
        precoMensal: unitario * qtd,
        quantidade: qtd,
        quantidadeCancelamentoAgendada: qtdCancelando > 0 ? qtdCancelando : null,
        ativoDesde: ap.criadoEm.toISOString(),
        cancelamentoAgendadoEm: ap.cancelamentoAgendadoEm?.toISOString() ?? null,
      };
    });

  const pacotesVitrine: PacoteVitrineItem[] = pacotesAtivos.map((p) => ({
    id: p.id,
    nome: p.nome,
    descricao: p.descricao,
    tipo: p.tipo as TipoPacoteVitrine,
    preco: Number(p.preco),
    inclusoNoPlano: planoCobrePacote(p, plano),
    jaPossui:
      (p.tipo === "TEMAS" || p.tipo === "PALETAS") && jaPossuiIds.has(p.id),
    conteudoResumo: resumoConteudoPacote(p.tipo, p.conteudo),
    unidadesPorPacote:
      p.tipo === "UNIDADES" ? unidadesDoConteudoPacote(p.conteudo) : 1,
  }));

  const capacidadeVitrine: CapacidadeDominioVitrine = {
    dominiosUsados: capacidadeDominio.dominiosUsados,
    dominiosDisponiveis: capacidadeDominio.dominiosDisponiveis,
    tetoCompra: capacidadeDominio.tetoCompra,
  };

  const capacidadeUnidadesVitrine: CapacidadeUnidadesVitrine = {
    usadas: capacidadeUnidades.usadas,
    teto: capacidadeUnidades.teto,
    disponiveis: capacidadeUnidades.disponiveis,
  };

  const abaInicial =
    params.aba === "pacotes" ||
    params.aba === "unidades" ||
    params.aba === "dominio" ||
    params.aba === "plano" ||
    params.aba === "suporte" ||
    params.aba === "configuracoes" ||
    params.aba === "novidades" ||
    params.aba === "financeiro" ||
    params.aba === "comofunciona" ||
    params.aba === "inicio"
      ? params.aba
      : "inicio";

  const filtroPacote =
    params.tipo === "TEMAS" ||
    params.tipo === "PALETAS" ||
    params.tipo === "UNIDADES" ||
    params.tipo === "DOMINIO"
      ? params.tipo
      : null;

  // Cadeados da sidebar: uma vez no server (estado de acesso / janela 2h).
  // Cadeado só quando o plano não permite domínio. No provisório com domínio
  // incluso: disponível no menu, travado na aba (mensagemDominioBloqueado).
  const abasBloqueadas = {
    dominio: !temDominioGate && !mensagemDominioBloqueado,
    pacotes: !elegibilidadePacotes.elegivel,
  };

  const subTimeline =
    encontrarUltimaTentativaPagamentoParaTimeline(subscriptionsConta);
  const novaTentativa =
    estadoCanonico.estado === "CANCELADO_COM_ACESSO"
      ? encontrarNovaTentativaAposCancelamento(subscriptionsConta)
      : null;
  // Em tentativa_em_curso, timeline foca a subscription da PaymentAttempt.
  const subDaTentativa =
    apresentacao.modo === "tentativa_em_curso"
      ? (subscriptionsConta.find(
          (s) => s.id === apresentacao.attempt.subscriptionId,
        ) ?? null)
      : null;
  const subParaTimeline = subDaTentativa ?? novaTentativa ?? subTimeline;
  const timelinePagamento = montarSnapshotTimelinePagamento({
    estado: estadoCanonico,
    sub: subParaTimeline
      ? {
          id: subParaTimeline.id,
          criadaEm: subParaTimeline.criadaEm,
          acessoProvisorioIniciadoEm:
            subParaTimeline.acessoProvisorioIniciadoEm,
          canceladaEm: subParaTimeline.canceladaEm,
          mpStatus: subParaTimeline.mpStatus,
          metodoPagamento: subParaTimeline.metodoPagamento ?? null,
          proximaCobranca: subParaTimeline.proximaCobranca ?? null,
          renovaEm: subParaTimeline.renovaEm ?? null,
          acessoProvisorioAte: subParaTimeline.acessoProvisorioAte ?? null,
        }
      : null,
    novaTentativaEmAndamento:
      Boolean(novaTentativa) || apresentacao.modo === "tentativa_em_curso",
  });

  const avisoCheckoutBanner = mensagemDeAvisoCheckoutQuery(
    params.avisoCheckout,
    { acessoAte },
  );

  // Confete só na 1ª ativação; flag one-shot liberada em pos-ativacao-acreditada.
  const mostrarBoasVindas =
    estadoCanonico.estado === "ATIVO" && tenantAccount.mostrarBoasVindas;

  const [navFlags, contratosConta, comprasFinanceiro, notasCliente] =
    await Promise.all([
    getContaNavFlags(accountId),
    prisma.contratoServico.findMany({
      where: { accountId },
      select: {
        id: true,
        status: true,
        valor: true,
        criadoEm: true,
        servico: { select: { nome: true } },
      },
    }),
    prisma.compraFerramenta.findMany({
      where: { accountId },
      orderBy: { criadoEm: "desc" },
      take: 40,
      select: {
        id: true,
        status: true,
        valorPago: true,
        criadoEm: true,
        ferramenta: { select: { nome: true } },
      },
    }),
    prisma.notaFiscal.findMany({
      where: { accountId },
      orderBy: { criadoEm: "desc" },
      select: {
        id: true,
        transacaoId: true,
        transacaoTipo: true,
        numero: true,
        arquivo: true,
        criadoEm: true,
      },
    }),
  ]);

  const rotuloStatusPagamento = (status: string) => {
    if (status === "pago") return "Pago";
    if (status === "pendente") return "Pendente";
    if (status === "reembolsado") return "Reembolsado";
    return "Recusado";
  };

  const planoPorSub = new Map(
    subscriptionsConta.map((s) => [s.id, s.plan.nome]),
  );
  const pagamentosCliente = [
    ...paymentAttemptsRaw.map((a) => {
      const st = statusUiDePaymentAttempt(a.status, a.mpStatus);
      return {
        id: a.id,
        data: a.criadaEm.toISOString(),
        descricao: planoPorSub.get(a.subscriptionId) ?? "Assinatura",
        valor: a.valor.toString(),
        status: rotuloStatusPagamento(st),
        tipo: "SUBSCRIPTION",
      };
    }),
    ...comprasFinanceiro.map((c) => {
      const st = statusUiDeFerramenta(c.status);
      return {
        id: c.id,
        data: c.criadoEm.toISOString(),
        descricao: c.ferramenta.nome,
        valor: c.valorPago.toString(),
        status: rotuloStatusPagamento(st),
        tipo: "FERRAMENTA",
      };
    }),
    ...contratosConta.map((c) => {
      const st = statusUiDeContrato(c.status);
      return {
        id: c.id,
        data: c.criadoEm.toISOString(),
        descricao: c.servico.nome,
        valor: c.valor?.toString() ?? "0",
        status: rotuloStatusPagamento(st),
        tipo: "SERVICO",
      };
    }),
  ].sort((a, b) => (a.data < b.data ? 1 : -1));

  return (
    <DashboardShell
      outroPainel={painel.outro}
      account={{
        id: tenantAccount.id,
        nome: tenantAccount.nome,
        nomeConta: dbUser?.nome ?? "",
        email: session.user.email ?? "",
        nicho: tenantAccount.nicho,
        slugPrincipal,
      }}
      accountStatus={tenantAccount.status}
      nomeUsuario={dbUser?.nome ?? ""}
      perfilUsuario={{
        nome: dbUser?.nome ?? "",
        sobrenome: dbUser?.sobrenome ?? null,
        email: dbUser?.email ?? session.user.email ?? "",
        telefone: dbUser?.telefone ?? null,
        fotoPerfil: normalizeUploadPublicUrl(dbUser?.fotoPerfil) ?? null,
      }}
      modoPlano={modoPlano}
      nomePlanoExibicao={nomePlanoExibicao}
      acessoAte={acessoAte?.toISOString() ?? null}
      acessoProvisorioAte={
        estadoCanonico.acessoProvisorioAte?.toISOString() ?? null
      }
      mensagemAcessoProvisorio={estadoCanonico.mensagem ?? null}
      ctaPlano={estadoCanonico.cta}
      estadoCanonico={{
        estado: estadoCanonico.estado,
        mensagem: estadoCanonico.mensagem,
        cta: estadoCanonico.cta,
        avisoRenovacao: estadoCanonico.avisoRenovacao ?? false,
        acessoProvisorioAte:
          estadoCanonico.acessoProvisorioAte?.toISOString() ?? null,
        diasRestantes: estadoCanonico.diasRestantes ?? null,
        flags: estadoCanonico.flags,
      }}
      apresentacao={apresentacao}
      metodoPagamento={metodoAssinatura}
      acessoUnidadePermitido={acessoUnidadePermitido}
      mensagemBloqueioUnidade={mensagemBloqueioUnidade}
      assinatura={
        assinatura
          ? {
              precoPagoNoMomento: assinatura.precoPagoNoMomento.toString(),
              createdAt: assinatura.criadaEm.toISOString(),
              proximaCobranca: assinatura.proximaCobranca?.toISOString() ?? null,
              renovaEm: assinatura.renovaEm?.toISOString() ?? null,
              cortesiaAte: assinatura.cortesiaAte?.toISOString() ?? null,
              plan: {
                id: assinatura.plan.id,
                nome: assinatura.plan.nome,
                maxUnidades: assinatura.plan.maxUnidades,
                temDominioCustom: assinatura.plan.temDominioCustom,
                features: assinatura.plan.features,
              },
              mudancaAgendada:
                mudancaPlanoCampos?.proximoPlanoId &&
                mudancaPlanoCampos.proximoPlano
                  ? {
                      planoNovoNome: mudancaPlanoCampos.proximoPlano.nome,
                      planoNovoPreco: Number(
                        mudancaPlanoCampos.proximoPlano.preco,
                      ),
                      vigenciaEm:
                        assinatura.renovaEm?.toISOString() ??
                        assinatura.proximaCobranca?.toISOString() ??
                        null,
                    }
                  : null,
              upgradeEmProcessamento:
                mudancaPlanoCampos?.upgradeParaPlanoId &&
                mudancaPlanoCampos.upgradeParaPlano
                  ? {
                      planoNovoNome: mudancaPlanoCampos.upgradeParaPlano.nome,
                    }
                  : null,
            }
          : null
      }
      plano={
        plano && apresentacao.modo === "plano_ativo"
          ? {
              id: plano.id,
              nome: plano.nome,
              maxUnidades: plano.maxUnidades,
              temDominioCustom: plano.temDominioCustom,
              features: plano.features,
            }
          : null
      }
      limiteUnidades={maxUnidadesEfetivo}
      temDominioProprio={temDominioGate}
      mensagemDominioBloqueado={mensagemDominioBloqueado}
      valorMensal={valorMensalExibicao}
      diasAteRenovar={diasAteRenovar}
      dataRenovacao={dataRenovacao?.toISOString() ?? null}
      trialAtivo={trialAtivo}
      trialVencido={trialVencido}
      diasRestantes={diasRestantes}
      trialExpiraEm={trialExpiraEm?.toISOString() ?? null}
      tenantUrl={tenantUrl}
      logos={logos}
      dadosPessoais={{
        cpf: tenantAccount.cpf,
        telefone: tenantAccount.telefone,
        cep: tenantAccount.cep,
        logradouro: tenantAccount.logradouro,
        numero: tenantAccount.numero,
        complemento: tenantAccount.complemento,
        bairro: tenantAccount.bairro,
        cidade: tenantAccount.cidade,
        estado: tenantAccount.estado,
      }}
      historicoCobranças={historicoCobranças}
      formaPagamento={
        chave("NEXT_PUBLIC_MP_PUBLIC_KEY") &&
        apresentacao.modo === "plano_ativo"
          ? {
              mpPublicKey: chave("NEXT_PUBLIC_MP_PUBLIC_KEY"),
              metodoPagamento: metodoAssinatura,
              cardLastFour:
                metodoEhCartao(metodoAssinatura)
                  ? (assinatura?.mpCardLastFour ?? null)
                  : null,
              cardBrand:
                metodoEhCartao(metodoAssinatura)
                  ? (assinatura?.mpCardBrand ?? null)
                  : null,
              temCartaoSalvo:
                metodoEhCartao(metodoAssinatura) &&
                Boolean(tenantAccount.mpCardId),
              temRecorrencia:
                metodoEhCartao(metodoAssinatura) &&
                Boolean(assinatura?.mpPreapprovalId),
              proximaCobranca:
                assinatura?.proximaCobranca?.toISOString() ??
                assinatura?.renovaEm?.toISOString() ??
                null,
              alertaCobranca,
              trocaMetodoAgendadaPara:
                assinatura?.trocaMetodoAgendadaPara ?? null,
            }
          : null
      }
      timelinePagamento={timelinePagamento}
      avisoCheckoutBanner={avisoCheckoutBanner}
      mostrarBoasVindas={mostrarBoasVindas}
      pacotesVitrine={pacotesVitrine}
      meusPacotes={meusPacotes}
      nomePlanoCobranca={
        valorMensal.precoPlano > 0
          ? (plano?.nome ?? nomePlanoExibicao)
          : nomePlanoExibicao
      }
      precoPlanoCobranca={valorMensal.precoPlano}
      capacidadeDominio={capacidadeVitrine}
      capacidadeUnidades={capacidadeUnidadesVitrine}
      pacotesElegibilidade={{
        elegivel: elegibilidadePacotes.elegivel,
        motivo: elegibilidadePacotes.motivo,
      }}
      planosComDominio={planosComDominio}
      abasBloqueadas={abasBloqueadas}
      abaInicial={abaInicial}
      filtroPacoteInicial={filtroPacote}
      navFlags={navFlags}
      financeiroCliente={{
        proximaCobranca:
          assinatura?.proximaCobranca?.toISOString() ??
          assinatura?.renovaEm?.toISOString() ??
          null,
        valorProxima: assinatura?.precoPagoNoMomento.toString() ?? null,
        pagamentos: pagamentosCliente,
        notas: notasCliente.map((n) => ({
          id: n.id,
          transacaoId: n.transacaoId,
          transacaoTipo: n.transacaoTipo,
          numero: n.numero,
          arquivo: n.arquivo,
          criadoEm: n.criadoEm.toISOString(),
        })),
      }}
    />
  );
}
