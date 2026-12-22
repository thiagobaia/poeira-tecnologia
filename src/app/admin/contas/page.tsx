import { AdminClientesShell } from "@/components/admin/admin-clientes-shell";
import { Bloco, Cartao, Dinheiro } from "@/components/admin-novo/kit";
import {
  AccountStatus,
  SubscriptionStatus,
  type Prisma,
} from "@/generated/prisma/client";
import {
  ETAPAS_ATIVACAO,
  ETAPA_ATIVACAO_LABEL,
  obterAtivacaoEmLote,
} from "@/lib/admin/ativacao-conta";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { valorMensalConta } from "@/lib/conta-valor";
import { prisma } from "@/lib/prisma";

function diasAtras(dias: number) {
  return new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
}

type Props = { searchParams: Promise<{ status?: string; busca?: string }> };

export default async function AdminContasPage({ searchParams }: Props) {
  await requireSuperAdmin();
  const { status, busca } = await searchParams;

  // Demo do contato frio mora em /admin/prospeccao/contato-frio, não na lista de contas.
  const where: Prisma.AccountWhereInput = { isDemo: false };
  if (status && status !== "todos") {
    where.status = status as AccountStatus;
  }
  if (busca) {
    where.OR = [
      { nome: { contains: busca, mode: "insensitive" } },
      { email: { contains: busca, mode: "insensitive" } },
      { telefone: { contains: busca, mode: "insensitive" } },
    ];
  }

  const [accounts, planos, pacotesAtivos] = await Promise.all([
    prisma.account.findMany({
      where,
      include: {
        subscriptions: {
          where: { status: SubscriptionStatus.ATIVA },
          include: { plan: true },
          take: 1,
        },
        unidades: { where: { ativa: true }, select: { id: true } },
        subdominios: {
          orderBy: { createdAt: "asc" },
          select: { slug: true },
          take: 1,
        },
        accountPacotes: {
          include: {
            pacote: {
              select: { id: true, nome: true, tipo: true, preco: true },
            },
          },
          orderBy: { criadoEm: "desc" },
        },
        _count: {
          select: {
            profissionais: true,
            servicos: true,
            clientesBarbearia: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.plan.findMany({ where: { ativo: true }, orderBy: { preco: "asc" } }),
    prisma.pacote.findMany({
      where: { ativo: true },
      orderBy: [{ tipo: "asc" }, { nome: "asc" }],
      select: { id: true, nome: true, tipo: true, preco: true },
    }),
  ]);

  const trintaDiasAtras = diasAtras(30);
  const contasRecentes = await prisma.account.findMany({
    where: { isDemo: false, createdAt: { gte: trintaDiasAtras }, excluida: false, accountType: "NICHO" },
    select: { id: true },
  });

  const [valoresMensais, ativacoes, ativacoesRecentes] = await Promise.all([
    Promise.all(accounts.map((acc) => valorMensalConta(acc.id))),
    obterAtivacaoEmLote(accounts.map((acc) => acc.id)),
    obterAtivacaoEmLote(contasRecentes.map((acc) => acc.id)),
  ]);

  const funil = ETAPAS_ATIVACAO.map((etapa) => ({
    etapa,
    total: [...ativacoesRecentes.values()].filter((a) => a.etapa === etapa).length,
  }));

  const accountsSerializados = accounts.map((acc, index) => ({
    id: acc.id,
    nome: acc.nome,
    email: acc.email,
    nicho: acc.nicho,
    status: acc.status,
    subdominio: acc.subdominios[0]?.slug ?? "—",
    createdAt: acc.createdAt.toISOString(),
    origem: {
      utmSource: acc.origemUtmSource,
      utmMedium: acc.origemUtmMedium,
      utmCampaign: acc.origemUtmCampaign,
      referrer: acc.origemReferrer,
      gclid: acc.gclid,
      ttclid: acc.ttclid,
    },
    unidades: acc.unidades,
    _count: acc._count,
    ativacao: (() => {
      const a = ativacoes.get(acc.id);
      return a
        ? { ...a, ultimoAcessoEm: a.ultimoAcessoEm?.toISOString() ?? null }
        : null;
    })(),
    valorMensal: valoresMensais[index],
    subscriptions: acc.subscriptions.map((sub) => ({
      id: sub.id,
      precoPagoNoMomento: sub.precoPagoNoMomento.toString(),
      proximaCobranca: sub.proximaCobranca?.toISOString() ?? null,
      cortesiaAte: sub.cortesiaAte?.toISOString() ?? null,
      plan: {
        id: sub.plan.id,
        nome: sub.plan.nome,
        preco: sub.plan.preco.toString(),
      },
    })),
    accountPacotes: acc.accountPacotes.map((ap) => ({
      id: ap.id,
      pacoteId: ap.pacoteId,
      origem: ap.origem,
      ativo: ap.ativo,
      suspensoPorPlano: ap.suspensoPorPlano,
      quantidade: ap.quantidade,
      pacote: {
        id: ap.pacote.id,
        nome: ap.pacote.nome,
        tipo: ap.pacote.tipo,
        preco: ap.pacote.preco.toString(),
      },
    })),
  }));

  const planosSerializados = planos.map((p) => ({
    id: p.id,
    nome: p.nome,
    preco: p.preco.toString(),
  }));

  const ativos = accounts.filter((a) => a.status === "ATIVO").length;
  const emTeste = accounts.filter((a) => a.status === "TRIAL").length;
  const mrr = valoresMensais.reduce((t, v, i) => t + (accounts[i].status === "ATIVO" ? v.total : 0), 0);
  const maxFunil = Math.max(1, ...funil.map((f) => f.total));

  return (
    <div className="admin-novo space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <h1 className="font-display text-[40px] font-bold leading-none tracking-[-0.035em] text-foreground">Clientes</h1>
          <p className="mt-2 text-[15px] text-muted">Quem usa o seu sistema, quanto paga e até onde já configurou.</p>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-12">
        <div className="grid grid-cols-3 gap-3 xl:col-span-5">
          <Cartao escuro className="col-span-3 sm:col-span-1">
            <p className="text-sm font-medium">Pagam por mês</p>
            <p className="mt-5 font-display text-[26px] font-bold leading-none"><Dinheiro valor={mrr} centavos={false} /></p>
            <p className="mt-2 text-xs text-white/60">somando os ativos</p>
          </Cartao>
          <Cartao href="/admin/contas?status=ATIVO">
            <p className="text-sm font-medium text-foreground">Ativos</p>
            <p className="mt-5 font-display text-[34px] font-bold leading-none text-foreground">{ativos}</p>
          </Cartao>
          <Cartao href="/admin/contas?status=TRIAL">
            <p className="text-sm font-medium text-foreground">Em teste</p>
            <p className="mt-5 font-display text-[34px] font-bold leading-none text-foreground">{emTeste}</p>
          </Cartao>
        </div>
        <Bloco titulo="Ativação dos últimos 30 dias" sub={`${contasRecentes.length} contas novas: onde cada uma parou`} className="xl:col-span-7">
          <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {funil.map((f) => (
              <li key={f.etapa} className="admin-cartao flex flex-col rounded-[18px] p-3">
                <span className="text-[11px] font-medium text-muted">{ETAPA_ATIVACAO_LABEL[f.etapa]}</span>
                <span className="mt-2 font-display text-2xl font-bold leading-none text-foreground">{f.total}</span>
                <span className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]">
                  <span className="admin-barra-ativa block h-full rounded-full" style={{ width: `${(f.total / maxFunil) * 100}%` }} />
                </span>
              </li>
            ))}
          </ol>
        </Bloco>
      </div>

      <AdminClientesShell
        dividido
        accounts={accountsSerializados}
        planos={planosSerializados}
        pacotesDisponiveis={pacotesAtivos.map((p) => ({
          id: p.id,
          nome: p.nome,
          tipo: p.tipo,
          preco: p.preco.toString(),
        }))}
        filtroStatus={status}
        filtroBusca={busca}
      />
    </div>
  );
}
