"use client";

import { PremiumPageCard } from "@/components/ui/premium-card";
import { cn } from "@/lib/cn";
import {
  ensureMpSecurityScript,
  getMpDeviceSessionId,
} from "@/lib/mp-device";
import { rotuloBandeiraMp } from "@/lib/mp-labels";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type MercadoPagoBricksFormData = Record<string, unknown>;

type BrickController = {
  submit?: () => Promise<void>;
  unmount?: () => void;
};

type MercadoPagoBricksFactory = {
  bricks: () => {
    create: (
      brick: string,
      container: string,
      settings: Record<string, unknown>,
    ) => Promise<BrickController>;
  };
};

function getMercadoPagoCtor():
  | (new (
      publicKey: string,
      options?: { locale?: string },
    ) => MercadoPagoBricksFactory)
  | undefined {
  return (
    window as Window & {
      MercadoPago?: new (
        publicKey: string,
        options?: { locale?: string },
      ) => MercadoPagoBricksFactory;
    }
  ).MercadoPago;
}

function getBrickTheme() {
  return document.documentElement.getAttribute("data-site-theme") === "dark"
    ? "dark"
    : "default";
}

function loadMercadoPagoSdk(): Promise<void> {
  if (getMercadoPagoCtor()) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.mercadopago.com/js/v2"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("MP SDK")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("MP SDK"));
    document.head.appendChild(script);
  });
}

type FormaPagamentoCartaoProps = {
  mpPublicKey: string;
  accountEmail: string;
  /** Valor só para montar o Brick — NÃO cobramos neste fluxo. */
  valorReferencia: number;
  cardLastFour: string | null;
  cardBrand: string | null;
  temCartaoSalvo: boolean;
  temRecorrencia: boolean;
  proximaCobranca: string | null;
  /** Cobrança em recycling / recusa com retentativa do MP. */
  alertaCobranca?: "retry" | "recusado" | null;
  /** Usa /api/dashboard/metodo/trocar (Pix→cartão) em vez de só atualizar cartão. */
  trocaDeMetodo?: boolean;
  onTrocaMetodoConcluida?: () => void;
  mostrarTrocarParaPix?: boolean;
  onTrocarParaPix?: () => void;
  trocandoParaPix?: boolean;
  /** Troca agendada para a renovação. */
  trocaMetodoAgendadaPara?: "CARTAO" | "PIX" | "BOLETO" | null;
  onCancelarTrocaMetodo?: () => void;
};

