import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao, formatarDia, FUSO, ganhosPorOrigem } from "@/lib/afiliados/painel";
import { formatarMoeda } from "@/lib/format";
import { prisma } from "@/lib/prisma";

const BASE = "/afiliados/painel/comissoes";
const ORIGENS = [
  { id: "NICHO", rotulo: "Plano", detalhe: "recorrente" },
  { id: "FERRAMENTA", rotulo: "Ferramenta", detalhe: "por venda" },
  { id: "SERVICO", rotulo: "Serviço", detalhe: "por contrato" },
] as const;
const STATUS: Record<string, { rotulo: string; tom: string }> = {
  DISPONIVEL: { rotulo: "Liberada", tom: "pagante" },
  PAGA: { rotulo: "Sacada", tom: "teste" },
  PENDENTE: { rotulo: "Pendente", tom: "vencido" },
  CANCELADA: { rotulo: "Cancelada", tom: "cancelado" },
};

function mesAno(d: Date) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, month: "long", year: "numeric" }).format(d);
}

export default async function ComissoesAfiliado({ searchParams }: { searchParams: Promise<{ o?: string }> }) {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const { o } = await searchParams;
  const origem = ORIGENS.find((x) => x.id === o)?.id ?? null;

  const [porOrigem, itens] = await Promise.all([
    ganhosPorOrigem(afiliado.id),
    prisma.comissao.findMany({
      where: { afiliadoId: afiliado.id, ...(origem ? { tipoOrigem: origem } : {}) },
      orderBy: { createdAt: "desc" },
      take: 400,
      select: {
        id: true,
        tipoOrigem: true,
        valorPago: true,
        percentualComissao: true,
        valorComissao: true,
        status: true,
        createdAt: true,
        account: { select: { users: { where: { role: "CLIENT_ADMIN" }, take: 1, orderBy: { createdAt: "asc" }, select: { nome: true } } } },
      },
    }),
  ]);
  const total = porOrigem.NICHO + porOrigem.FERRAMENTA + porOrigem.SERVICO;

  const meses = new Map<string, { rotulo: string; total: number; itens: typeof itens }>();
  for (const c of itens) {
    const k = mesAno(c.createdAt);
    const m = meses.get(k) ?? { rotulo: k, total: 0, itens: [] };
    m.itens.push(c);
    if (c.status !== "CANCELADA") m.total += Number(c.valorComissao);
    meses.set(k, m);
  }

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Comissões" subtitulo={`${formatarMoeda(total)} gerados até hoje, item por item.`} />

      <section className="cx-card af-faixa-card entra" aria-label="Comissões por origem">
        <dl className="cx-faixa af-faixa af-faixa--3">
          {ORIGENS.map((x) => (
            <div key={x.id}>
              <dt className="cx-rotulo">
                {x.rotulo} · {x.detalhe}
              </dt>
              <dd className="cx-faixa-valor">{formatarMoeda(porOrigem[x.id])}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav className="af-filtros entra" aria-label="Filtrar por origem">
        <Link href={BASE} className="af-filtro" aria-current={origem === null ? "true" : undefined} scroll={false}>
          Todas
        </Link>
        {ORIGENS.map((x) => (
          <Link key={x.id} href={`${BASE}?o=${x.id}`} className="af-filtro" aria-current={origem === x.id ? "true" : undefined} scroll={false}>
            {x.rotulo}
          </Link>
        ))}
      </nav>

      {itens.length === 0 ? (
        <div className="cx-card af-vazio entra">
          <span className="af-vazio-icone" aria-hidden="true">
            <ReceiptText size={24} />
          </span>
          <p className="cx-vazio">Nenhuma comissão ainda. Ela nasce quando um cliente indicado paga.</p>
        </div>
      ) : (
        <div className="af-extrato entra">
          {[...meses.values()].map((m) => (
            <section key={m.rotulo} className="cx-card af-mes" aria-label={m.rotulo}>
              <header className="af-mes-topo">
                <h2 className="af-mes-nome">{m.rotulo}</h2>
                <span className="af-mes-total">{formatarMoeda(m.total)}</span>
              </header>
              <ul>
                {m.itens.map((c) => {
                  const og = ORIGENS.find((x) => x.id === c.tipoOrigem) ?? ORIGENS[0];
                  const st = STATUS[c.status] ?? STATUS.PENDENTE;
                  const nome = c.account.users[0]?.nome?.trim().split(/\s+/)[0] ?? "Cliente";
                  return (
                    <li key={c.id} className="af-mov">
                      <span className="af-mov-data">{formatarDia(c.createdAt)}</span>
                      <span className="af-mov-texto">
                        <span className="af-mov-titulo">
                          {og.rotulo} <span className="af-mov-detalhe">· {og.detalhe}</span>
                        </span>
                        <span className="af-mov-meta">
                          {nome} · {Number(c.percentualComissao).toLocaleString("pt-BR")}% sobre {formatarMoeda(Number(c.valorPago))}
                        </span>
                      </span>
                      <span className="af-situacao" data-situacao={st.tom}>
                        {st.rotulo}
                      </span>
                      <span className="af-mov-valor">{formatarMoeda(Number(c.valorComissao))}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
