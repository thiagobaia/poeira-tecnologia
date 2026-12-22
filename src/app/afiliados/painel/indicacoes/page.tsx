import { Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao, formatarDia, situacaoIndicacao, type Situacao } from "@/lib/afiliados/painel";
import { formatarMoeda } from "@/lib/format";
import { NICHO_LABELS, type NichoValue } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";

const BASE = "/afiliados/painel/indicacoes";

const SITUACOES: Array<{ id: Situacao; rotulo: string }> = [
  { id: "pagante", rotulo: "Pagantes" },
  { id: "teste", rotulo: "Em teste" },
  { id: "vencido", rotulo: "Teste vencido" },
  { id: "cancelado", rotulo: "Cancelados" },
];
const ROTULO_SITUACAO: Record<Situacao, string> = { pagante: "Pagante", teste: "Em teste", vencido: "Teste vencido", cancelado: "Cancelado" };

/** Só o primeiro nome do dono (privacidade do cliente indicado). */
function primeiroNome(nome: string | null | undefined) {
  const p = nome?.trim().split(/\s+/)[0];
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "Cliente";
}

export default async function IndicadosAfiliado({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const { s } = await searchParams;
  const filtro = SITUACOES.find((x) => x.id === s)?.id ?? null;
  const agora = new Date();

  const [contas, comissoes] = await Promise.all([
    prisma.account.findMany({
      where: { afiliadoIndicadorId: afiliado.id },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        nicho: true,
        status: true,
        trialExpiraEm: true,
        createdAt: true,
        cidade: true,
        users: { where: { role: "CLIENT_ADMIN" }, orderBy: { createdAt: "asc" }, take: 1, select: { nome: true } },
        unidades: { where: { principal: true }, take: 1, select: { cidade: true } },
        subscriptions: {
          orderBy: { criadaEm: "desc" },
          take: 5,
          select: { status: true, precoPagoNoMomento: true, plan: { select: { nome: true, preco: true } } },
        },
        indicacaoAfiliado: { select: { sub: true, utmCampaign: true, origem: true, cupom: true, criadoEm: true } },
      },
    }),
    prisma.comissao.groupBy({
      by: ["accountId"],
      where: { afiliadoId: afiliado.id, status: { not: "CANCELADA" } },
      _sum: { valorComissao: true },
    }),
  ]);
  const comissaoPorConta = new Map(comissoes.map((c) => [c.accountId, Number(c._sum.valorComissao ?? 0)]));

  const todos = contas.map((c) => {
    const situacao = situacaoIndicacao(c.status, c.trialExpiraEm, agora);
    const paga = c.subscriptions.find((x) => Number(x.plan.preco) > 0);
    const plano = situacao === "teste" || situacao === "vencido" ? (paga?.plan.nome ?? "Teste grátis") : (paga?.plan.nome ?? c.subscriptions[0]?.plan.nome ?? "—");
    const mensalidade = paga ? Number(paga.precoPagoNoMomento) > 0 ? Number(paga.precoPagoNoMomento) : Number(paga.plan.preco) : null;
    return {
      id: c.id,
      nome: primeiroNome(c.users[0]?.nome),
      cidade: c.unidades[0]?.cidade || c.cidade || null,
      nicho: NICHO_LABELS[c.nicho as NichoValue] ?? c.nicho,
      situacao,
      plano,
      mensalidade,
      comissao: comissaoPorConta.get(c.id) ?? 0,
      data: c.indicacaoAfiliado?.criadoEm ?? c.createdAt,
      sub: c.indicacaoAfiliado?.sub ?? c.indicacaoAfiliado?.utmCampaign ?? null,
      cupom: c.indicacaoAfiliado?.origem === "cupom" ? c.indicacaoAfiliado.cupom : null,
    };
  });
  const contagem = Object.fromEntries(SITUACOES.map((x) => [x.id, todos.filter((t) => t.situacao === x.id).length])) as Record<Situacao, number>;
  const lista = filtro ? todos.filter((t) => t.situacao === filtro) : todos;
  const recorrenteMes = todos.filter((t) => t.situacao === "pagante").reduce((soma, t) => soma + (t.mensalidade ?? 0), 0);

  return (
    <>
      <CabecaPagina
        secao="Afiliados"
        titulo="Indicados"
        subtitulo={todos.length ? `${todos.length} ${todos.length === 1 ? "cliente veio" : "clientes vieram"} pelos seus links. ${contagem.pagante} pagando ${formatarMoeda(recorrenteMes)} por mês.` : "Quem se cadastrar pelos seus links aparece aqui."}
      />

      <nav className="af-filtros entra" aria-label="Filtrar por situação">
        <Link href={BASE} className="af-filtro" aria-current={filtro === null ? "true" : undefined} scroll={false}>
          Todos <span>{todos.length}</span>
        </Link>
        {SITUACOES.map((x) => (
          <Link key={x.id} href={`${BASE}?s=${x.id}`} className="af-filtro" data-situacao={x.id} aria-current={filtro === x.id ? "true" : undefined} scroll={false}>
            {x.rotulo} <span>{contagem[x.id]}</span>
          </Link>
        ))}
      </nav>

      {lista.length === 0 ? (
        <div className="cx-card af-vazio entra">
          <span className="af-vazio-icone" aria-hidden="true">
            <Users size={24} />
          </span>
          <p className="cx-vazio">
            {todos.length === 0 ? (
              <>
                Ninguém ainda. Pegue um link em <Link href="/afiliados/painel/links">Links</Link> e comece a divulgar.
              </>
            ) : (
              "Ninguém nesta situação."
            )}
          </p>
        </div>
      ) : (
        <ul className="cx-card af-indicados entra" aria-label="Clientes indicados">
          {lista.map((t) => (
            <li key={t.id} className="af-indicado">
              <span className="af-indicado-avatar" aria-hidden="true">
                {t.nome.charAt(0)}
              </span>
              <div className="af-indicado-quem">
                <span className="af-indicado-nome">
                  {t.nome}
                  {t.cidade ? <span className="af-indicado-cidade"> · {t.cidade}</span> : null}
                </span>
                <span className="af-indicado-meta">
                  {t.nicho} · {formatarDia(t.data)}
                  {t.sub ? (
                    <>
                      {" · "}
                      <span className="af-tag">{t.sub}</span>
                    </>
                  ) : null}
                  {t.cupom ? (
                    <>
                      {" · cupom "}
                      <span className="af-tag">{t.cupom}</span>
                    </>
                  ) : null}
                </span>
              </div>
              <div className="af-indicado-plano">
                <span className="af-indicado-plano-nome">{t.plano}</span>
                <span className="af-indicado-plano-valor">{t.mensalidade ? `${formatarMoeda(t.mensalidade)}/mês` : "—"}</span>
              </div>
              <div className="af-indicado-comissao">
                <span className="cx-rotulo">Comissão</span>
                <span>{formatarMoeda(t.comissao)}</span>
              </div>
              <span className="af-situacao" data-situacao={t.situacao}>
                {ROTULO_SITUACAO[t.situacao]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
