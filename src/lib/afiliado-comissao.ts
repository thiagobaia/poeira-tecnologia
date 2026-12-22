import { ComissaoStatus } from "@/generated/prisma/client";
import { atribuirIndicacao, lerRefDoCookie } from "@/lib/afiliado-indicacao";
import { enfileirarPostback } from "@/lib/afiliados/postback";
import {
  normalizarCodigo,
  type TipoOrigemComissao,
  TIPOS_ORIGEM_COMISSAO,
} from "@/lib/afiliado-ref";
import { prisma } from "@/lib/prisma";

export { NIVEIS_COMISSAO_PADRAO } from "@/lib/afiliados/niveis-padrao";

/**
 * Vínculo de uma conta que já existe (compra avulsa, pedido de serviço) ao
 * afiliado do cookie. Grava o rastro (sub/UTMs) quando o código é o do cookie.
 */
export async function vincularAfiliadoPorCodigo(
  accountId: string,
  codigo: string | null | undefined,
) {
  const codigoLimpo = normalizarCodigo(codigo);
  if (!codigoLimpo) return null;
  const account = await prisma.account.findUnique({
    where: { id: accountId },
    select: { afiliadoIndicadorId: true, email: true },
  });
  if (!account || account.afiliadoIndicadorId) return null;
  const refCookie = await lerRefDoCookie();
  const ref = refCookie?.codigo === codigoLimpo ? refCookie : null;
  const feita = await prisma.$transaction((tx) =>
    atribuirIndicacao(tx, {
      accountId,
      emailCliente: account.email,
      ref,
      codigoInformado: codigoLimpo,
      origemPadrao: "conta",
    }),
  );
  if (feita) void enfileirarPostback(feita.afiliadoId, "cadastro", feita.indicacaoId);
  return feita?.afiliadoId ?? null;
}

/**
 * Gera comissão para o afiliado quando um pagamento é confirmado.
 * Nicho (plano): recorrente, todo mês em que a assinatura é paga (idempotente
 * por subscription + mês/ano). Todo plano inclui a Central (plans.libera_chefes),
 * então a Central entra na comissão recorrente junto com o plano.
 * Ferramenta: única por compra.
 * Serviço: única por contrato (avulso ou primeira mensalidade).
 */
export async function gerarComissaoAfiliado({
  accountId,
  subscriptionId,
  tipoOrigem = "NICHO",
  origemId,
  valorPago,
  mesReferencia,
  anoReferencia,
}: {
  accountId: string;
  subscriptionId?: string | null;
  tipoOrigem?: TipoOrigemComissao;
  origemId?: string | null;
  valorPago: number;
  mesReferencia: number;
  anoReferencia: number;
}) {
  if (!TIPOS_ORIGEM_COMISSAO.includes(tipoOrigem)) return null;

  const origemEfetiva = origemId ?? subscriptionId ?? null;
  if (!origemEfetiva) return null;

  const account = await prisma.account.findUnique({
    where: { id: accountId },
    include: {
      afiliadoIndicador: true,
    },
  });

  if (!account?.afiliadoIndicador) return null;

  const afiliado = account.afiliadoIndicador;

  const nivelConfig = await prisma.nivelComissao.findUnique({
    where: { nivel: afiliado.nivel },
  });

  if (!nivelConfig) return null;

  const percentual = Number(nivelConfig.percentual);
  const valorComissao = (valorPago * percentual) / 100;

  const existente =
    tipoOrigem === "NICHO"
      ? await prisma.comissao.findFirst({
          where: {
            afiliadoId: afiliado.id,
            accountId,
            mesReferencia,
            anoReferencia,
            OR: [
              { subscriptionId: origemEfetiva },
              { tipoOrigem: "NICHO", origemId: origemEfetiva },
            ],
          },
        })
      : await prisma.comissao.findFirst({
          where: {
            afiliadoId: afiliado.id,
            tipoOrigem,
            origemId: origemEfetiva,
          },
        });
  if (existente) return existente;

  const comissao = await prisma.comissao.create({
    data: {
      afiliadoId: afiliado.id,
      accountId,
      subscriptionId: tipoOrigem === "NICHO" ? origemEfetiva : null,
      tipoOrigem,
      origemId: origemEfetiva,
      valorPago,
      percentualComissao: percentual,
      valorComissao,
      status: ComissaoStatus.DISPONIVEL,
      mesReferencia,
      anoReferencia,
    },
  });

  await prisma.afiliado.update({
    where: { id: afiliado.id },
    data: {
      totalComissaoDisponivel: { increment: valorComissao },
    },
  });

  await recalcularNivelAfiliado(afiliado.id);

  const indicacao = await prisma.afiliadoIndicacao.findUnique({ where: { accountId }, select: { id: true } });
  void enfileirarPostback(afiliado.id, "pagamento", indicacao?.id ?? null, { valor: valorPago });

  return comissao;
}

/**
 * Recalcula o nível do afiliado baseado em clientes ativos.
 * Chamada após cada pagamento ou cancelamento.
 */
export async function recalcularNivelAfiliado(afiliadoId: string) {
  const totalAtivos = await prisma.account.count({
    where: {
      afiliadoIndicadorId: afiliadoId,
      status: "ATIVO",
    },
  });

  const niveis = await prisma.nivelComissao.findMany({
    orderBy: { nivel: "desc" },
  });

  const nivelCorreto = niveis.find((n) => totalAtivos >= n.clientesMinimos);

  if (nivelCorreto) {
    await prisma.afiliado.update({
      where: { id: afiliadoId },
      data: {
        nivel: nivelCorreto.nivel,
        totalClientesAtivos: totalAtivos,
      },
    });
  }

  return totalAtivos;
}
