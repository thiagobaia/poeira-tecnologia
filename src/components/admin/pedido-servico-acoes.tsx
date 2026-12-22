"use client";

import { Check, Copy, ExternalLink, MessageCircle, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  atualizarPagamentoPedido,
  gerarCheckoutPedido,
  marcarPedidoPerdido,
  salvarOrcamentoPedido,
} from "@/actions/admin/pedidos-servico";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { PANEL_INPUT_CLASS, PANEL_TEXTAREA_CLASS } from "@/components/ui/panel-input";
import { formatarDataHora } from "@/lib/format";
import { rotuloStatusLink, type EtapaPedido } from "@/lib/pedidos-servico";

type Link = { url: string; status: string; metodo: string | null; expiraEm: string; pagoEm: string | null; criadoEm: string };

const COR_LINK: Record<string, string> = {
  ABERTO: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  PENDENTE: "bg-amber-500/10 text-amber-800 dark:text-amber-200",
  PAGO: "bg-status-confirmado/10 text-status-confirmado",
  RECUSADO: "bg-red-500/10 text-red-700 dark:text-red-300",
  CANCELADO: "bg-aco/10 text-muted",
  EXPIRADO: "bg-aco/10 text-muted",
};

/** Orçamento → gerar checkout Poeira Tecnologia → acompanhar pagamento, num painel só. */
export function PedidoServicoAcoes({
  id,
  etapa,
  orcamento,
  link,
  telefone,
  nome,
}: {
  id: string;
  etapa: EtapaPedido;
  orcamento: { titulo: string; valor: string; escopo: string; prazo: string };
  link: Link | null;
  telefone: string;
  nome: string;
}) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [copiado, setCopiado] = useState(false);
  const pago = etapa === "pago";
  const temOrcamento = Boolean(orcamento.valor);
  const linkVivo = link && (link.status === "ABERTO" || link.status === "PENDENTE" || link.status === "RECUSADO");

  function rodar(fn: () => Promise<{ ok: boolean; mensagem: string; url?: string }>) {
    iniciar(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.mensagem);
      if (r.ok && r.url) {
        await navigator.clipboard?.writeText(r.url).catch(() => {});
      }
      router.refresh();
    });
  }

  async function copiar(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1600);
    } catch {
      toast.error("Não deu para copiar. Selecione o link e copie.");
    }
  }

  const textoWhats = link
    ? `Oi, ${nome}! O orçamento de ${orcamento.titulo} está pronto: ${orcamento.valor ? `R$ ${orcamento.valor}` : ""}, entrega ${orcamento.prazo}. Para começar, é só pagar por este link da Poeira Tecnologia: ${link.url}`
    : "";
  const whats = telefone.length >= 10 ? `https://wa.me/${telefone.length <= 11 ? `55${telefone}` : telefone}?text=${encodeURIComponent(textoWhats)}` : null;

  return (
    <div className="space-y-5">
      <AdminCard static className="p-5">
        <form
          action={(f) => rodar(() => salvarOrcamentoPedido(id, f))}
          className="space-y-4"
          aria-labelledby="orcamento-t"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="orcamento-t" className="text-base font-semibold text-foreground">
              Orçamento
            </h2>
            {pago ? <span className="text-sm text-muted">Pago: não muda mais.</span> : null}
          </div>
          <fieldset disabled={pago || pendente} className="grid gap-4 sm:grid-cols-6">
            <label className="space-y-1.5 sm:col-span-6">
              <span className="text-sm font-medium text-foreground">Nome do projeto</span>
              <input name="titulo" defaultValue={orcamento.titulo} required maxLength={120} placeholder="Ex.: Site com agenda online" className={PANEL_INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 sm:col-span-3">
              <span className="text-sm font-medium text-foreground">Valor (R$)</span>
              <input name="valor" defaultValue={orcamento.valor} required inputMode="decimal" placeholder="1.500,00" className={`${PANEL_INPUT_CLASS} tabular-nums`} />
            </label>
            <label className="space-y-1.5 sm:col-span-3">
              <span className="text-sm font-medium text-foreground">Prazo de entrega</span>
              <input name="prazo" defaultValue={orcamento.prazo} required maxLength={80} placeholder="15 dias úteis" className={PANEL_INPUT_CLASS} />
            </label>
            <label className="space-y-1.5 sm:col-span-6">
              <span className="text-sm font-medium text-foreground">O que está incluído</span>
              <textarea name="escopo" defaultValue={orcamento.escopo} required rows={5} maxLength={4000} placeholder="Uma linha por entrega." className={PANEL_TEXTAREA_CLASS} />
            </label>
          </fieldset>
          {!pago ? (
            <button
              type="submit"
              disabled={pendente}
              className="inline-flex min-h-11 items-center rounded-xl bg-foreground px-5 text-[15px] font-semibold text-background disabled:opacity-60"
            >
              Salvar orçamento
            </button>
          ) : null}
        </form>
      </AdminCard>

      <AdminCard static className="space-y-4 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Checkout Poeira Tecnologia
          </h2>
          {link ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COR_LINK[link.status] ?? ""}`}>{rotuloStatusLink(link.status)}</span> : null}
        </div>

        {!temOrcamento ? (
          <p className="text-[15px] text-muted">Salve o orçamento para gerar o link de pagamento.</p>
        ) : link && linkVivo ? (
          <>
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-aco/5 p-2 pl-3">
              <code className="min-w-0 flex-1 truncate font-mono text-sm text-foreground">{link.url}</code>
              <button type="button" onClick={() => void copiar(link.url)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-surface px-3 text-sm font-semibold ring-1 ring-border">
                {copiado ? <Check className="size-4 text-status-confirmado" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copiado ? "Copiado" : "Copiar"}
              </button>
              <a href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-surface px-3 text-sm font-semibold ring-1 ring-border">
                <ExternalLink className="size-4" aria-hidden="true" /> Abrir
              </a>
            </div>
            <div className="flex flex-wrap gap-2">
              {whats ? (
                <a href={whats} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-status-confirmado px-4 text-[15px] font-semibold text-white">
                  <MessageCircle className="size-4" aria-hidden="true" /> Mandar no WhatsApp
                </a>
              ) : null}
              <button
                type="button"
                disabled={pendente || link.status === "PENDENTE"}
                onClick={() => rodar(() => gerarCheckoutPedido(id))}
                className="inline-flex min-h-11 items-center rounded-xl px-4 text-[15px] font-semibold ring-1 ring-border disabled:opacity-60"
              >
                Gerar outro link
              </button>
            </div>
            <p className="text-sm text-muted">
              Vale até {formatarDataHora(link.expiraEm)}.
            </p>
          </>
        ) : pago ? (
          <p className="text-[15px] text-muted">Pago pelo link gerado em {link ? formatarDataHora(link.criadoEm) : "—"}.</p>
        ) : (
          <>
            {link ? <p className="text-[15px] text-muted">O último link {link.status === "EXPIRADO" ? "venceu" : "foi cancelado"}. Gere outro.</p> : null}
            <button
              type="button"
              disabled={pendente}
              onClick={() => rodar(() => gerarCheckoutPedido(id))}
              className="inline-flex min-h-11 items-center rounded-xl bg-luz-servico px-5 text-[15px] font-semibold text-white disabled:opacity-60"
            >
              Gerar checkout Poeira Tecnologia
            </button>
          </>
        )}
      </AdminCard>

      <AdminCard static className="space-y-3 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Pagamento
          </h2>
          {link && !pago ? (
            <button
              type="button"
              disabled={pendente}
              onClick={() => rodar(() => atualizarPagamentoPedido(id))}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold ring-1 ring-border disabled:opacity-60"
            >
              <RefreshCw className={`size-4 ${pendente ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" /> Atualizar
            </button>
          ) : null}
        </div>
        {pago && link ? (
          <p className="text-[15px] text-foreground">
            <strong className="font-semibold text-status-confirmado">Pago</strong>
            {link.pagoEm ? ` em ${formatarDataHora(link.pagoEm)}` : ""}
            {link.metodo ? ` · ${link.metodo === "PIX" ? "Pix" : "Cartão"}` : ""}. Combine o início com o cliente.
          </p>
        ) : link && linkVivo ? (
          <p className="text-[15px] text-muted">
            {link.status === "PENDENTE"
              ? "Pagamento em análise no Mercado Pago (Pix aguardando ou cartão em revisão)."
              : link.status === "RECUSADO"
                ? "O cartão foi recusado. O cliente pode tentar de novo pelo mesmo link."
                : "Esperando o cliente pagar. O status muda sozinho quando o Mercado Pago confirma."}
          </p>
        ) : (
          <p className="text-[15px] text-muted">Nada a acompanhar ainda.</p>
        )}
      </AdminCard>

      {!pago ? (
        <button
          type="button"
          disabled={pendente}
          onClick={() => rodar(() => marcarPedidoPerdido(id, etapa !== "perdido"))}
          className="text-sm font-medium text-muted underline-offset-2 hover:text-foreground hover:underline disabled:opacity-60"
        >
          {etapa === "perdido" ? "Reabrir pedido" : "Marcar como perdido"}
        </button>
      ) : null}
    </div>
  );
}
