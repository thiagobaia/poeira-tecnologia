"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import {
  classificarCategoriaFiscal,
  type CategoriaFiscal,
} from "@/lib/fiscal-categorias";
import { formatarData } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  buildScopeWhere,
  resolveQueryScope,
} from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { revalidatePath } from "next/cache";
import { calcularImpostoEstimado } from "@/lib/fiscal/calculadora";
import type { Regime } from "@/lib/fiscal/regimes";

export type ExtratoIRMovimento = {
  id: string;
  data: string;
  descricao: string;
  tipo: "RECEITA" | "DESPESA";
  categoriaFiscal: CategoriaFiscal;
  numeroNF: string | null;
  cnpjFornecedor: string | null;
  cpfPrestador: string | null;
  valor: number;
  dedutivel: boolean;
};

export type ExtratoIRResumo = {
  receitaBruta: number;
  despesasDedutiveis: number;
  despesasNaoDedutiveis: number;
  baseCalculoEstimada: number;
  dasEstimado: number | null;
  estimativaDisponivel: boolean;
  formulaDasEstimado: string | null;
};

export type ExtratoIRDados = {
  negocio: {
    logo: string | null;
    nome: string;
    tipoJuridico: string | null;
    cnpj: string | null;
    cpf: string | null;
    cpfProprietario: string | null;
    nomeProprietario: string | null;
    regimeTributario: string | null;
  };
  periodo: {
    ano: number;
    mes: number | null;
    label: string;
  };
  resumo: ExtratoIRResumo;
  movimentos: ExtratoIRMovimento[];
};

function revalidateExtratoIR(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/financeiro/extrato-ir"));
}

function buildPeriodo(ano: number, mes: number | null) {
  if (mes) {
    const inicio = new Date(ano, mes - 1, 1, 0, 0, 0, 0);
    const fim = new Date(ano, mes, 0, 23, 59, 59, 999);
    const label = `${String(mes).padStart(2, "0")}/${ano}`;
    return { inicio, fim, label, ano, mes };
  }

  const inicio = new Date(ano, 0, 1, 0, 0, 0, 0);
  const fim = new Date(ano, 11, 31, 23, 59, 59, 999);
  return { inicio, fim, label: String(ano), ano, mes: null };
}

