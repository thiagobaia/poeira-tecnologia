import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import {
  MetodoPagamento,
  PaymentAttemptMotivo,
  PaymentAttemptStatus,
  type Prisma,
} from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import {
  criarPagamentoProporcionalPacoteCartao,
  mercadopagoConfigurado,
  mensagemErroMp,
} from "@/lib/mercadopago";
import {
  getCapacidadeDominios,
  getCapacidadeUnidadesExtras,
  planoCobrePacote,
  TETO_UNIDADES_EXTRAS_SELF_SERVICE,
  unidadesDoConteudoPacote,
} from "@/lib/pacotes-acesso";
import {
  aplicarPacoteAcreditado,
  reverterPacoteRecusado,
  type DadosCompraPacoteJson,
  type ItemCompraPacoteJson,
} from "@/lib/pacotes-compra-server";
import {
  avaliarElegibilidadePacotesDaConta,
  respostaPacotesIndisponiveis,
} from "@/lib/pacotes-elegibilidade-server";
import { somarValorProporcionalPacotes } from "@/lib/pacotes-proporcional";
import { processarTentativaPix } from "@/lib/payment-attempt";
import { chaveIdempotenciaTentativa } from "@/lib/payment-attempt/rules";
import { prisma } from "@/lib/prisma";
import type { Pacote } from "@/generated/prisma/client";
import { NextResponse } from "next/server";

type ItemCompra = { pacoteId: string; quantidade: number };

type ItemResolvido = {
  pacote: Pacote;
  quantidadeIncremento: number;
  jaAtivo: boolean;
};

