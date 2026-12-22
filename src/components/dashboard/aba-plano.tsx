"use client";

import { BillingCta, BillingFrame, BillingMark, BillingMoney } from "@/components/billing";
import { HistoricoCobrancas } from "@/components/dashboard/historico-cobrancas";
import { FormaPagamentoCartao } from "@/components/dashboard/forma-pagamento-cartao";
import { FormaPagamentoPix } from "@/components/dashboard/forma-pagamento-pix";
import { ZonaCicloPlano } from "@/components/dashboard/faixa-estado";
import { AcompanhamentoPagamentoMeuPlano } from "@/components/dashboard/timeline-pagamento-plano";
import type { ApresentacaoBillingUi } from "@/lib/apresentacao-billing";
import { cn } from "@/lib/cn";
import { formatarData, formatarMoeda } from "@/lib/format";
import { cortesiaAindaVigente } from "@/lib/cortesia";
import {
  formatarDataCurtaBr,
  formatarDiaAntesVigencia,
} from "@/lib/mudanca-plano";
import { srcImagemQrPix } from "@/lib/mp-pix";
import { parsePlanoFeatures } from "@/lib/plan-features";
import type { SnapshotTimelinePagamento } from "@/lib/timeline-pagamento";
import { ArrowRight, CalendarClock, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type PlanoData = {
  id: string;
  nome: string;
  maxUnidades: number;
  temDominioCustom: boolean;
  features: string;
};

type AssinaturaData = {
  precoPagoNoMomento: string;
  createdAt: string | null;
  proximaCobranca: string | null;
  renovaEm: string | null;
  cortesiaAte: string | null;
  plan: PlanoData;
  mudancaAgendada?: {
    planoNovoNome: string;
    planoNovoPreco: number;
    vigenciaEm: string | null;
  } | null;
  upgradeEmProcessamento?: {
    planoNovoNome: string;
  } | null;
} | null;

type FormaPagamentoData = {
  mpPublicKey: string;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
  cardLastFour: string | null;
  cardBrand: string | null;
  temCartaoSalvo: boolean;
  temRecorrencia: boolean;
  proximaCobranca: string | null;
  alertaCobranca?: "retry" | "recusado" | null;
  trocaMetodoAgendadaPara?: "CARTAO" | "PIX" | "BOLETO" | null;
} | null;

type HistoricoItem = {
  kind: "assinatura" | "upgrade" | "evento";
  id: string;
  [key: string]: unknown;
};

export type AbaPlanoProps = {
  apresentacao: ApresentacaoBillingUi;
  account: { email: string };
  assinatura: AssinaturaData;
  plano: PlanoData | null;
  limiteUnidades: number;
  valorMensal: number;
  historicoCobranças: HistoricoItem[];
  formaPagamento: FormaPagamentoData;
  timelinePagamento: SnapshotTimelinePagamento | null;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
  pacotesElegivel: boolean;
  onIrParaPacotes: () => void;
  onIrParaInicio: () => void;
};

function InclusoNoPlano({
  plano,
  limiteUnidades,
  assinatura,
}: {
  plano: PlanoData;
  limiteUnidades: number;
  assinatura: AssinaturaData;
}) {
  const features = parsePlanoFeatures(plano.features);
  const incluiDominio = Boolean(
    plano.temDominioCustom ?? assinatura?.plan.temDominioCustom,
  );

  return (
    <div className="mt-6 border-t border-[var(--line)] pt-6">
      <p className="text-base font-semibold text-[var(--ink)]">
        Incluso no seu plano
      </p>
      <ul className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-8 sm:gap-y-3">
        <li className="flex items-center gap-3 text-base text-[var(--ink)]">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-base font-bold"
            style={{
              background:
                "color-mix(in srgb, var(--luz-servico) 15%, transparent)",
              color: "var(--luz-servico)",
            }}
            aria-hidden
          >
            ✓
          </span>
          <span>
            <span className="font-semibold tabular-nums">{limiteUnidades}</span>{" "}
            {limiteUnidades === 1 ? "unidade" : "unidades"}
          </span>
        </li>
        <li
          className={cn(
            "flex items-center gap-3 text-base",
            incluiDominio ? "text-[var(--ink)]" : "text-[var(--slate)]",
          )}
        >
          <span
            className={cn(
              "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-base font-bold",
              !incluiDominio && "bg-[var(--line)] text-[var(--slate)]",
            )}
            style={
              incluiDominio
                ? {
                    background:
                      "color-mix(in srgb, var(--luz-servico) 15%, transparent)",
                    color: "var(--luz-servico)",
                  }
                : undefined
            }
            aria-hidden
          >
            {incluiDominio ? "✓" : "–"}
          </span>
          Domínio próprio
        </li>
        {features.map((f) => (
          <li
            key={f}
            className="flex items-center gap-3 text-base text-[var(--ink)]"
          >
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-base font-bold"
              style={{
                background:
                  "color-mix(in srgb, var(--luz-servico) 15%, transparent)",
                color: "var(--luz-servico)",
              }}
              aria-hidden
            >
              ✓
            </span>
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PixCopiaCola({
  qrCode,
  qrCodeBase64,
  expiraEm,
}: {
  qrCode: string | null;
  qrCodeBase64: string | null;
  expiraEm: string | null;
}) {
  const [copiado, setCopiado] = useState(false);
  const src = qrCodeBase64 ? srcImagemQrPix(qrCodeBase64) : "";

  async function copiar() {
    if (!qrCode) return;
    try {
      await navigator.clipboard.writeText(qrCode);
      setCopiado(true);
      toast.success("Código Pix copiado.");
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Selecione o código manualmente.");
    }
  }

  if (!qrCode && !src) return null;

  return (
    <div className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
      <p className="text-base font-semibold text-[var(--ink)]">
        Pague com Pix
      </p>
      {expiraEm ? (
        <p className="mt-1 text-sm text-[var(--slate)]">
          Válido até{" "}
          {new Date(expiraEm).toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt="QR Code Pix"
            className="h-44 w-44 rounded-xl border border-[var(--line)] bg-white p-2"
          />
        ) : null}
        {qrCode ? (
          <div className="min-w-0 flex-1 space-y-3">
            <p className="break-all rounded-xl bg-[var(--card)] p-3 font-mono text-xs text-[var(--ink)]">
              {qrCode}
            </p>
            <button
              type="button"
              onClick={() => void copiar()}
              className="w-full rounded-[var(--radius)] px-4 py-2.5 text-sm font-semibold text-white transition-colors bg-[var(--signal)] hover:brightness-95 sm:w-auto"
            >
              {copiado ? "Copiado!" : "Copiar código Pix"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function HistoricoColapsavel({
  items,
  metodoPagamento,
}: {
  items: HistoricoItem[];
  metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
}) {
  const [aberto, setAberto] = useState(false);
  const total = items.length;

  return (
    <div className="mt-8 border-t border-[var(--line)] pt-6">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="flex w-full items-center gap-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold text-[var(--ink)] sm:text-lg">
            Histórico de cobranças
          </p>
          <p className="mt-1 text-[15px] text-[var(--slate)]">
            {total === 1 ? "1 registro" : `${total} registros`}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-5 w-5 shrink-0 text-[var(--slate)] transition-transform duration-200",
            aberto && "rotate-180",
          )}
          style={aberto ? { color: "var(--luz-servico)" } : undefined}
          aria-hidden
        />
      </button>
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-200 ease-out",
          aberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="pt-4">
            <HistoricoCobrancas
              items={items as never}
              metodoAssinatura={metodoPagamento}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PlanoModoTentativaEmCurso({
  apresentacao,
  timelinePagamento,
  onIrParaInicio,
}: {
  apresentacao: Extract<ApresentacaoBillingUi, { modo: "tentativa_em_curso" }>;
  timelinePagamento: SnapshotTimelinePagamento | null;
  onIrParaInicio: () => void;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(timelinePagamento);
  const { attempt } = apresentacao;
  const ehPix =
    attempt.metodoPagamento === "PIX" || attempt.metodoPagamento === "BOLETO";

  useEffect(() => {
    setSnapshot(timelinePagamento);
  }, [timelinePagamento]);

  function aoAtualizar(next: SnapshotTimelinePagamento) {
    setSnapshot(next);
    if (
      next.estado === "ATIVO" ||
      next.estado === "RECUSADO" ||
      next.estado === "CANCELADO" ||
      next.estado === "VENCIDO"
    ) {
      router.refresh();
    }
  }

  return (
    <div className="space-y-6" data-apresentacao-modo="tentativa_em_curso">
      <BillingFrame>
        <div className="min-w-0">
          <p className="text-base font-medium uppercase tracking-widest text-[var(--slate)]">
            Pagamento
          </p>
          <div className="signature-frame__title-row mt-3">
            <h2 className="min-w-0 font-display text-4xl font-black text-[var(--ink)] sm:text-5xl">
              Estamos processando seu pagamento
            </h2>
            <BillingMark className="mt-1 size-5 sm:mt-2 sm:size-6" />
          </div>
          <p className="mt-4 max-w-xl text-base text-[var(--slate)]">
            Você pode continuar usando o sistema enquanto confirmamos com o
            Mercado Pago.
          </p>
        </div>

        {snapshot ? (
          <AcompanhamentoPagamentoMeuPlano
            snapshot={snapshot}
            onSnapshotChange={aoAtualizar}
          />
        ) : (
          <ol className="mt-8 space-y-3" aria-label="Linha do tempo do pagamento">
            {[
              { label: "Checkout iniciado", done: true },
              { label: "Em processamento", done: false, active: true },
              { label: "Resultado", done: false },
            ].map((etapa) => (
              <li
                key={etapa.label}
                className="flex items-center gap-3 text-base text-[var(--ink)]"
              >
                <span
                  className={cn(
                    "flex h-3.5 w-3.5 rounded-full border-2",
                    etapa.done && "border-[var(--status-confirmado)] bg-[var(--status-confirmado)]",
                    etapa.active &&
                      !etapa.done &&
                      "border-[var(--status-aguardando)] bg-[var(--status-aguardando)]",
                    !etapa.done &&
                      !etapa.active &&
                      "border-[var(--line)] bg-transparent",
                  )}
                  aria-hidden
                />
                {etapa.label}
              </li>
            ))}
          </ol>
        )}

        {ehPix ? (
          <PixCopiaCola
            qrCode={attempt.pixQrCode}
            qrCodeBase64={attempt.pixQrCodeBase64}
            expiraEm={attempt.expiraEm}
          />
        ) : null}

        <div className="mt-8">
          <BillingCta variante="secundario" onClick={onIrParaInicio}>
            Ir para o painel
          </BillingCta>
        </div>
      </BillingFrame>
    </div>
  );
}

function PlanoModoTrial({
  apresentacao,
}: {
  apresentacao: Extract<ApresentacaoBillingUi, { modo: "trial" }>;
}) {
  const dias = apresentacao.diasRestantes;
  return (
    <div className="space-y-6" data-apresentacao-modo="trial">
      <BillingFrame>
        <p className="text-base font-medium uppercase tracking-widest text-[var(--slate)]">
          Período de teste
        </p>
        <div className="signature-frame__title-row mt-3">
          <h2 className="min-w-0 font-display text-5xl font-black text-[var(--ink)]">
            {dias === 1 ? "1 dia restante" : `${dias} dias restantes`}
          </h2>
          <BillingMark className="mt-1 size-5 sm:mt-2 sm:size-6" />
        </div>
        <p className="mt-3 text-base text-[var(--slate)]">
          Seu teste vai até{" "}
          {new Date(apresentacao.trialExpiraEm).toLocaleDateString("pt-BR")}.
          Escolha um plano para continuar sem interrupção.
        </p>
        <div className="mt-6">
          <Link
            href="/precos"
            className="inline-flex rounded-[var(--radius)] px-6 py-3 text-center text-base font-semibold text-white transition-colors bg-[var(--signal)] hover:brightness-95"
          >
            Escolher plano
          </Link>
        </div>
      </BillingFrame>
    </div>
  );
}

function PlanoModoCanceladoComAcesso({
  apresentacao,
}: {
  apresentacao: Extract<
    ApresentacaoBillingUi,
    { modo: "cancelado_com_acesso" }
  >;
}) {
  const ate = new Date(apresentacao.acessoAte).toLocaleDateString("pt-BR");
  const dias = apresentacao.diasRestantes;
  const diasLabel = dias === 1 ? "1 dia" : `${dias} dias`;

  return (
    <div className="space-y-6" data-apresentacao-modo="cancelado_com_acesso">
      <BillingFrame>
        <p className="text-base font-medium uppercase tracking-widest text-[var(--slate)]">
          Seu acesso
        </p>
        <div className="signature-frame__title-row mt-3">
          <h2 className="min-w-0 font-display text-4xl font-black text-[var(--ink)] sm:text-5xl">
            Sua assinatura foi cancelada
          </h2>
          <BillingMark className="mt-1 size-5 sm:mt-2 sm:size-6" />
        </div>
        <p className="mt-4 max-w-xl text-base text-[var(--slate)]">
          Você ainda tem {diasLabel} até {ate}.
        </p>
        <div className="mt-6">
          <Link
            href="/precos"
            className="inline-flex rounded-[var(--radius)] px-6 py-3 text-center text-base font-semibold text-white transition-colors bg-[var(--signal)] hover:brightness-95"
          >
            Reativar plano
          </Link>
        </div>
      </BillingFrame>
    </div>
  );
}

function PlanoModoTentativaFalhou({
  apresentacao,
}: {
  apresentacao: Extract<
    ApresentacaoBillingUi,
    { modo: "tentativa_falhou_com_acesso" }
  >;
}) {
  const ate = new Date(apresentacao.acessoAte).toLocaleDateString("pt-BR");
  const dias = apresentacao.diasRestantes;
  const diasLabel = dias === 1 ? "1 dia" : `${dias} dias`;

  const sub =
    apresentacao.contexto === "trial"
      ? `Você ainda tem ${diasLabel} de acesso ao trial até ${ate}.`
      : `Você ainda tem ${diasLabel} de acesso${
          apresentacao.planoNome ? ` ao plano ${apresentacao.planoNome}` : ""
        } até ${ate}.`;

  return (
    <div
      className="space-y-6"
      data-apresentacao-modo="tentativa_falhou_com_acesso"
    >
      <BillingFrame>
        <p className="text-base font-medium uppercase tracking-widest text-[var(--slate)]">
          Seu acesso
        </p>
        <div className="signature-frame__title-row mt-3">
          <h2 className="min-w-0 font-display text-4xl font-black text-[var(--ink)] sm:text-5xl">
            Sua última tentativa não deu certo — {apresentacao.motivo}
          </h2>
          <BillingMark className="mt-1 size-5 sm:mt-2 sm:size-6" />
        </div>
        <p className="mt-4 max-w-xl text-base text-[var(--slate)]">{sub}</p>
        <div className="mt-6">
          <Link
            href="/precos"
            className="inline-flex rounded-[var(--radius)] px-6 py-3 text-center text-base font-semibold text-white transition-colors bg-[var(--signal)] hover:brightness-95"
          >
            Tentar novamente
          </Link>
        </div>
      </BillingFrame>
    </div>
  );
}

function PlanoModoSemPlano() {
  return (
    <div className="space-y-6" data-apresentacao-modo="sem_plano">
      <BillingFrame>
        <p className="text-base font-medium uppercase tracking-widest text-[var(--slate)]">
          Plano
        </p>
        <div className="signature-frame__title-row mt-3">
          <h2 className="min-w-0 font-display text-5xl font-black text-[var(--ink)]">
            Escolha um plano para começar
          </h2>
          <BillingMark className="mt-1 size-5 sm:mt-2 sm:size-6" />
        </div>
        <p className="mt-3 text-base text-[var(--slate)]">
          Sem um plano ativo você não consegue usar o painel completo.
        </p>
        <div className="mt-6">
          <Link
            href="/precos"
            className="inline-flex rounded-[var(--radius)] px-6 py-3 text-center text-base font-semibold text-white transition-colors bg-[var(--signal)] hover:brightness-95"
          >
            Ver planos
          </Link>
        </div>
      </BillingFrame>
    </div>
  );
}

function PlanoModoPlanoAtivo({
  account,
  assinatura,
  plano,
  limiteUnidades,
  valorMensal,
  historicoCobranças,
  formaPagamento,
  metodoPagamento: metodoProp,
  pacotesElegivel,
  onIrParaPacotes,
}: Omit<AbaPlanoProps, "apresentacao" | "timelinePagamento" | "onIrParaInicio">) {
  const router = useRouter();
  const [mostrarCancelamento, setMostrarCancelamento] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [cancelandoMudanca, setCancelandoMudanca] = useState(false);
  const [trocandoParaCartao, setTrocandoParaCartao] = useState(false);
  const [trocandoParaPix, setTrocandoParaPix] = useState(false);

  const metodoPagamento =
    metodoProp ?? formaPagamento?.metodoPagamento ?? null;
  const metodoEhCartao = metodoPagamento === "CARTAO";
  const dataRenovacaoIso =
    assinatura?.proximaCobranca ?? assinatura?.renovaEm ?? null;
  const formaPagamentoExibeProxima = Boolean(
    formaPagamento?.proximaCobranca && formaPagamento,
  );
  const podeTrocarMetodo = !assinatura?.upgradeEmProcessamento;

  const textoCancelamento = metodoEhCartao
    ? "Ao cancelar, a cobrança automática no cartão será encerrada. Seu acesso continua até o fim do período já pago. Essa ação não pode ser desfeita por aqui."
    : metodoPagamento === "PIX" || metodoPagamento === "BOLETO"
      ? "Ao cancelar, não haverá nova cobrança de renovação. Seu acesso continua até o fim do período já pago. Essa ação não pode ser desfeita por aqui."
      : "Ao cancelar, a renovação da assinatura será encerrada. Seu acesso continua até o fim do período já pago. Essa ação não pode ser desfeita por aqui.";

  async function confirmarCancelamento() {
    if (cancelando) return;
    setCancelando(true);
    try {
      const res = await fetch("/api/dashboard/assinatura/cancelar", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        acessoAte?: string;
      };
      if (!res.ok) {
        toast.error(
          data.error?.trim() ||
            "Não foi possível cancelar a assinatura. Tente novamente.",
        );
        return;
      }
      const ate = data.acessoAte
        ? new Date(data.acessoAte).toLocaleDateString("pt-BR")
        : null;
      toast.success(
        ate
          ? `Assinatura cancelada. Seu acesso continua até ${ate}.`
          : "Assinatura cancelada.",
      );
      setMostrarCancelamento(false);
      router.refresh();
    } catch {
      toast.error("Erro ao cancelar a assinatura. Tente novamente.");
    } finally {
      setCancelando(false);
    }
  }

  async function cancelarMudancaAgendada() {
    if (cancelandoMudanca) return;
    setCancelandoMudanca(true);
    try {
      const res = await fetch("/api/dashboard/plano/cancelar-mudanca", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível cancelar a mudança.");
        return;
      }
      toast.success(data.message ?? "Mudança cancelada.");
      router.refresh();
    } catch {
      toast.error("Erro ao cancelar a mudança. Tente novamente.");
    } finally {
      setCancelandoMudanca(false);
    }
  }

  async function trocarParaPix() {
    if (trocandoParaPix) return;
    setTrocandoParaPix(true);
    try {
      const res = await fetch("/api/dashboard/metodo/trocar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ para: "pix" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        toast.error(
          data.error?.trim() ||
            "Não foi possível agendar a troca para Pix. Tente novamente.",
        );
        return;
      }
      toast.success(
        data.message?.trim() ||
          "Na próxima cobrança, o pagamento será via Pix. Seu plano segue ativo.",
      );
      router.refresh();
    } catch {
      toast.error("Não foi possível agendar a troca para Pix. Tente novamente.");
    } finally {
      setTrocandoParaPix(false);
    }
  }

  async function cancelarTrocaMetodo() {
    try {
      const res = await fetch("/api/dashboard/metodo/trocar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "cancelar" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        ok?: boolean;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        toast.error(
          data.error?.trim() ||
            "Não foi possível cancelar a troca. Tente novamente.",
        );
        return;
      }
      toast.success(data.message?.trim() || "Troca de método cancelada.");
      setTrocandoParaCartao(false);
      router.refresh();
    } catch {
      toast.error("Não foi possível cancelar a troca. Tente novamente.");
    }
  }

  const nomePlano = assinatura?.plan.nome ?? plano?.nome ?? "Seu plano";

  return (
    <div className="space-y-6" data-apresentacao-modo="plano_ativo">
      <BillingFrame>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-base font-medium uppercase tracking-widest text-[var(--slate)]">
              Seu plano
            </p>
            <div className="signature-frame__title-row mt-3">
              <h2 className="min-w-0 font-display text-5xl font-black text-[var(--ink)]">
                {nomePlano}
              </h2>
              <BillingMark className="mt-1 size-5 sm:mt-2 sm:size-6" />
            </div>
            <p className="mt-3 text-3xl font-semibold text-[var(--ink)]">
              <BillingMoney valor={valorMensal} destaque />
              <span className="text-base font-medium text-[var(--slate)]">
                /mês
              </span>
            </p>
            {assinatura &&
            valorMensal !== Number(assinatura.precoPagoNoMomento) ? (
              <p className="mt-1 text-sm text-[var(--slate)]">
                Plano <BillingMoney valor={assinatura.precoPagoNoMomento} /> +
                pacotes
              </p>
            ) : null}
            {assinatura?.cortesiaAte &&
            cortesiaAindaVigente(new Date(assinatura.cortesiaAte)) ? (
              <p
                role="status"
                className="mt-4 rounded-2xl border border-[color-mix(in_srgb,var(--luz-servico)_35%,transparent)] bg-[color-mix(in_srgb,var(--luz-servico)_12%,var(--surface))] px-4 py-3 text-[15px] font-semibold text-[var(--ink)]"
              >
                Cortesia ativa — próxima cobrança em{" "}
                {formatarData(assinatura.cortesiaAte)}
              </p>
            ) : null}
            {dataRenovacaoIso && !formaPagamentoExibeProxima ? (
              <ZonaCicloPlano
                variante="proxima_cobranca"
                dataIso={dataRenovacaoIso}
              />
            ) : null}
          </div>
          <div className="flex w-full flex-col items-stretch gap-3 sm:w-auto sm:shrink-0 sm:items-end">
            <Link
              href="/precos"
              className="w-full rounded-[var(--radius)] px-6 py-3 text-center text-base font-semibold text-white transition-colors sm:min-w-[11.5rem] bg-[var(--signal)] hover:brightness-95"
            >
              Mudar plano
            </Link>
            <button
              type="button"
              onClick={() => setMostrarCancelamento(true)}
              className="w-full rounded-[var(--radius)] border border-[var(--line)] px-6 py-3 text-center text-base font-semibold text-[var(--slate)] transition-colors hover:border-[var(--error)] hover:text-[var(--error)] sm:min-w-[11.5rem]"
            >
              Cancelar assinatura
            </button>
          </div>
        </div>

        {assinatura?.mudancaAgendada && !assinatura.upgradeEmProcessamento ? (
          <div role="status" className="plano-mudanca-agendada">
            <div className="plano-mudanca-agendada__header">
              <span className="plano-mudanca-agendada__icon" aria-hidden>
                <CalendarClock />
              </span>
              <p className="plano-mudanca-agendada__eyebrow">
                Mudança agendada
              </p>
            </div>
            <div className="plano-mudanca-agendada__planos">
              <div className="plano-mudanca-agendada__plano">
                <p className="plano-mudanca-agendada__plano-nome">
                  {assinatura.plan.nome}
                </p>
                <p className="plano-mudanca-agendada__plano-preco">
                  {formatarMoeda(
                    Number(assinatura.precoPagoNoMomento) || valorMensal,
                  )}
                </p>
                <p className="plano-mudanca-agendada__plano-data">
                  até{" "}
                  {formatarDataCurtaBr(assinatura.mudancaAgendada.vigenciaEm)}
                </p>
              </div>
              <span className="plano-mudanca-agendada__seta" aria-hidden>
                <ArrowRight />
              </span>
              <span className="plano-mudanca-agendada__seta-mobile" aria-hidden>
                →
              </span>
              <div className="plano-mudanca-agendada__plano">
                <p className="plano-mudanca-agendada__plano-nome">
                  {assinatura.mudancaAgendada.planoNovoNome}
                </p>
                <p className="plano-mudanca-agendada__plano-preco">
                  {formatarMoeda(assinatura.mudancaAgendada.planoNovoPreco)}
                </p>
                <p className="plano-mudanca-agendada__plano-data">
                  a partir de{" "}
                  {formatarDataCurtaBr(assinatura.mudancaAgendada.vigenciaEm)}
                </p>
              </div>
            </div>
            <p className="plano-mudanca-agendada__texto">
              Você mantém tudo do {assinatura.plan.nome} até{" "}
              {formatarDiaAntesVigencia(assinatura.mudancaAgendada.vigenciaEm)}.
              No dia{" "}
              {formatarDataCurtaBr(assinatura.mudancaAgendada.vigenciaEm)}, o{" "}
              {assinatura.mudancaAgendada.planoNovoNome}{" "}
              {metodoPagamento === "PIX"
                ? "entra em vigor e o próximo pagamento será via Pix, no novo valor."
                : metodoPagamento === "BOLETO"
                  ? "entra em vigor e o próximo pagamento será via boleto, no novo valor."
                  : "entra em vigor com cobrança automática."}
            </p>
            <div className="plano-mudanca-agendada__acoes">
              <button
                type="button"
                disabled={cancelandoMudanca}
                onClick={() => void cancelarMudancaAgendada()}
                className="plano-mudanca-agendada__cancelar"
              >
                {cancelandoMudanca ? "Cancelando…" : "Cancelar mudança"}
              </button>
            </div>
          </div>
        ) : null}

        {assinatura?.upgradeEmProcessamento ? (
          <div className="mt-4 rounded-xl border border-[color-mix(in_srgb,var(--signal)_30%,transparent)] bg-[color-mix(in_srgb,var(--signal)_10%,var(--card))] px-4 py-3">
            <p className="text-base font-medium text-[var(--ink)]">
              Upgrade em processamento para{" "}
              {assinatura.upgradeEmProcessamento.planoNovoNome}. Aguardando
              confirmação do pagamento da diferença.
            </p>
          </div>
        ) : null}

        {plano ? (
          <InclusoNoPlano
            plano={plano}
            limiteUnidades={limiteUnidades}
            assinatura={assinatura}
          />
        ) : null}

        {pacotesElegivel ? (
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onIrParaPacotes}
              className="rounded-[var(--radius)] border border-[var(--line)] px-6 py-3 text-center text-base font-semibold text-[var(--ink)] transition-colors hover:border-[var(--luz-servico)]"
            >
              Adicionar pacotes →
            </button>
          </div>
        ) : null}

        <HistoricoColapsavel
          items={historicoCobranças}
          metodoPagamento={metodoPagamento}
        />
      </BillingFrame>

      {mostrarCancelamento ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-[var(--shadow-ds-card)]">
            <h3 className="text-lg font-semibold text-[var(--ink)]">
              Cancelar assinatura
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--slate)]">
              {textoCancelamento}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <BillingCta
                variante="secundario"
                disabled={cancelando}
                onClick={() => setMostrarCancelamento(false)}
              >
                Manter assinatura
              </BillingCta>
              <BillingCta
                variante="perigo"
                disabled={cancelando}
                onClick={() => void confirmarCancelamento()}
              >
                {cancelando ? "Cancelando…" : "Confirmar cancelamento"}
              </BillingCta>
            </div>
          </div>
        </div>
      ) : null}

      {formaPagamento ? (
        formaPagamento.metodoPagamento === "PIX" ||
        formaPagamento.metodoPagamento === "BOLETO" ? (
          <>
            <FormaPagamentoPix
              metodo={formaPagamento.metodoPagamento}
              proximaCobranca={formaPagamento.proximaCobranca}
              trocaMetodoAgendadaPara={
                formaPagamento.trocaMetodoAgendadaPara ?? null
              }
              onCancelarTrocaMetodo={() => void cancelarTrocaMetodo()}
              mostrarTrocarParaCartao={
                podeTrocarMetodo &&
                Boolean(formaPagamento.mpPublicKey) &&
                !formaPagamento.trocaMetodoAgendadaPara
              }
              onTrocarParaCartao={() => setTrocandoParaCartao(true)}
            />
            {trocandoParaCartao && formaPagamento.mpPublicKey ? (
              <div className="mt-4">
                <FormaPagamentoCartao
                  mpPublicKey={formaPagamento.mpPublicKey}
                  accountEmail={account.email}
                  valorReferencia={valorMensal}
                  cardLastFour={null}
                  cardBrand={null}
                  temCartaoSalvo={false}
                  temRecorrencia={false}
                  proximaCobranca={formaPagamento.proximaCobranca}
                  trocaDeMetodo
                  onTrocaMetodoConcluida={() => {
                    setTrocandoParaCartao(false);
                    router.refresh();
                  }}
                />
                <button
                  type="button"
                  onClick={() => setTrocandoParaCartao(false)}
                  className="mt-3 text-base font-semibold text-[var(--slate)] underline-offset-2 hover:underline"
                >
                  Cancelar
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <FormaPagamentoCartao
            mpPublicKey={formaPagamento.mpPublicKey}
            accountEmail={account.email}
            valorReferencia={valorMensal}
            cardLastFour={formaPagamento.cardLastFour}
            cardBrand={formaPagamento.cardBrand}
            temCartaoSalvo={formaPagamento.temCartaoSalvo}
            temRecorrencia={formaPagamento.temRecorrencia}
            proximaCobranca={formaPagamento.proximaCobranca}
            alertaCobranca={formaPagamento.alertaCobranca}
            trocaMetodoAgendadaPara={
              formaPagamento.trocaMetodoAgendadaPara ?? null
            }
            onCancelarTrocaMetodo={() => void cancelarTrocaMetodo()}
            mostrarTrocarParaPix={
              podeTrocarMetodo && !formaPagamento.trocaMetodoAgendadaPara
            }
            onTrocarParaPix={() => void trocarParaPix()}
            trocandoParaPix={trocandoParaPix}
          />
        )
      ) : null}
    </div>
  );
}

/** Meu Plano — um componente por modo de apresentação. */
export function AbaPlano(props: AbaPlanoProps) {
  const { apresentacao } = props;

  switch (apresentacao.modo) {
    case "tentativa_em_curso":
      return (
        <PlanoModoTentativaEmCurso
          apresentacao={apresentacao}
          timelinePagamento={props.timelinePagamento}
          onIrParaInicio={props.onIrParaInicio}
        />
      );
    case "plano_ativo":
      return (
        <PlanoModoPlanoAtivo
          account={props.account}
          assinatura={props.assinatura}
          plano={props.plano}
          limiteUnidades={props.limiteUnidades}
          valorMensal={props.valorMensal}
          historicoCobranças={props.historicoCobranças}
          formaPagamento={props.formaPagamento}
          metodoPagamento={props.metodoPagamento}
          pacotesElegivel={props.pacotesElegivel}
          onIrParaPacotes={props.onIrParaPacotes}
        />
      );
    case "trial":
      return <PlanoModoTrial apresentacao={apresentacao} />;
    case "cancelado_com_acesso":
      return <PlanoModoCanceladoComAcesso apresentacao={apresentacao} />;
    case "tentativa_falhou_com_acesso":
      return <PlanoModoTentativaFalhou apresentacao={apresentacao} />;
    case "sem_plano":
      return <PlanoModoSemPlano />;
  }
}
