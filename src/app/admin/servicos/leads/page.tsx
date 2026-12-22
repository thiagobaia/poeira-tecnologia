import { CalendarClock, Inbox } from "lucide-react";
import Link from "next/link";

import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { linkAtualizado } from "@/lib/checkout-link";
import { formatarMoeda } from "@/lib/format";
import { ETAPAS_PEDIDO, etapaPedido, type EtapaPedido } from "@/lib/pedidos-servico";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "short" });

const COR_ETAPA: Record<EtapaPedido, string> = {
  novo: "bg-luz-servico",
  orcamento: "bg-amber-500",
  checkout: "bg-violet-500",
  pago: "bg-status-confirmado",
  perdido: "bg-aco/50",
};

/**
 * Pedidos de serviço: esteira lead → orçamento → checkout Poeira Tecnologia → pago.
 * Colunas por etapa; cada cartão abre o pedido (orçamento, link e pagamento).
 */
export default async function AdminPedidosServicoPage() {
  await requireSuperAdmin();

  const brutos = await prisma.leadServico.findMany({
    orderBy: { criadoEm: "desc" },
    take: 300,
    include: { linkCheckout: true, servico: { select: { nome: true } }, account: { select: { nome: true } } },
  });
  // Links em análise ou vencidos: atualiza na leitura (o webhook também atualiza).
  const pedidos = await Promise.all(
    brutos.map(async (p) => {
      if (p.linkCheckout && (p.linkCheckout.status === "PENDENTE" || p.linkCheckout.status === "ABERTO")) {
        return { ...p, linkCheckout: await linkAtualizado(p.linkCheckout).catch(() => p.linkCheckout) };
      }
      return p;
    }),
  );

  const porEtapa = new Map<EtapaPedido, typeof pedidos>();
  for (const e of ETAPAS_PEDIDO) porEtapa.set(e.id, []);
  for (const p of pedidos) porEtapa.get(etapaPedido(p))!.push(p);

  const aReceber = pedidos
    .filter((p) => etapaPedido(p) === "checkout")
    .reduce((s, p) => s + Number(p.orcamentoValor ?? 0), 0);
  const recebido = pedidos.filter((p) => etapaPedido(p) === "pago").reduce((s, p) => s + Number(p.orcamentoValor ?? 0), 0);

  return (
    <AdminPageShell
      eyebrow="Serviços"
      title="Pedidos"
      description="Pedido chega como lead, vira orçamento, gera o checkout da Poeira Tecnologia e você acompanha o pagamento."
    >
      <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border/70 sm:grid-cols-4">
        {[
          { r: "Novos", v: String(porEtapa.get("novo")!.length) },
          { r: "Em orçamento", v: String(porEtapa.get("orcamento")!.length) },
          { r: "A receber", v: formatarMoeda(aReceber) },
          { r: "Recebido", v: formatarMoeda(recebido) },
        ].map((k) => (
          <div key={k.r} className="bg-surface px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k.r}</dt>
            <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">{k.v}</dd>
          </div>
        ))}
      </dl>

      {pedidos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-6 py-14 text-center">
          <Inbox className="size-8 text-muted" strokeWidth={1.75} aria-hidden="true" />
          <p className="text-[15px] font-semibold text-foreground">Nenhum pedido ainda.</p>
          <p className="text-[15px] text-muted">Os pedidos do site aparecem aqui.</p>
        </div>
      ) : (
        <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
          {ETAPAS_PEDIDO.map((etapa) => {
            const lista = porEtapa.get(etapa.id)!;
            return (
              <section key={etapa.id} aria-labelledby={`etapa-${etapa.id}`} className="w-[78vw] max-w-[300px] shrink-0 snap-start lg:w-auto lg:max-w-none">
                <h2 id={`etapa-${etapa.id}`} className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
                  <span className={`size-2 rounded-full ${COR_ETAPA[etapa.id]}`} aria-hidden="true" />
                  {etapa.rotulo}
                  <span className="ml-auto rounded-full bg-aco/10 px-2 py-0.5 text-xs tabular-nums text-muted">{lista.length}</span>
                </h2>
                <ul className="flex flex-col gap-2">
                  {lista.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/admin/servicos/leads/${p.id}`}
                        className="block rounded-xl border border-border bg-surface p-3 transition-colors hover:border-luz-servico/40 focus-visible:outline-2 focus-visible:outline-luz-servico"
                      >
                        <p className="truncate text-[15px] font-semibold text-foreground">{p.orcamentoTitulo ?? p.nome}</p>
                        <p className="truncate text-sm text-muted">{p.orcamentoTitulo ? p.nome : p.account?.nome ?? p.email}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-foreground/80">{p.mensagem}</p>
                        <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                          <span className="tabular-nums">{quando.format(p.criadoEm)}</span>
                          {p.prazo ? (
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="size-3.5" aria-hidden="true" />
                              {p.prazo}
                            </span>
                          ) : null}
                          {p.orcamentoValor != null ? (
                            <span className="ml-auto font-semibold tabular-nums text-foreground">{formatarMoeda(Number(p.orcamentoValor))}</span>
                          ) : null}
                        </div>
                      </Link>
                    </li>
                  ))}
                  {lista.length === 0 ? <li className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-sm text-muted">Nada aqui.</li> : null}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </AdminPageShell>
  );
}