/**
 * Checkout de pacote(s) — cobrança proporcional avulsa (cartão ou Pix).
 *
 * Body: {
 *   itens[] | pacoteId+quantidade,
 *   metodo?: "CARTAO"|"PIX",
 *   formData?: Brick,
 *   forcarNovoPix?,
 *   deviceSessionId?
 * }
 *
 * Após pagamento acreditado: ativa AccountPacote + PUT PreApproval (se cartão)
 * ou atualiza precoPagoNoMomento (Pix — próxima renovação soma pacotes).
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session);
  if (bloqueioAdmin) return bloqueioAdmin;

  const accountId = session.user.accountId;

  const elegibilidade = await avaliarElegibilidadePacotesDaConta(accountId);
  if (!elegibilidade.elegivel) {
    return respostaPacotesIndisponiveis(elegibilidade.motivo);
  }

  const body = (await request.json().catch(() => ({}))) as {
    pacoteId?: string;
    quantidade?: number;
    itens?: { pacoteId?: string; quantidade?: number }[];
    metodo?: "CARTAO" | "PIX";
    forcarNovoPix?: boolean;
    deviceSessionId?: string;
    formData?: Record<string, unknown>;
  };

  const bruto: ItemCompra[] = [];
  if (Array.isArray(body.itens) && body.itens.length > 0) {
    for (const item of body.itens) {
      if (!item?.pacoteId) continue;
      bruto.push({
        pacoteId: item.pacoteId,
        quantidade: Number(item.quantidade ?? 1),
      });
    }
  } else if (body.pacoteId) {
    bruto.push({
      pacoteId: body.pacoteId,
      quantidade: Number(body.quantidade ?? 1),
    });
  }

  if (bruto.length === 0) {
    return NextResponse.json(
      { error: "Nenhum pacote informado." },
      { status: 400 },
    );
  }

  const agregado = new Map<string, number>();
  for (const item of bruto) {
    const q = Number.isFinite(item.quantidade)
      ? Math.floor(item.quantidade)
      : 0;
    if (q < 1) {
      return NextResponse.json(
        { error: "Quantidade inválida." },
        { status: 400 },
      );
    }
    agregado.set(item.pacoteId, (agregado.get(item.pacoteId) ?? 0) + q);
  }

  const pacoteIds = [...agregado.keys()];
  const [pacotes, subscription, account, existentes] = await Promise.all([
    prisma.pacote.findMany({
      where: { id: { in: pacoteIds }, ativo: true },
    }),
    prisma.subscription.findFirst({
      where: { accountId, status: "ATIVA" },
      include: { plan: true },
      orderBy: { criadaEm: "desc" },
    }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        id: true,
        email: true,
        nome: true,
        cpf: true,
        telefone: true,
        cep: true,
        logradouro: true,
        numero: true,
        createdAt: true,
        mpCustomerId: true,
        mpCardId: true,
      },
    }),
    prisma.accountPacote.findMany({
      where: { accountId, pacoteId: { in: pacoteIds } },
    }),
  ]);

  if (pacotes.length !== pacoteIds.length) {
    return NextResponse.json(
      { error: "Um ou mais pacotes não foram encontrados ou estão inativos." },
      { status: 404 },
    );
  }
  if (!subscription || !account) {
    return NextResponse.json(
      { error: "Assinatura ativa não encontrada." },
      { status: 400 },
    );
  }

  const pacotePorId = new Map(pacotes.map((p) => [p.id, p]));
  const existentePorPacote = new Map(existentes.map((e) => [e.pacoteId, e]));

  const [capacidadeUnidades, capacidadeDominio] = await Promise.all([
    getCapacidadeUnidadesExtras(accountId),
    getCapacidadeDominios(accountId),
  ]);

  let extrasUnidadesNoCarrinho = 0;
  let dominiosNoCarrinho = 0;
  const resolvidos: ItemResolvido[] = [];

  for (const [pacoteId, qtd] of agregado) {
    const pacote = pacotePorId.get(pacoteId)!;
    const existente = existentePorPacote.get(pacoteId);

    if (planoCobrePacote(pacote, subscription.plan)) {
      return NextResponse.json(
        { error: `"${pacote.nome}" já está incluso no seu plano.` },
        { status: 400 },
      );
    }

    if (pacote.tipo === "TEMAS" || pacote.tipo === "PALETAS") {
      if (existente?.ativo && !existente.suspensoPorPlano) {
        return NextResponse.json(
          { error: `Você já possui "${pacote.nome}".` },
          { status: 400 },
        );
      }
      resolvidos.push({
        pacote,
        quantidadeIncremento: 1,
        jaAtivo: false,
      });
      continue;
    }

    if (pacote.tipo === "UNIDADES") {
      const porUnidade = unidadesDoConteudoPacote(pacote.conteudo);
      extrasUnidadesNoCarrinho += porUnidade * qtd;

      if (capacidadeUnidades.disponiveis <= 0) {
        return NextResponse.json(
          {
            error: `Limite de ${TETO_UNIDADES_EXTRAS_SELF_SERVICE} unidades extras atingido. Precisa de mais? Fale com o suporte.`,
          },
          { status: 400 },
        );
      }

      resolvidos.push({
        pacote,
        quantidadeIncremento: qtd,
        jaAtivo: existente?.ativo === true && !existente.suspensoPorPlano,
      });
      continue;
    }

    if (pacote.tipo === "DOMINIO") {
      dominiosNoCarrinho += qtd;

      if (capacidadeDominio.tetoCompra <= 0) {
        return NextResponse.json(
          {
            error:
              "Você já atingiu o limite de domínios da sua conta.",
          },
          { status: 400 },
        );
      }

      resolvidos.push({
        pacote,
        quantidadeIncremento: qtd,
        jaAtivo: existente?.ativo === true && !existente.suspensoPorPlano,
      });
      continue;
    }

    return NextResponse.json(
      { error: `Tipo de pacote "${pacote.tipo}" não suportado.` },
      { status: 400 },
    );
  }

  if (extrasUnidadesNoCarrinho > capacidadeUnidades.disponiveis) {
    return NextResponse.json(
      {
        error: `Você já usa ${capacidadeUnidades.usadas} de ${capacidadeUnidades.teto} unidades extras. Só é possível comprar até +${capacidadeUnidades.disponiveis}.`,
      },
      { status: 400 },
    );
  }

  if (dominiosNoCarrinho > capacidadeDominio.tetoCompra) {
    return NextResponse.json(
      {
        error: `Máximo de ${capacidadeDominio.tetoCompra} domínio(s) disponível(is) para compra.`,
      },
      { status: 400 },
    );
  }

  const vigenciaEm = subscription.renovaEm ?? subscription.proximaCobranca;
  const proporcional = somarValorProporcionalPacotes(
    resolvidos.map((r) => ({
      valorMensal: Number(r.pacote.preco),
      quantidade: r.quantidadeIncremento,
    })),
    new Date(),
    vigenciaEm,
  );

  const itensJson: ItemCompraPacoteJson[] = resolvidos.map((r) => ({
    pacoteId: r.pacote.id,
    quantidade: r.quantidadeIncremento,
    nome: r.pacote.nome,
    precoUnitario: Number(r.pacote.preco),
  }));

  const dadosCompra: DadosCompraPacoteJson = {
    itens: itensJson,
    valorProporcional: proporcional.valorProporcional,
    valorMensalAcrescimo: proporcional.valorMensal,
    diasRestantes: proporcional.diasRestantes,
    diasNoCiclo: proporcional.diasNoCiclo,
  };
  const dadosEmJson = dadosCompra as unknown as Prisma.InputJsonValue;

  const nomes = resolvidos.map((r) => r.pacote.nome);
  const rotulo =
    nomes.length === 1 ? `"${nomes[0]}"` : `${nomes.length} pacotes`;
  const pacoteNomeBrick =
    nomes.length === 1 ? nomes[0]! : `${nomes.length} pacotes`;

  // Valor ~0 (ciclo acabando): libera na hora sem cobrança avulsa.
  if (proporcional.valorProporcional < 0.01) {
    const attemptId = `pa_${crypto.randomUUID().replace(/-/g, "")}`;
    await prisma.paymentAttempt.create({
      data: {
        id: attemptId,
        subscriptionId: subscription.id,
        metodoPagamento:
          subscription.metodoPagamento === MetodoPagamento.PIX
            ? MetodoPagamento.PIX
            : MetodoPagamento.CARTAO,
        mpIdempotencyKey: chaveIdempotenciaTentativa(attemptId),
        status: PaymentAttemptStatus.ACREDITADO,
        motivo: PaymentAttemptMotivo.PACOTE,
        valor: 0,
        mpStatus: "gratuito_fim_ciclo",
        mpStatusDetail: "pacote_sem_cobranca_imediata",
        dadosEmJson,
      },
    });

    const { aplicou, nomes: aplicados } = await aplicarPacoteAcreditado({
      accountId,
      subscriptionId: subscription.id,
      attemptId,
    });

    if (!aplicou) {
      return NextResponse.json(
        { error: "Não foi possível ativar o pacote." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      status: "approved",
      gratuito: true,
      attemptId,
      nomes: aplicados ?? nomes,
      valorProporcional: 0,
      valorMensalAcrescimo: proporcional.valorMensal,
      message: `Pacote ${rotulo} ativado. O valor mensal entra na próxima renovação.`,
    });
  }

  const metodo: MetodoPagamento =
    body.metodo === "PIX"
      ? MetodoPagamento.PIX
      : body.metodo === "CARTAO"
        ? MetodoPagamento.CARTAO
        : subscription.metodoPagamento === MetodoPagamento.PIX ||
            subscription.metodoPagamento === MetodoPagamento.BOLETO
          ? MetodoPagamento.PIX
          : MetodoPagamento.CARTAO;

  // Localhost / sem MP: registra intenção pendente (admin libera) — não trava UI.
  if (!mercadopagoConfigurado()) {
    for (const item of resolvidos) {
      await prisma.accountPacote.upsert({
        where: {
          accountId_pacoteId: {
            accountId,
            pacoteId: item.pacote.id,
          },
        },
        create: {
          accountId,
          pacoteId: item.pacote.id,
          origem: "COMPRADO",
          ativo: false,
          suspensoPorPlano: false,
          quantidade: item.quantidadeIncremento,
        },
        update: {
          origem: "COMPRADO",
          ativo: false,
          suspensoPorPlano: false,
          quantidade: item.quantidadeIncremento,
        },
      });
    }
    return NextResponse.json({
      status: "pending",
      cobranca: "pendente_producao",
      valorProporcional: proporcional.valorProporcional,
      valorMensalAcrescimo: proporcional.valorMensal,
      diasRestantes: proporcional.diasRestantes,
      message: `Pedido de ${rotulo} registrado e aguardando liberação.`,
      cobrancaDetalhe:
        "Ambiente sem cobrança automática (localhost / Mercado Pago não configurado). Os pacotes ficam pendentes — o suporte pode liberar pelo painel admin.",
    });
  }

  if (metodo === MetodoPagamento.PIX) {
    try {
      const result = await processarTentativaPix({
        accountId,
        subscriptionId: subscription.id,
        valor: proporcional.valorProporcional,
        planoNome: pacoteNomeBrick,
        account: {
          email: account.email,
          nome: account.nome,
          cpf: account.cpf,
          telefone: account.telefone,
          cep: account.cep,
          logradouro: account.logradouro,
          numero: account.numero,
          createdAt: account.createdAt,
        },
        formData: { payment_method_id: "pix" },
        deviceSessionId: body.deviceSessionId,
        forcarNovaAposExpiracao: body.forcarNovoPix === true,
        motivo: PaymentAttemptMotivo.PACOTE,
        dadosEmJson,
      });

      if (result.status === "approved") {
        const { aplicou, nomes: aplicados } = await aplicarPacoteAcreditado({
          accountId,
          subscriptionId: subscription.id,
          paymentId: result.paymentId,
          attemptId: result.attemptId,
        });
        return NextResponse.json({
          status: "approved",
          attemptId: result.attemptId,
          paymentId: result.paymentId,
          nomes: aplicados ?? nomes,
          valorProporcional: proporcional.valorProporcional,
          valorMensalAcrescimo: proporcional.valorMensal,
          message: aplicou
            ? `Pacote ${rotulo} ativado.`
            : "Pagamento confirmado.",
        });
      }

      if (result.status === "rejected") {
        await reverterPacoteRecusado({
          accountId,
          subscriptionId: subscription.id,
          paymentId: result.paymentId,
          attemptId: result.attemptId,
          mpStatus: result.mpStatus ?? "rejected",
        });
        return NextResponse.json(
          {
            error: "Não foi possível gerar o Pix do pacote. Tente novamente.",
            status: "rejected",
          },
          { status: 402 },
        );
      }

      return NextResponse.json({
        status: "pending",
        attemptId: result.attemptId,
        subscriptionId: subscription.id,
        paymentId: result.paymentId,
        valor: proporcional.valorProporcional,
        valorProporcional: proporcional.valorProporcional,
        valorMensalAcrescimo: proporcional.valorMensal,
        diasRestantes: proporcional.diasRestantes,
        pix: result.pix ?? null,
        message: "Pix gerado. Escaneie o QR Code para concluir a compra.",
      });
    } catch (err) {
      console.error("[pacotes/comprar] Pix falhou", err);
      return NextResponse.json(
        {
          error:
            mensagemErroMp(err)?.trim() ||
            "Não foi possível gerar o Pix. Tente novamente.",
        },
        { status: 502 },
      );
    }
  }

  // Cartão via Brick — cobrança avulsa proporcional.
  const cardTokenId =
    typeof body.formData?.token === "string" ? body.formData.token.trim() : "";
  if (!cardTokenId || !body.formData) {
    return NextResponse.json(
      { error: "Dados do cartão incompletos." },
      { status: 400 },
    );
  }

  const attemptId = `pa_${crypto.randomUUID().replace(/-/g, "")}`;
  const idempotencyKey = chaveIdempotenciaTentativa(attemptId);
  await prisma.paymentAttempt.create({
    data: {
      id: attemptId,
      subscriptionId: subscription.id,
      metodoPagamento: MetodoPagamento.CARTAO,
      mpIdempotencyKey: idempotencyKey,
      status: PaymentAttemptStatus.PENDENTE,
      motivo: PaymentAttemptMotivo.PACOTE,
      valor: proporcional.valorProporcional,
      dadosEmJson,
    },
  });

  try {
    const cobranca = await criarPagamentoProporcionalPacoteCartao({
      accountId,
      subscriptionId: subscription.id,
      valor: proporcional.valorProporcional,
      pacoteNome: pacoteNomeBrick,
      conta: {
        email: account.email,
        nome: account.nome,
        cpf: account.cpf,
        telefone: account.telefone,
        cep: account.cep,
        logradouro: account.logradouro,
        numero: account.numero,
        createdAt: account.createdAt,
      },
      formData: body.formData,
      deviceSessionId: body.deviceSessionId,
      idempotencyKey,
    });

    if (cobranca.paymentId) {
      await prisma.paymentAttempt.update({
        where: { id: attemptId },
        data: {
          mpPaymentId: cobranca.paymentId,
          mpStatus: cobranca.mpStatus,
          mpStatusDetail: cobranca.statusDetail,
          status:
            cobranca.status === "rejected"
              ? PaymentAttemptStatus.RECUSADO
              : PaymentAttemptStatus.PENDENTE,
        },
      });
    }

    if (cobranca.status === "rejected") {
      await reverterPacoteRecusado({
        accountId,
        subscriptionId: subscription.id,
        paymentId: cobranca.paymentId,
        attemptId,
        mpStatus: cobranca.statusDetail ?? "rejected",
      });
      return NextResponse.json(
        {
          error:
            "O pagamento do pacote foi recusado. Nenhum pacote foi ativado.",
          status: "rejected",
          statusDetail: cobranca.statusDetail,
          attemptId,
        },
        { status: 402 },
      );
    }

    if (cobranca.status === "approved") {
      const { aplicou, nomes: aplicados } = await aplicarPacoteAcreditado({
        accountId,
        subscriptionId: subscription.id,
        paymentId: cobranca.paymentId,
        attemptId,
      });
      return NextResponse.json({
        status: "approved",
        attemptId,
        paymentId: cobranca.paymentId,
        nomes: aplicados ?? nomes,
        valorProporcional: proporcional.valorProporcional,
        valorMensalAcrescimo: proporcional.valorMensal,
        message: aplicou
          ? `Pacote ${rotulo} ativado.`
          : "Pagamento confirmado.",
      });
    }

    return NextResponse.json({
      status: "pending",
      attemptId,
      paymentId: cobranca.paymentId,
      subscriptionId: subscription.id,
      valor: proporcional.valorProporcional,
      valorProporcional: proporcional.valorProporcional,
      valorMensalAcrescimo: proporcional.valorMensal,
      message:
        "Estamos confirmando o pagamento. Seu pacote será liberado em breve.",
    });
  } catch (err) {
    await prisma.paymentAttempt.update({
      where: { id: attemptId },
      data: {
        status: PaymentAttemptStatus.RECUSADO,
        mpStatus: "error",
        mpStatusDetail: mensagemErroMp(err) ?? "error",
      },
    });
    console.error("[pacotes/comprar] cartão falhou", err);
    return NextResponse.json(
      {
        error:
          mensagemErroMp(err)?.trim() ||
          "Não foi possível cobrar o pacote. Tente novamente.",
        attemptId,
      },
      { status: 502 },
    );
  }
}
