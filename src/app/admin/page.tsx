import {
  Avatar, Barras, Bloco, BotaoRedondo, Cartao, Dinheiro, IconeRedondo, PilhaAvatares, Rosca, Segmentos, Selo, Variacao,
} from "@/components/admin-novo/kit";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { ligadas } from "@/lib/conexoes";
import { prisma } from "@/lib/prisma";
import { tempoRelativo } from "@/lib/tempo-relativo";
import { MARCA } from "@/marca";
import {
  ArrowUpRight, CalendarClock, CreditCard, Hourglass, LifeBuoy, MessageCircle, Receipt, Users, UserPlus, Wallet,
} from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

const MES = (d: Date) => d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
const MES_LONGO = (d: Date) => d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
const DATA = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
const NICHO: Record<string, { rotulo: string; cor: string }> = {
  BARBEARIA: { rotulo: "Barbearia", cor: "var(--foreground)" },
  PETSHOP: { rotulo: "Pet shop", cor: "var(--accent)" },
  ESTETICA: { rotulo: "Estética", cor: "#f59e0b" },
  ACADEMIA: { rotulo: "Academia", cor: "#94a3b8" },
};

function saudacao(d: Date) {
  const h = Number(d.toLocaleString("pt-BR", { hour: "2-digit", hour12: false, timeZone: "America/Sao_Paulo" }));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function AdminPage() {
  const session = await requireSuperAdmin();
  const agora = new Date();
  const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);
  const inicioMesPassado = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
  const inicio12 = new Date(agora.getFullYear(), agora.getMonth() - 11, 1);
  const em7dias = new Date(agora.getTime() + 7 * 86400000);

  const [pagos, mrrAgg, assinaturasAtivas, porStatus, ativosPorNicho, novasMes, novasMesPassado, ultimosPagos, trials, cobrancas,
    whatsEsperando, whatsAbertas, chamadosAbertos, semAtendente, novos] = await Promise.all([
    prisma.paymentAttempt.findMany({ where: { status: "ACREDITADO", criadaEm: { gte: inicio12 } }, select: { valor: true, criadaEm: true } }),
    prisma.subscription.aggregate({ where: { status: "ATIVA", OR: [{ cortesiaAte: null }, { cortesiaAte: { lte: agora } }] }, _sum: { precoPagoNoMomento: true } }),
    prisma.subscription.count({ where: { status: "ATIVA" } }),
    prisma.account.groupBy({ by: ["status"], where: { accountType: "NICHO" }, _count: true }),
    prisma.account.groupBy({ by: ["nicho"], where: { accountType: "NICHO", status: "ATIVO" }, _count: true }),
    prisma.account.count({ where: { accountType: "NICHO", createdAt: { gte: inicioMes } } }),
    prisma.account.count({ where: { accountType: "NICHO", createdAt: { gte: inicioMesPassado, lt: inicioMes } } }),
    prisma.paymentAttempt.findMany({
      where: { status: { in: ["ACREDITADO", "RECUSADO", "PENDENTE"] } },
      orderBy: { criadaEm: "desc" },
      take: 6,
      select: { id: true, valor: true, status: true, metodoPagamento: true, criadaEm: true, subscription: { select: { account: { select: { id: true, nome: true } }, plan: { select: { nome: true } } } } },
    }),
    prisma.account.findMany({ where: { status: "TRIAL", accountType: "NICHO" }, orderBy: { trialExpiraEm: "asc" }, take: 4, select: { id: true, nome: true, trialExpiraEm: true, nicho: true } }),
    prisma.subscription.findMany({
      where: { status: "ATIVA", proximaCobranca: { gte: agora, lte: em7dias } },
      orderBy: { proximaCobranca: "asc" },
      take: 4,
      select: { id: true, precoPagoNoMomento: true, proximaCobranca: true, account: { select: { id: true, nome: true } } },
    }),
    prisma.conversaPlataforma.count({ where: { status: "ABERTA", naoLidas: { gt: 0 } } }),
    prisma.conversaPlataforma.count({ where: { status: "ABERTA" } }),
    prisma.chamado.count({ where: { status: { in: ["ABERTO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE"] } } }),
    prisma.chamado.count({ where: { status: { in: ["ABERTO", "EM_ATENDIMENTO"] }, atendenteId: null } }),
    prisma.account.findMany({ where: { accountType: "NICHO" }, orderBy: { createdAt: "desc" }, take: 5, select: { nome: true } }),
  ]);

  // Receita por mês (12 meses).
  const meses = Array.from({ length: 12 }, (_, i) => new Date(agora.getFullYear(), agora.getMonth() - 11 + i, 1));
  const porMes = meses.map(() => 0);
  for (const p of pagos) {
    const i = (p.criadaEm.getFullYear() - inicio12.getFullYear()) * 12 + p.criadaEm.getMonth() - inicio12.getMonth();
    if (i >= 0 && i < 12) porMes[i] += Number(p.valor);
  }
  const receitaMes = porMes[11];
  const receitaAnterior = porMes[10];
  const variacaoReceita = receitaAnterior > 0 ? ((receitaMes - receitaAnterior) / receitaAnterior) * 100 : null;
  const receitaAno = porMes.reduce((a, v) => a + v, 0);
  const mrr = Number(mrrAgg._sum.precoPagoNoMomento ?? 0);
  const ticket = assinaturasAtivas ? mrr / assinaturasAtivas : 0;

  const st = Object.fromEntries(porStatus.map((s) => [s.status, s._count])) as Record<string, number>;
  const ativos = st.ATIVO ?? 0;
  const emTeste = st.TRIAL ?? 0;
  const totalContas = Object.values(st).reduce((a, v) => a + v, 0);
  const pagaram = ativos + (st.VENCIDO ?? 0) + (st.CANCELADO ?? 0);
  const conversao = totalContas ? (pagaram / totalContas) * 100 : 0;
  const variacaoNovas = novasMesPassado > 0 ? ((novasMes - novasMesPassado) / novasMesPassado) * 100 : null;
  const nome = (session.user.name ?? "").split(" ")[0];
  const conexoes = ligadas();
  const falta = [!conexoes.pagamento && "o pagamento", !conexoes.email && "o e-mail"].filter(Boolean).join(" e ");

  return (
    <div className="admin-novo space-y-5">
      {falta ? (
        <Link href="/admin/conexoes" className="admin-cartao flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-[22px] px-6 py-4 text-[15px] text-foreground">
          <span><b className="font-semibold">Falta ligar {falta}.</b> <span className="text-muted">É colar a chave e testar, aqui mesmo.</span></span>
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">Ligar agora <ArrowUpRight className="size-4" aria-hidden /></span>
        </Link>
      ) : null}
      {/* Topo com a cor da marca */}
      <section className="admin-heroi relative overflow-hidden rounded-[32px] px-6 pb-28 pt-8 text-white sm:px-9 sm:pt-10">
        <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-sm text-white/75">Receita, clientes e atendimento de {MES_LONGO(agora)}</p>
            <h1 className="mt-2 font-display text-[40px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[52px]">
              {saudacao(agora)}{nome ? `, ${nome}` : ""}!
            </h1>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/admin/contas" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0d1424] shadow-sm hover:bg-white/90">
                <Users className="size-4" aria-hidden /> Ver clientes
              </Link>
              <Link href="/admin/atendimento" className="inline-flex h-11 items-center gap-2 rounded-full bg-white/15 px-5 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/25">
                <MessageCircle className="size-4" aria-hidden /> Abrir WhatsApp
                {whatsEsperando ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[#0d1424]">{whatsEsperando}</span> : null}
              </Link>
            </div>
          </div>
          {/* Cartão de vidro: o que entra todo mês */}
          <div className="relative w-full max-w-[360px] lg:mt-1">
            <div className="absolute inset-x-5 -top-3 h-full rounded-[26px] bg-white/10 ring-1 ring-white/15" aria-hidden />
            <div className="relative rounded-[26px] bg-white/15 p-6 ring-1 ring-white/25 backdrop-blur-md">
              <div className="flex items-center justify-between text-sm text-white/80">
                <span className="inline-flex items-center gap-2"><Wallet className="size-4" aria-hidden /> Receita recorrente</span>
                <span className="font-semibold tracking-wide text-white/90">{MARCA.empresa.split(" ")[0]}</span>
              </div>
              <p className="mt-4 font-display text-[40px] font-bold leading-none"><Dinheiro valor={mrr} /></p>
              <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs">
                {assinaturasAtivas} assinaturas · ticket <Dinheiro valor={ticket} />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Grade principal, subindo sobre o topo */}
      <div className="relative z-10 -mt-24 grid gap-5 px-2 sm:px-4 xl:grid-cols-12">
        <Cartao className="xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted">Receita · últimos 12 meses</p>
              <p className="mt-1 font-display text-[34px] font-bold leading-tight text-foreground"><Dinheiro valor={receitaAno} /></p>
            </div>
            <div className="flex items-center gap-2">
              <span className="admin-pilula inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-foreground">12 meses</span>
              <BotaoRedondo href="/admin/financeiro" rotulo="Abrir financeiro"><ArrowUpRight className="size-4" /></BotaoRedondo>
            </div>
          </div>
          <div className="mt-5">
            <Barras pontos={meses.map((m, i) => ({ rotulo: MES(m), valor: porMes[i], detalhe: MES_LONGO(m) }))} altura={220} />
          </div>
        </Cartao>

        <div className="grid grid-cols-2 gap-5 xl:col-span-5">
          <Cartao href="/admin/financeiro">
            <div className="flex items-start justify-between"><p className="text-sm font-medium text-foreground">Receita do mês</p><Receipt className="size-4 text-muted" aria-hidden /></div>
            <p className="mt-6 font-display text-[28px] font-bold leading-none text-foreground"><Dinheiro valor={receitaMes} /></p>
            <p className="mt-2"><Variacao pct={variacaoReceita} sufixo="vs. mês passado" /></p>
          </Cartao>
          <Cartao href="/admin/contas">
            <div className="flex items-start justify-between"><p className="text-sm font-medium text-foreground">Clientes ativos</p><Users className="size-4 text-muted" aria-hidden /></div>
            <p className="mt-6 font-display text-[28px] font-bold leading-none text-foreground">{ativos}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <PilhaAvatares nomes={novos.slice(0, 3).map((n) => n.nome)} extra={Math.max(0, totalContas - 3)} />
            </div>
          </Cartao>
          <Cartao href="/admin/contas?status=TRIAL">
            <div className="flex items-start justify-between"><p className="text-sm font-medium text-foreground">Contas novas</p><UserPlus className="size-4 text-muted" aria-hidden /></div>
            <p className="mt-6 font-display text-[28px] font-bold leading-none text-foreground">{novasMes}</p>
            <p className="mt-2"><Variacao pct={variacaoNovas} sufixo="vs. mês passado" /></p>
          </Cartao>
          <Cartao escuro href="/admin/contas">
            <div className="flex items-start justify-between"><p className="text-sm font-medium">Viraram pagantes</p><CreditCard className="size-4 opacity-60" aria-hidden /></div>
            <p className="mt-6 font-display text-[28px] font-bold leading-none">{conversao.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="admin-barra-ativa h-full rounded-full" style={{ width: `${Math.min(100, conversao)}%` }} /></div>
          </Cartao>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Atendimento */}
        <Bloco titulo="Atendimento agora" sub="WhatsApp da empresa e chamados dos clientes" className="xl:col-span-8"
          acoes={<BotaoRedondo href="/admin/atendimento" rotulo="Abrir atendimento"><ArrowUpRight className="size-4" /></BotaoRedondo>}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Cartao escuro href="/admin/atendimento" className="flex min-h-[170px] flex-col">
              <div className="flex items-center gap-2.5"><IconeRedondo escuro><MessageCircle className="size-4" /></IconeRedondo><span className="text-sm font-medium">Esperando resposta</span></div>
              <p className="mt-auto font-display text-[44px] font-bold leading-none">{whatsEsperando}</p>
              <p className="mt-1.5 text-xs text-white/60">{whatsEsperando ? "Tem gente no WhatsApp esperando" : "Ninguém esperando agora"}</p>
            </Cartao>
            <Cartao href="/admin/atendimento" className="flex min-h-[170px] flex-col">
              <div className="flex items-center gap-2.5"><IconeRedondo><MessageCircle className="size-4" /></IconeRedondo><span className="text-sm font-medium text-foreground">Conversas abertas</span></div>
              <p className="mt-auto font-display text-[44px] font-bold leading-none text-foreground">{whatsAbertas}</p>
              <p className="mt-1.5 text-xs text-muted">Por setor: Suporte, Financeiro, Comercial</p>
            </Cartao>
            <Cartao href="/admin/chamados" className="flex min-h-[170px] flex-col">
              <div className="flex items-center gap-2.5"><IconeRedondo><LifeBuoy className="size-4" /></IconeRedondo><span className="text-sm font-medium text-foreground">Chamados abertos</span></div>
              <p className="mt-auto font-display text-[44px] font-bold leading-none text-foreground">{chamadosAbertos}</p>
              <p className={semAtendente ? "mt-1.5 text-xs font-medium text-amber-700" : "mt-1.5 text-xs text-muted"}>
                {semAtendente ? `${semAtendente} sem ninguém atendendo` : "Todos com alguém atendendo"}
              </p>
            </Cartao>
          </div>
        </Bloco>

        {/* Agenda: o que vem nos próximos dias */}
        <Bloco titulo="Próximos dias" sub="Cobranças e testes acabando" className="xl:col-span-4 xl:row-span-2">
          <Cartao className="p-4">
            <p className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold text-foreground"><CalendarClock className="size-4 text-muted" aria-hidden /> Cobranças em 7 dias</p>
            {cobrancas.length === 0 ? <p className="px-1 py-3 text-sm text-muted">Nenhuma cobrança nesta semana.</p> : (
              <ul className="divide-y divide-[var(--color-border-subtle,var(--border))]">
                {cobrancas.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-1 py-2.5">
                    <span className="admin-dia grid w-11 shrink-0 place-items-center rounded-2xl py-1.5 text-center leading-tight">
                      <span className="text-[10px] uppercase text-muted">{c.proximaCobranca!.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span>
                      <span className="text-[15px] font-bold text-foreground">{c.proximaCobranca!.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{c.account.nome}</span>
                    <span className="text-sm font-semibold text-foreground"><Dinheiro valor={Number(c.precoPagoNoMomento)} /></span>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
          <Cartao className="mt-3 p-4">
            <p className="mb-2 flex items-center gap-2 px-1 text-[13px] font-semibold text-foreground"><Hourglass className="size-4 text-muted" aria-hidden /> Testes acabando</p>
            {trials.length === 0 ? <p className="px-1 py-3 text-sm text-muted">Ninguém em teste agora.</p> : (
              <ul className="divide-y divide-[var(--color-border-subtle,var(--border))]">
                {trials.map((t) => {
                  const dias = t.trialExpiraEm ? Math.ceil((t.trialExpiraEm.getTime() - agora.getTime()) / 86400000) : null;
                  return (
                    <li key={t.id}>
                      <Link href={`/admin/contas?busca=${encodeURIComponent(t.nome)}`} className="flex items-center gap-3 px-1 py-2.5 hover:opacity-80">
                        <Avatar nome={t.nome} tamanho={34} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{t.nome}</span>
                          <span className="block text-xs text-muted">{NICHO[t.nicho]?.rotulo}</span>
                        </span>
                        {dias !== null ? <Selo tom={dias <= 2 ? "vermelho" : "ambar"}>{dias <= 0 ? "acaba hoje" : `${dias} dia${dias === 1 ? "" : "s"}`}</Selo> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Cartao>
          <Cartao className="mt-3 p-4">
            <p className="mb-3 px-1 text-[13px] font-semibold text-foreground">Clientes por sistema</p>
            <div className="px-1">
              <Segmentos partes={ativosPorNicho.map((n) => ({ rotulo: NICHO[n.nicho]?.rotulo ?? n.nicho, valor: n._count, cor: NICHO[n.nicho]?.cor ?? "#94a3b8" }))} />
            </div>
          </Cartao>
        </Bloco>

        {/* Pagamentos */}
        <Bloco titulo="Últimos pagamentos" sub="O que entrou (e o que falhou) nas assinaturas" className="xl:col-span-8"
          acoes={<Link href="/admin/financeiro/transacoes" className="admin-pilula inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-foreground">Ver todos</Link>}>
          <Cartao className="overflow-x-auto p-2 sm:p-3">
            {ultimosPagos.length === 0 ? <p className="p-6 text-center text-sm text-muted">Nenhum pagamento ainda. Quando um cliente assinar, aparece aqui.</p> : (
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="text-xs text-muted">
                    <th className="px-3 py-2.5 font-medium">Cliente</th>
                    <th className="px-3 py-2.5 font-medium">Plano</th>
                    <th className="px-3 py-2.5 font-medium">Situação</th>
                    <th className="px-3 py-2.5 font-medium">Quando</th>
                    <th className="px-3 py-2.5 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {ultimosPagos.map((p) => (
                    <tr key={p.id} className="border-t border-[var(--color-border-subtle,var(--border))]">
                      <td className="px-3 py-3">
                        <span className="flex items-center gap-3">
                          <Avatar nome={p.subscription.account.nome} tamanho={32} />
                          <span className="font-medium text-foreground">{p.subscription.account.nome}</span>
                        </span>
                      </td>
                      <td className="px-3 py-3 text-muted">{p.subscription.plan.nome} · {p.metodoPagamento === "PIX" ? "Pix" : p.metodoPagamento === "BOLETO" ? "Boleto" : "Cartão"}</td>
                      <td className="px-3 py-3">
                        {p.status === "ACREDITADO" ? <Selo tom="verde">Pago</Selo> : p.status === "PENDENTE" ? <Selo tom="ambar">Aguardando</Selo> : <Selo tom="vermelho">Recusado</Selo>}
                      </td>
                      <td className="px-3 py-3 text-muted" title={p.criadaEm.toLocaleString("pt-BR")}>{DATA(p.criadaEm)} · {tempoRelativo(p.criadaEm)}</td>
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

      <Bloco titulo="Situação das contas" sub={`${totalContas} contas no total`}>
        <div className="grid gap-3 md:grid-cols-[auto_1fr]">
          <Cartao className="flex items-center justify-center">
            <Rosca
              fatias={[
                { valor: ativos, cor: "var(--accent)" },
                { valor: emTeste, cor: "#f59e0b" },
                { valor: st.VENCIDO ?? 0, cor: "#ef4444" },
                { valor: st.CANCELADO ?? 0, cor: "#94a3b8" },
              ]}
              centro={`${totalContas ? Math.round((ativos / totalContas) * 100) : 0}%`}
              sub="ativas"
            />
          </Cartao>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { rotulo: "Ativas", valor: ativos, cor: "var(--accent)", href: "/admin/contas?status=ATIVO" },
              { rotulo: "Em teste", valor: emTeste, cor: "#f59e0b", href: "/admin/contas?status=TRIAL" },
              { rotulo: "Vencidas", valor: st.VENCIDO ?? 0, cor: "#ef4444", href: "/admin/contas?status=VENCIDO" },
              { rotulo: "Canceladas", valor: st.CANCELADO ?? 0, cor: "#94a3b8", href: "/admin/contas?status=CANCELADO" },
            ].map((s) => (
              <Cartao key={s.rotulo} href={s.href} className="flex flex-col justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground"><span className="size-2.5 rounded-full" style={{ background: s.cor }} />{s.rotulo}</span>
                <span className="mt-6 flex items-end justify-between">
                  <span className="font-display text-[34px] font-bold leading-none text-foreground">{s.valor}</span>
                  <ArrowUpRight className="size-4 text-muted" aria-hidden />
                </span>
              </Cartao>
            ))}
          </div>
        </div>
      </Bloco>
    </div>
  );
}
