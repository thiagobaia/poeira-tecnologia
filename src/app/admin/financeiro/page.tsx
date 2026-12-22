import { Avatar, Barras, Bloco, BotaoRedondo, Cartao, Dinheiro, IconeRedondo, Rosca, Segmentos, Selo } from "@/components/admin-novo/kit";
import { carregarDashboardFinanceiroAdmin } from "@/lib/admin-financeiro";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { ArrowDownLeft, ArrowUpRight, CalendarClock, Gift, Package, Repeat, TriangleAlert, Wrench } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const DATA = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export default async function AdminFinanceiroPage() {
  await requireSuperAdmin();
  const agora = new Date();
  const em14 = new Date(agora.getTime() + 14 * 86400000);
  const ha30 = new Date(agora.getTime() - 30 * 86400000);

  const [d, porMetodo, porPlano, historico, renovacoes, falhas] = await Promise.all([
    carregarDashboardFinanceiroAdmin(),
    prisma.subscription.groupBy({ by: ["metodoPagamento"], where: { status: "ATIVA" }, _count: true }),
    prisma.subscription.groupBy({ by: ["planId"], where: { status: "ATIVA" }, _count: true, _sum: { precoPagoNoMomento: true } }),
    prisma.paymentAttempt.findMany({
      orderBy: { criadaEm: "desc" },
      take: 8,
      select: { id: true, valor: true, status: true, metodoPagamento: true, criadaEm: true, subscription: { select: { account: { select: { nome: true } }, plan: { select: { nome: true } } } } },
    }),
    prisma.subscription.findMany({
      where: { status: "ATIVA", proximaCobranca: { gte: agora, lte: em14 } },
      orderBy: { proximaCobranca: "asc" },
      take: 5,
      select: { id: true, precoPagoNoMomento: true, proximaCobranca: true, metodoPagamento: true, account: { select: { nome: true } } },
    }),
    prisma.paymentAttempt.count({ where: { status: "RECUSADO", criadaEm: { gte: ha30 } } }),
  ]);
  const planos = await prisma.plan.findMany({ where: { id: { in: porPlano.map((p) => p.planId) } }, select: { id: true, nome: true } });
  const nomePlano = Object.fromEntries(planos.map((p) => [p.id, p.nome]));
  const receitaPlanos = porPlano
    .map((p) => ({ nome: nomePlano[p.planId] ?? "Plano", qtd: p._count, valor: Number(p._sum.precoPagoNoMomento ?? 0) }))
    .sort((a, b) => b.valor - a.valor);
  const maxPlano = Math.max(1, ...receitaPlanos.map((p) => p.valor));
  const metodo = Object.fromEntries(porMetodo.map((m) => [m.metodoPagamento ?? "OUTRO", m._count])) as Record<string, number>;

  const fontes = [
    { rotulo: "Assinaturas", valor: d.receitaNicho, Icone: Repeat, href: "/admin/financeiro/transacoes?tipo=NICHO&status=pago" },
    { rotulo: "Ferramentas", valor: d.receitaFerramentas, Icone: Package, href: "/admin/financeiro/transacoes?tipo=FERRAMENTA&status=pago" },
    { rotulo: "Serviços", valor: d.receitaServicos, Icone: Wrench, href: "/admin/financeiro/transacoes?tipo=SERVICO&status=pago" },
  ];
  const maior = fontes.reduce((a, f) => (f.valor > a.valor ? f : a), fontes[0]);

  return (
    <div className="admin-novo space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.035em] text-foreground">Financeiro</h1>
          <p className="mt-2 text-[15px] text-muted">O que entrou, de onde veio e o que vem por aí.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/financeiro/cortesias" className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm hover:opacity-90"><Gift className="size-4" aria-hidden /> Dar cortesia</Link>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-12">
        <Bloco titulo="Resumo" sub="Os últimos 12 meses" className="xl:col-span-6">
          <Cartao>
            <div className="flex flex-wrap items-stretch gap-x-6 gap-y-3">
              <div className="flex items-center gap-3">
                <IconeRedondo><ArrowDownLeft className="size-4" /></IconeRedondo>
                <div>
                  <p className="text-xs text-muted">Entrou em {d.mesLabel}</p>
                  <p className="font-display text-2xl font-bold text-foreground"><Dinheiro valor={d.receitaMes} /></p>
                </div>
              </div>
              <span className="hidden w-px bg-[var(--color-border-subtle,var(--border))] sm:block" />
              <div className="flex items-center gap-3">
                <IconeRedondo><Repeat className="size-4" /></IconeRedondo>
                <div>
                  <p className="text-xs text-muted">Recorrente por mês</p>
                  <p className="font-display text-2xl font-bold text-foreground"><Dinheiro valor={d.mrr} /></p>
                </div>
              </div>
            </div>
            <div className="mt-6">
              <Barras pontos={d.grafico.map((g) => ({ rotulo: g.mes.split("/")[0], valor: g.receita, detalhe: g.mes }))} altura={210} />
            </div>
          </Cartao>
        </Bloco>

        <Bloco titulo="De onde vem" sub={`Receita de ${d.mesLabel} por tipo`} className="xl:col-span-6"
          acoes={<BotaoRedondo href="/admin/financeiro/transacoes" rotulo="Ver transações"><ArrowUpRight className="size-4" /></BotaoRedondo>}>
          <div className="grid gap-3 sm:grid-cols-3">
            {fontes.map((f) => {
              const escuro = f === maior && f.valor > 0;
              const parte = d.receitaMes > 0 ? (f.valor / d.receitaMes) * 100 : 0;
              return (
                <Cartao key={f.rotulo} escuro={escuro} href={f.href} className="flex min-h-[200px] flex-col">
                  <div className="flex items-center gap-2.5"><IconeRedondo escuro={escuro}><f.Icone className="size-4" /></IconeRedondo><span className="text-sm font-medium">{f.rotulo}</span></div>
                  <p className="mt-auto font-display text-[26px] font-bold leading-none"><Dinheiro valor={f.valor} /></p>
                  <p className={escuro ? "mt-2 text-xs text-white/60" : "mt-2 text-xs text-muted"}>{pct(parte)} do mês</p>
                  <div className={escuro ? "mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" : "mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]"}>
                    <div className="admin-barra-ativa h-full rounded-full" style={{ width: `${parte}%` }} />
                  </div>
                </Cartao>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Cartao>
              <p className="text-sm font-medium text-foreground">Ticket médio</p>
              <p className="mt-3 font-display text-2xl font-bold text-foreground"><Dinheiro valor={d.ticketMedio} /></p>
              <p className="mt-1 text-xs text-muted">{d.pagantesAtivos} pagando</p>
            </Cartao>
            <Cartao>
              <p className="text-sm font-medium text-foreground">Cancelaram no mês</p>
              <p className="mt-3 font-display text-2xl font-bold text-foreground">{d.churnMes}</p>
              <p className={falhas ? "mt-1 text-xs font-medium text-red-600" : "mt-1 text-xs text-muted"}>
                {falhas ? `${falhas} cobrança${falhas === 1 ? "" : "s"} recusada${falhas === 1 ? "" : "s"} em 30 dias` : "Nenhuma cobrança recusada em 30 dias"}
              </p>
            </Cartao>
          </div>
        </Bloco>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        <Bloco titulo="Quem paga o quê" sub="Assinaturas ativas" className="xl:col-span-5">
          <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
            <Cartao className="flex flex-col items-center justify-center gap-2">
              <Rosca
                fatias={[{ valor: d.pagantesAtivos, cor: "var(--accent)" }, { valor: d.trialsAtivos, cor: "#f59e0b" }]}
                centro={pct(d.taxaConversao)}
                sub="viraram pagantes"
              />
              <p className="text-center text-xs text-muted">{d.pagantesAtivos} pagantes · {d.trialsAtivos} em teste</p>
            </Cartao>
            <Cartao>
              <p className="mb-3 text-sm font-medium text-foreground">Forma de pagamento</p>
              <Segmentos partes={[
                { rotulo: "Cartão", valor: metodo.CARTAO ?? 0, cor: "var(--foreground)" },
                { rotulo: "Pix", valor: metodo.PIX ?? 0, cor: "var(--accent)" },
                { rotulo: "Boleto", valor: metodo.BOLETO ?? 0, cor: "#94a3b8" },
              ]} />
              <p className="mb-3 mt-6 text-sm font-medium text-foreground">Por plano</p>
              <ul className="space-y-3">
                {receitaPlanos.length === 0 ? <li className="text-sm text-muted">Nenhuma assinatura ativa ainda.</li> : null}
                {receitaPlanos.map((p) => (
                  <li key={p.nome}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium text-foreground">{p.nome} <span className="text-xs font-normal text-muted">· {p.qtd}</span></span>
                      <span className="font-semibold text-foreground"><Dinheiro valor={p.valor} /></span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-foreground/[0.07]">
                      <div className="h-full rounded-full bg-foreground" style={{ width: `${(p.valor / maxPlano) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Cartao>
          </div>
        </Bloco>

        <Bloco titulo="Próximas renovações" sub="Cobranças dos próximos 14 dias" className="xl:col-span-7"
          acoes={<Link href="/admin/financeiro/renovacoes" className="admin-pilula inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-foreground">Ver todas</Link>}>
          {renovacoes.length === 0 ? (
            <Cartao className="flex min-h-[200px] flex-col items-center justify-center text-center">
              <CalendarClock className="size-6 text-muted" aria-hidden />
              <p className="mt-2 text-sm font-medium text-foreground">Nada para cobrar nos próximos 14 dias</p>
              <p className="mt-1 text-xs text-muted">As renovações aparecem aqui com o dia e o valor.</p>
            </Cartao>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {renovacoes.map((r) => (
                <Cartao key={r.id} className="flex items-center gap-3 p-4">
                  <span className="admin-dia grid w-12 shrink-0 place-items-center rounded-2xl py-2 text-center leading-tight">
                    <span className="text-[10px] uppercase text-muted">{r.proximaCobranca!.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                    <span className="text-lg font-bold text-foreground">{r.proximaCobranca!.getDate()}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{r.account.nome}</span>
                    <span className="block text-xs text-muted">{r.metodoPagamento === "PIX" ? "Pix" : r.metodoPagamento === "BOLETO" ? "Boleto" : "Cartão"} · <Dinheiro valor={Number(r.precoPagoNoMomento)} /></span>
                  </span>
                </Cartao>
              ))}
            </div>
          )}
          {falhas ? (
            <Cartao escuro className="mt-3 flex items-center gap-3 p-4">
              <IconeRedondo escuro><TriangleAlert className="size-4" /></IconeRedondo>
              <p className="flex-1 text-sm">{falhas} cobrança{falhas === 1 ? "" : "s"} recusada{falhas === 1 ? "" : "s"} nos últimos 30 dias.</p>
              <Link href="/admin/financeiro/transacoes?status=recusado" className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0d1424]">Ver quem</Link>
            </Cartao>
          ) : null}
        </Bloco>
      </div>

      <Bloco titulo="Histórico de transações" sub="As últimas cobranças das assinaturas"
        acoes={<Link href="/admin/financeiro/transacoes" className="admin-pilula inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-foreground">Ver todas</Link>}>
        <Cartao className="overflow-x-auto p-2 sm:p-3">
          {historico.length === 0 ? <p className="p-6 text-center text-sm text-muted">Nenhuma cobrança ainda. Quando um cliente assinar, aparece aqui.</p> : (
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th className="px-3 py-2.5 font-medium">Cliente</th>
                  <th className="px-3 py-2.5 font-medium">Código</th>
                  <th className="px-3 py-2.5 font-medium">Situação</th>
                  <th className="px-3 py-2.5 font-medium">Data</th>
                  <th className="px-3 py-2.5 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody>
                {historico.map((p) => (
                  <tr key={p.id} className="border-t border-[var(--color-border-subtle,var(--border))]">
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-3">
                        <Avatar nome={p.subscription.account.nome} tamanho={32} />
                        <span>
                          <span className="block font-medium text-foreground">{p.subscription.account.nome}</span>
                          <span className="block text-xs text-muted">{p.subscription.plan.nome} · {p.metodoPagamento === "PIX" ? "Pix" : p.metodoPagamento === "BOLETO" ? "Boleto" : "Cartão"}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-muted">#{p.id.slice(-6).toUpperCase()}</td>
                    <td className="px-3 py-3">
                      {p.status === "ACREDITADO" ? <Selo tom="verde">Pago</Selo> : p.status === "PENDENTE" ? <Selo tom="ambar">Aguardando</Selo> : p.status === "RECUSADO" ? <Selo tom="vermelho">Recusado</Selo> : <Selo tom="cinza">{p.status === "EXPIRADO" ? "Expirou" : "Cancelado"}</Selo>}
                    </td>
                    <td className="px-3 py-3 text-muted">{DATA(p.criadaEm)}</td>
                    <td className={p.status === "ACREDITADO" ? "px-3 py-3 text-right font-semibold text-emerald-600" : "px-3 py-3 text-right font-semibold text-muted"}>
                      {p.status === "ACREDITADO" ? "+" : ""}<Dinheiro valor={Number(p.valor)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Cartao>
      </Bloco>
    </div>
  );
}
