"use server";

import { buscarDadosFinanceiros } from "@/actions/tenant/financeiro";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { normalizarBusca } from "@/lib/busca-funcoes";
import { contarClientesSumidos } from "@/lib/clientes-listagem";
import { prisma } from "@/lib/prisma";
import { getResultadoMesProfissionais } from "@/lib/profissionais-mes";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";

export type BuscaPainelResposta =
  | {
      tipo: "comissoes";
      profissionais: Array<{ id: string; nome: string; faturou: number; comissao: number }>;
    }
  | { tipo: "sobrou"; valor: number; receita: number; despesas: number }
  | { tipo: "sumidos"; total: number; dias: number };

export type BuscaPainelEntidades = {
  servicos: Array<{ id: string; nome: string; preco: number }>;
  profissionais: Array<{ id: string; nome: string; faturou: number; comissao: number }>;
  clientes: Array<{ id: string; nome: string; telefone: string }>;
  respostas: BuscaPainelResposta[];
};

/** Perguntas que a busca responde na própria lista (sem trocar de tela). */
const PERGUNTAS: Array<{ tipo: BuscaPainelResposta["tipo"]; padrao: RegExp }> = [
  {
    tipo: "comissoes",
    padrao: /\b(ganh\w*|comiss\w*|repasse)\b|\bpagar\b.*\b(barbeir|profission|equipe|funcion|tosador|esteticista|manicure)/,
  },
  { tipo: "sobrou", padrao: /\b(sobr\w*|lucr\w*)\b/ },
  {
    tipo: "sumidos",
    padrao: /\b(sumid\w*|sumiu|sumiram)\b|nao (volt\w*|aparec\w*|vem|veio)|faz tempo/,
  },
];

function perguntasDoTexto(texto: string) {
  const q = normalizarBusca(texto);
  return PERGUNTAS.filter((p) => p.padrao.test(q)).map((p) => p.tipo);
}

/** Termo com as palavras do texto: "corte" acha "Corte + barba". */
function filtroNome(texto: string) {
  const palavras = texto
    .trim()
    .split(/\s+/)
    .filter((p) => p.length >= 3);
  if (palavras.length === 0) return null;
  return {
    OR: palavras.map((p) => ({ nome: { contains: p, mode: "insensitive" as const } })),
  };
}

/** Serviços, profissionais e clientes pelo nome + respostas às perguntas do dono. */
export async function buscarNoPainel(tenantSlug: string, texto: string): Promise<BuscaPainelEntidades> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const termo = texto.trim();
  const vazio: BuscaPainelEntidades = { servicos: [], profissionais: [], clientes: [], respostas: [] };
  if (termo.length < 2) return vazio;

  const { scopeId, scopeType } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const perguntas = perguntasDoTexto(termo);
  const porNome = filtroNome(termo);

  const precisaResultadoMes = perguntas.includes("comissoes") || porNome !== null;
  const [servicos, profissionais, clientes, resultadoMes, financeiro, sumidos] = await Promise.all([
    porNome
      ? prisma.servico.findMany({
          where: { ...scopeWhere, ...porNome },
          orderBy: [{ ativo: "desc" }, { nome: "asc" }],
          take: 3,
          select: { id: true, nome: true, preco: true },
        })
      : [],
    prisma.profissional.findMany({
      where: {
        ...scopeWhere,
        ativo: true,
        ...(perguntas.includes("comissoes") ? {} : (porNome ?? { id: "__nenhum__" })),
      },
      orderBy: { nome: "asc" },
      take: perguntas.includes("comissoes") ? 12 : 3,
      select: { id: true, nome: true },
    }),
    prisma.cliente.findMany({
      where: {
        ...scopeWhere,
        OR: [{ nome: { contains: termo, mode: "insensitive" } }, { telefone: { contains: termo } }],
      },
      orderBy: { nome: "asc" },
      take: 4,
      select: { id: true, nome: true, telefone: true },
    }),
    precisaResultadoMes ? getResultadoMesProfissionais(account.id) : null,
    perguntas.includes("sobrou") ? buscarDadosFinanceiros(tenantSlug, { tipo: "mes-atual" }) : null,
    perguntas.includes("sumidos") ? contarClientesSumidos(account.id) : null,
  ]);

  const comResultado = profissionais.map((p) => ({
    id: p.id,
    nome: p.nome,
    faturou: resultadoMes?.get(p.id)?.faturou ?? 0,
    comissao: resultadoMes?.get(p.id)?.comissao ?? 0,
  }));

  const respostas: BuscaPainelResposta[] = [];
  for (const tipo of perguntas) {
    if (tipo === "comissoes" && comResultado.length > 0) {
      respostas.push({
        tipo,
        profissionais: [...comResultado].sort((a, b) => b.comissao - a.comissao || b.faturou - a.faturou),
      });
    } else if (tipo === "sobrou" && financeiro) {
      const { receita, despesa } = financeiro.resumo;
      respostas.push({ tipo, valor: receita - despesa, receita, despesas: despesa });
    } else if (tipo === "sumidos" && sumidos !== null) {
      respostas.push({ tipo, total: sumidos.total, dias: sumidos.dias });
    }
  }

  return {
    servicos: servicos.map((s) => ({ id: s.id, nome: s.nome, preco: Number(s.preco) })),
    // Na pergunta de comissão a lista já vem na resposta: não repete.
    profissionais: perguntas.includes("comissoes") ? [] : comResultado,
    clientes,
    respostas,
  };
}

/** Busca que não resolveu: nada achado, ou abriu um resultado e voltou em < 5s. */
export async function registrarBuscaSemResultado(tenantSlug: string, termo: string): Promise<void> {
  const { account } = await requireTenantUserAction(tenantSlug);
  const limpo = normalizarBusca(termo).slice(0, 120);
  if (limpo.length < 2) return;
  await prisma.buscaSemResultado.create({ data: { negocioId: account.id, termo: limpo } });
}
