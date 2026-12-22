import { CalendarClock, Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { PedidoServicoAcoes } from "@/components/admin/pedido-servico-acoes";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { linkAtualizado, urlDoLink } from "@/lib/checkout-link";
import { formatarDataHora } from "@/lib/format";
import { ETAPAS_PEDIDO, etapaPedido } from "@/lib/pedidos-servico";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Um pedido: o que o cliente pediu à esquerda; orçamento, checkout e pagamento à direita. */
export default async function AdminPedidoServicoPage({ params }: Props) {
  await requireSuperAdmin();
  const { id } = await params;
  const bruto = await prisma.leadServico.findUnique({
    where: { id },
    include: { linkCheckout: true, servico: { select: { nome: true } }, account: { select: { id: true, nome: true } } },
  });
  if (!bruto) notFound();
  const link = bruto.linkCheckout ? await linkAtualizado(bruto.linkCheckout).catch(() => bruto.linkCheckout) : null;
  const p = { ...bruto, linkCheckout: link };
  const etapa = etapaPedido(p);
  const indice = ETAPAS_PEDIDO.findIndex((e) => e.id === etapa);
  const whats = (p.telefone ?? "").replace(/\D/g, "");

  return (
    <AdminPageShell
      eyebrow="Pedido de serviço"
      title={p.orcamentoTitulo ?? p.nome}
      description={`Chegou em ${formatarDataHora(p.criadoEm)}${p.account ? " por cliente logado" : " pelo site"}${p.servico ? ` · ${p.servico.nome}` : ""}.`}
      actions={
        <Link href="/admin/servicos/leads" className="text-[15px] text-muted hover:text-foreground">
          ← Pedidos
        </Link>
      }
    >
      <ol className="mb-6 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label="Etapa do pedido">
        {ETAPAS_PEDIDO.filter((e) => e.id !== "perdido").map((e, i) => {
          const feito = etapa !== "perdido" && i < indice;
          const atual = e.id === etapa;
          return (
            <li key={e.id} className="flex items-center gap-2">
              <span
                aria-current={atual ? "step" : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-medium ${
                  atual ? "bg-luz-servico text-white" : feito ? "bg-status-confirmado/10 text-status-confirmado" : "bg-aco/10 text-muted"
                }`}
              >
                <span className="tabular-nums">{i + 1}</span> {e.rotulo === "Novos" ? "Lead" : e.rotulo === "Pagos" ? "Pago" : e.rotulo}
              </span>
              {i < 3 ? <span className="h-px w-4 bg-border" aria-hidden="true" /> : null}
            </li>
          );
        })}
        {etapa === "perdido" ? <li className="rounded-full bg-aco/15 px-3 py-1 font-medium text-muted">Perdido</li> : null}
      </ol>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <AdminCard static className="min-w-0 space-y-4 p-5 lg:col-span-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Cliente</p>
            <p className="mt-1 text-lg font-semibold text-foreground">{p.nome}</p>
            {p.account ? <p className="text-sm text-muted">Conta: {p.account.nome}</p> : null}
          </div>
          <ul className="space-y-2 text-[15px]">
            <li className="flex items-center gap-2">
              <Mail className="size-4 text-muted" aria-hidden="true" />
              <a href={`mailto:${p.email}`} className="break-all text-foreground underline-offset-2 hover:underline">
                {p.email}
              </a>
            </li>
            {p.telefone ? (
              <li className="flex items-center gap-2">
                <Phone className="size-4 text-muted" aria-hidden="true" />
                <span className="tabular-nums">{p.telefone}</span>
                {whats.length >= 10 ? (
                  <a
                    href={`https://wa.me/${whats.length <= 11 ? `55${whats}` : whats}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 inline-flex items-center gap-1 text-sm font-semibold text-status-confirmado hover:underline"
                  >
                    <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
                  </a>
                ) : null}
              </li>
            ) : null}
            {p.prazo ? (
              <li className="flex items-center gap-2">
                <CalendarClock className="size-4 text-muted" aria-hidden="true" />
                Prazo pedido: <strong className="font-semibold">{p.prazo}</strong>
              </li>
            ) : null}
          </ul>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">O que precisa</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">{p.mensagem}</p>
          </div>
        </AdminCard>

        <div className="min-w-0 lg:col-span-7">
          <PedidoServicoAcoes
            id={p.id}
            etapa={etapa}
            orcamento={{
              titulo: p.orcamentoTitulo ?? "",
              valor: p.orcamentoValor != null ? Number(p.orcamentoValor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
              escopo: p.orcamentoEscopo ?? "",
              prazo: p.orcamentoPrazo ?? "",
            }}
            link={
              link
                ? {
                    url: urlDoLink(link.token),
                    status: link.status,
                    metodo: link.metodo,
                    expiraEm: link.expiraEm.toISOString(),
                    pagoEm: link.pagoEm?.toISOString() ?? null,
                    criadoEm: link.criadoEm.toISOString(),
                  }
                : null
            }
            telefone={whats}
            nome={p.nome.split(/\s+/)[0] ?? p.nome}
          />
        </div>
      </div>
    </AdminPageShell>
  );
}