export async function buscarDadosExtratoIR(
  tenantSlug: string,
  ano: number,
  mes?: number | null,
): Promise<ExtratoIRDados> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(
    account.id,
  );
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const periodo = buildPeriodo(ano, mes ?? null);

  const movimentosDb = await prisma.movimentoFinanceiro.findMany({
    where: {
      ...scopeWhere,
      data: { gte: periodo.inicio, lte: periodo.fim },
    },
    orderBy: [{ data: "desc" }, { id: "desc" }],
  });

  const movimentos: ExtratoIRMovimento[] = movimentosDb.map((movimento) => {
    const categoriaFiscal = classificarCategoriaFiscal({
      tipo: movimento.tipo,
      origem: movimento.origem,
      tipoReceita: movimento.tipoReceita,
      dedutivel: movimento.dedutivel,
      numeroNF: movimento.numeroNF,
      cnpjFornecedor: movimento.cnpjFornecedor,
      cpfPrestador: movimento.cpfPrestador,
    });

    return {
      id: movimento.id,
      data: formatarData(movimento.data),
      descricao: movimento.descricao,
      tipo: movimento.tipo,
      categoriaFiscal,
      numeroNF: movimento.numeroNF,
      cnpjFornecedor: movimento.cnpjFornecedor,
      cpfPrestador: movimento.cpfPrestador,
      valor: Number(movimento.valor),
      dedutivel:
        movimento.dedutivel ||
        categoriaFiscal === "DESPESA_DEDUCIVEL" ||
        categoriaFiscal === "COMISSOES_PAGAS",
    };
  });

  const receitaBruta = movimentos
    .filter((item) => item.tipo === "RECEITA")
    .reduce((acc, item) => acc + item.valor, 0);

  const despesasDedutiveis = movimentos
    .filter(
      (item) =>
        item.tipo === "DESPESA" &&
        (item.categoriaFiscal === "DESPESA_DEDUCIVEL" ||
          item.categoriaFiscal === "COMISSOES_PAGAS"),
    )
    .reduce((acc, item) => acc + item.valor, 0);

  const despesasNaoDedutiveis = movimentos
    .filter((item) => item.categoriaFiscal === "DESPESA_NAO_DEDUCIVEL")
    .reduce((acc, item) => acc + item.valor, 0);

  const mesesNoPeriodo = mes ? 1 : 12;

  const unidadeFiscal =
    unidadeId !== null
      ? await prisma.unidade.findUnique({
          where: { id: unidadeId },
          select: {
            id: true,
            nome: true,
            tipoJuridico: true,
            regimeTributario: true,
            cnpj: true,
            cpf: true,
            cpfProprietario: true,
            nomeProprietario: true,
          },
        })
      : await prisma.unidade.findFirst({
          where: {
            accountId: account.id,
            principal: true,
            ativa: true,
          },
          select: {
            id: true,
            nome: true,
            tipoJuridico: true,
            regimeTributario: true,
            cnpj: true,
            cpf: true,
            cpfProprietario: true,
            nomeProprietario: true,
          },
        });

  const logoUnidadeFiscal = unidadeFiscal?.id
    ? (
        await prisma.tenantSiteConfig.findUnique({
          where: { unidadeId: unidadeFiscal.id },
          select: { logo: true },
        })
      )?.logo ?? null
    : null;

  const regimeDaUnidade = (
    unidadeFiscal?.regimeTributario ??
    account.regimeTributario ??
    "NENHUM"
  ) as Regime;

  const parametroFiscal = unidadeFiscal?.id
    ? await prisma.parametroFiscal.findUnique({
        where: {
          unidadeId_ano: { unidadeId: unidadeFiscal.id, ano },
        },
      })
    : null;

  const valoresParametroFiscal =
    parametroFiscal?.valores &&
    typeof parametroFiscal.valores === "object" &&
    !Array.isArray(parametroFiscal.valores)
      ? (parametroFiscal.valores as Record<string, unknown>)
      : {};

  const resultadoMotor = calcularImpostoEstimado(regimeDaUnidade, {
    receita: receitaBruta,
    despesas: despesasDedutiveis,
    mesesAtivos: mesesNoPeriodo,
    valores: valoresParametroFiscal,
  });

  const estimativaDisponivel = !resultadoMotor.faltaConfigurar;

  // Mantemos o campo como `dasEstimado` por compatibilidade, mas ele representa o imposto
  // estimado do regime (exceto PF, que não recolhe DAS).
  const dasEstimado =
    regimeDaUnidade === "PESSOA_FISICA" ? null : resultadoMotor.impostoEstimado;

  return {
    negocio: {
      logo: logoUnidadeFiscal,
      nome: unidadeFiscal?.nome ?? account.nome,
      tipoJuridico: unidadeFiscal?.tipoJuridico ?? account.tipoJuridico,
      cnpj: unidadeFiscal?.cnpj ?? account.cnpj,
      cpf: unidadeFiscal?.cpf ?? account.cpf,
      cpfProprietario:
        unidadeFiscal?.cpfProprietario ?? account.cpfProprietario,
      nomeProprietario:
        unidadeFiscal?.nomeProprietario ?? account.nomeProprietario,
      regimeTributario:
        unidadeFiscal?.regimeTributario ?? account.regimeTributario,
    },
    periodo: {
      ano: periodo.ano,
      mes: periodo.mes,
      label: periodo.label,
    },
    resumo: {
      receitaBruta,
      despesasDedutiveis,
      despesasNaoDedutiveis,
      baseCalculoEstimada: receitaBruta - despesasDedutiveis,
      dasEstimado:
        resultadoMotor.faltaConfigurar || dasEstimado === null
          ? null
          : dasEstimado,
      estimativaDisponivel,
      formulaDasEstimado: resultadoMotor.faltaConfigurar
        ? resultadoMotor.formula
        : resultadoMotor.formula,
    },
    movimentos,
  };
}

export async function revalidarExtratoIR(tenantSlug: string) {
  revalidateExtratoIR(tenantSlug);
}