function formatarDataBr(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function FormaPagamentoCartao({
  mpPublicKey,
  accountEmail,
  valorReferencia,
  cardLastFour: cardLastFourInicial,
  cardBrand: cardBrandInicial,
  temCartaoSalvo,
  temRecorrencia,
  proximaCobranca,
  alertaCobranca: _alertaCobranca = null,
  trocaDeMetodo = false,
  onTrocaMetodoConcluida,
  mostrarTrocarParaPix = false,
  onTrocarParaPix,
  trocandoParaPix = false,
  trocaMetodoAgendadaPara = null,
  onCancelarTrocaMetodo,
}: FormaPagamentoCartaoProps) {
  const [cardLastFour, setCardLastFour] = useState(cardLastFourInicial);
  const [cardBrand, setCardBrand] = useState(cardBrandInicial);
  const [temCartao, setTemCartao] = useState(
    temCartaoSalvo || Boolean(cardLastFourInicial),
  );
  const [recorrenciaAtiva, setRecorrenciaAtiva] = useState(temRecorrencia);
  const [proxima, setProxima] = useState(proximaCobranca);
  const [trocando, setTrocando] = useState(trocaDeMetodo);
  const [bricksCarregado, setBricksCarregado] = useState(false);
  const [brickTimeout, setBrickTimeout] = useState(false);
  const [brickReloadKey, setBrickReloadKey] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [verificando, setVerificando] = useState(false);
  const controllerRef = useRef<BrickController | null>(null);
  const bricksIniciado = useRef(false);
  const bricksProntoRef = useRef(false);
  const submitLock = useRef(false);

  useEffect(() => {
    ensureMpSecurityScript();
  }, []);

  useEffect(() => {
    if (!trocando) {
      bricksIniciado.current = false;
      submitLock.current = false;
      setBricksCarregado(false);
      setBrickTimeout(false);
      try {
        controllerRef.current?.unmount?.();
      } catch {
        // ignore
      }
      controllerRef.current = null;
      return;
    }

    let cancelled = false;
    setBricksCarregado(false);
    setBrickTimeout(false);
    bricksIniciado.current = false;
    bricksProntoRef.current = false;

    // Fallback: no painel o Brick nem sempre emite onReady (regressão 8648c63).
    // Após 5s, habilita o botão mesmo assim e registra log estruturado.
    const readyFallbackId = window.setTimeout(() => {
      if (cancelled || bricksProntoRef.current) return;
      bricksProntoRef.current = true;
      setBricksCarregado(true);
      setBrickTimeout(false);
      console.warn(
        JSON.stringify({
          event: "mp_brick_onready_fallback",
          context: "forma-pagamento-cartao",
          afterMs: 5000,
          trocaDeMetodo,
          reason: "onReady_nao_emitido",
        }),
      );
    }, 5_000);

    // Timeout duro: se nem o container montou, oferece Recarregar.
    const timeoutId = window.setTimeout(() => {
      if (cancelled || controllerRef.current) return;
      setBrickTimeout(true);
      toast.error(
        "O formulário seguro demorou para carregar. Tente recarregar.",
      );
    }, 15_000);

    async function montar() {
      try {
        ensureMpSecurityScript();
        await loadMercadoPagoSdk();
      } catch {
        toast.error("Não foi possível carregar o formulário do cartão.");
        return;
      }

      if (cancelled || !getMercadoPagoCtor() || bricksIniciado.current) return;
      bricksIniciado.current = true;

      const container = document.getElementById("mp-cartao-dashboard");
      if (container) container.innerHTML = "";

      const MercadoPago = getMercadoPagoCtor();
      if (!MercadoPago) return;
      const mp = new MercadoPago(mpPublicKey, { locale: "pt-BR" });
      const amount = Math.max(1, Number(valorReferencia) || 1);

      const controller = await mp.bricks().create(
        "cardPayment",
        "mp-cartao-dashboard",
        {
          initialization: {
            amount,
            payer: { email: accountEmail },
          },
          customization: {
            visual: {
              style: { theme: getBrickTheme() },
              hidePaymentButton: true,
            },
          },
          callbacks: {
            onReady: () => {
              if (!cancelled) {
                bricksProntoRef.current = true;
                setBricksCarregado(true);
                setBrickTimeout(false);
              }
            },
            onSubmit: async (formData: MercadoPagoBricksFormData) => {
              if (submitLock.current) {
                toast.error(
                  "Já estamos salvando o cartão. Aguarde — envios repetidos podem ser recusados.",
                );
                throw new Error("double_submit");
              }
              submitLock.current = true;
              setSalvando(true);
              try {
                const res = await fetch(
                  trocaDeMetodo
                    ? "/api/dashboard/metodo/trocar"
                    : "/api/dashboard/cartao/atualizar",
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...(trocaDeMetodo ? { para: "cartao" } : {}),
                      formData,
                      deviceSessionId: getMpDeviceSessionId(),
                    }),
                  },
                );
                const data = (await res.json()) as {
                  ok?: boolean;
                  error?: string;
                  cardLastFour?: string | null;
                  cardBrand?: string | null;
                  preapprovalId?: string;
                  nextPaymentDate?: string;
                  message?: string;
                };

                if (!res.ok || !data.ok) {
                  submitLock.current = false;
                  toast.error(data.error ?? "Não foi possível salvar o cartão.");
                  throw new Error(data.error ?? "save_failed");
                }

                setCardLastFour(data.cardLastFour ?? null);
                setCardBrand(data.cardBrand ?? null);
                setTemCartao(true);
                if (data.preapprovalId) setRecorrenciaAtiva(true);
                if (data.nextPaymentDate) setProxima(data.nextPaymentDate);
                setTrocando(false);
                toast.success(
                  data.message?.trim() ||
                    (trocaDeMetodo
                      ? "Método alterado para cartão. Nenhuma cobrança foi feita agora."
                      : "Cartão salvo. Nenhuma cobrança foi feita agora — a próxima renovação usará este cartão."),
                );
                onTrocaMetodoConcluida?.();
              } catch (err) {
                if (err instanceof Error && err.message === "double_submit") {
                  throw err;
                }
                submitLock.current = false;
                if (
                  err instanceof Error &&
                  err.message !== "save_failed" &&
                  !String(err.message).includes("Não foi")
                ) {
                  toast.error("Erro ao salvar o cartão. Tente de novo.");
                }
                throw err;
              } finally {
                setSalvando(false);
              }
            },
            onError: (error: unknown) => {
              console.error("MP Card Brick error:", error);
            },
          },
        },
      );

      if (cancelled) {
        try {
          controller.unmount?.();
        } catch {
          // ignore
        }
        return;
      }
      controllerRef.current = controller;
    }

    void montar();

    return () => {
      cancelled = true;
      window.clearTimeout(readyFallbackId);
      window.clearTimeout(timeoutId);
      bricksIniciado.current = false;
      try {
        controllerRef.current?.unmount?.();
      } catch {
        // ignore
      }
      controllerRef.current = null;
    };
  }, [
    trocando,
    brickReloadKey,
    mpPublicKey,
    accountEmail,
    valorReferencia,
    trocaDeMetodo,
    onTrocaMetodoConcluida,
  ]);

  async function confirmarCadastro() {
    if (salvando || submitLock.current) {
      toast.error("Já estamos salvando o cartão. Aguarde.");
      return;
    }
    if (!controllerRef.current?.submit) {
      toast.error("Carregando formulário seguro…");
      return;
    }
    try {
      await controllerRef.current.submit();
    } catch {
      // erros já tratados no onSubmit / toast
    }
  }

  async function verificar() {
    setVerificando(true);
    try {
      const res = await fetch("/api/dashboard/cartao/verificar", {
        method: "POST",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Verificação falhou.");
        return;
      }
      toast.success("Cartão verificado com sucesso — pronto para cobranças.");
    } catch {
      toast.error("Erro ao verificar o cartão.");
    } finally {
      setVerificando(false);
    }
  }

  const bandeira = rotuloBandeiraMp(cardBrand);
  const mascarado = cardLastFour
    ? `${bandeira} ·•••• ${cardLastFour}`
    : null;

  return (
    <PremiumPageCard context="servicos" id="forma-pagamento">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-base font-semibold text-[var(--ink)]">
            Forma de pagamento
          </p>
          <p className="mt-1 text-base text-[var(--slate)]">
            Cartão para as renovações mensais. Trocar não gera cobrança agora.
          </p>
        </div>
        {trocaMetodoAgendadaPara === "PIX" ? null : recorrenciaAtiva ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[15px] font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
            Renovação automática
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-[15px] font-semibold text-amber-800">
            Cadastre o cartão para ativar a renovação
          </span>
        )}
      </div>

      {trocaMetodoAgendadaPara === "PIX" ? (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--signal)_6%,var(--card))] px-4 py-3 text-base leading-relaxed text-[var(--ink)]"
        >
          <p className="font-medium text-[var(--ink)]">
            {formatarDataBr(proxima)
              ? `Na próxima cobrança (${formatarDataBr(proxima)}), o pagamento será via Pix. Enquanto isso, seu plano segue ativo.`
              : "Na próxima cobrança, o pagamento será via Pix. Enquanto isso, seu plano segue ativo."}
          </p>
          {onCancelarTrocaMetodo ? (
            <button
              type="button"
              onClick={onCancelarTrocaMetodo}
              className="mt-2 text-base font-semibold text-[var(--signal)] underline-offset-2 hover:underline"
            >
              Cancelar troca
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 rounded-2xl border border-border bg-background p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--signal)_10%,transparent)]">
            <CreditCard className="h-6 w-6 text-[var(--signal)]" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            {mascarado ? (
              <>
                <p className="text-lg font-bold text-[var(--ink)]">{mascarado}</p>
                <p className="mt-1 text-base text-[var(--slate)]">
                  {proxima
                    ? `Próxima cobrança em ${new Date(proxima).toLocaleDateString("pt-BR")}`
                    : "Cartão cadastrado para renovação"}
                </p>
              </>
            ) : (
              <>
                <p className="text-lg font-bold text-[var(--ink)]">
                  Nenhum cartão cadastrado
                </p>
                <p className="mt-1 text-base text-[var(--slate)]">
                  Cadastre um cartão para manter a assinatura renovando
                  automaticamente.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => setTrocando((v) => !v)}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-[var(--radius)] px-5 py-3 text-base font-semibold transition-colors",
              trocando
                ? "border border-[var(--line)] text-[var(--slate)] hover:border-[var(--signal)] hover:text-[var(--ink)]"
                : "bg-[var(--signal)] text-white hover:brightness-95",
            )}
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            {trocando
              ? "Cancelar"
              : temCartao
                ? "Trocar cartão"
                : "Cadastrar cartão"}
          </button>

          {temCartao ? (
            <button
              type="button"
              disabled={verificando || trocando}
              onClick={() => void verificar()}
              className="inline-flex items-center justify-center gap-2 rounded-[var(--radius)] border border-[var(--line)] px-5 py-3 text-base font-semibold text-[var(--slate)] transition-colors hover:border-[var(--signal)] hover:text-[var(--ink)] disabled:opacity-50"
            >
              {verificando ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden />
              )}
              {verificando ? "Verificando…" : "Verificar cartão"}
            </button>
          ) : null}

          {mostrarTrocarParaPix && onTrocarParaPix ? (
            <button
              type="button"
              disabled={trocando || trocandoParaPix}
              onClick={onTrocarParaPix}
              className="inline-flex items-center justify-center gap-2 rounded-[var(--radius)] border border-[var(--line)] px-5 py-3 text-base font-semibold text-[var(--slate)] transition-colors hover:border-[var(--luz-servico)] hover:text-[var(--ink)] disabled:opacity-50"
            >
              {trocandoParaPix ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : null}
              {trocandoParaPix ? "Agendando…" : "Trocar para Pix"}
            </button>
          ) : null}
        </div>
      </div>

      {trocando ? (
        <div className="mt-5 overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--signal)_20%,transparent)] bg-[var(--signal)]/5 p-4 sm:p-5">
          <p className="mb-3 text-base font-medium text-[var(--ink)]">
            Digite o novo cartão.{" "}
            <span className="font-normal text-[var(--slate)]">
              Nada será cobrado agora — só cadastramos para a próxima renovação.
            </span>
          </p>
          <div className="relative min-h-[180px]">
            {!bricksCarregado && !brickTimeout ? (
              <div
                className="absolute inset-0 z-10 space-y-3 rounded-xl bg-[var(--surface)]/80 p-3"
                aria-busy="true"
                aria-label="Carregando formulário seguro"
              >
                <div className="h-10 animate-pulse rounded-lg bg-border/40 motion-reduce:animate-none" />
                <div className="h-10 animate-pulse rounded-lg bg-border/40 motion-reduce:animate-none" />
                <div className="h-10 w-2/3 animate-pulse rounded-lg bg-border/30 motion-reduce:animate-none" />
                <p className="pt-1 text-center text-base text-[var(--slate)]">
                  Carregando formulário seguro…
                </p>
              </div>
            ) : null}
            {brickTimeout && !bricksCarregado ? (
              <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background p-6 text-center">
                <p className="text-base text-[var(--slate)]">
                  Não foi possível carregar o formulário seguro.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBrickTimeout(false);
                    setBricksCarregado(false);
                    setBrickReloadKey((k) => k + 1);
                  }}
                  className="inline-flex items-center gap-2 rounded-[var(--radius)] border border-[var(--line)] px-4 py-2 text-base font-semibold text-[var(--ink)] hover:border-[var(--signal)]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  Recarregar
                </button>
              </div>
            ) : (
              <div id="mp-cartao-dashboard" className="min-h-[180px]" />
            )}
          </div>
          <button
            type="button"
            disabled={!bricksCarregado || salvando || brickTimeout}
            title={
              bricksCarregado && !brickTimeout
                ? "Formulário pronto"
                : !bricksCarregado && !brickTimeout
                  ? "Carregando formulário seguro…"
                  : undefined
            }
            onClick={() => void confirmarCadastro()}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--signal)] px-5 py-3.5 text-base font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {salvando ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <ShieldCheck className="h-4 w-4" aria-hidden />
            )}
            {salvando ? "Salvando…" : "Salvar cartão sem cobrar"}
          </button>
        </div>
      ) : null}
    </PremiumPageCard>
  );
}
