"use client";

import { CheckoutPixPanel } from "@/components/checkout/checkout-pix-panel";
import { CheckoutSucessoCard } from "@/components/checkout/checkout-sucesso-card";
import { PremiumPageCard } from "@/components/ui/premium-card";
import { formatarMoeda } from "@/lib/format";
import { ensureMpSecurityScript, getMpDeviceSessionId } from "@/lib/mp-device";
import type { PixQrData } from "@/lib/mp-pix";
import { CreditCard, Loader2, QrCode, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type MercadoPagoBricksFormData = Record<string, unknown>;

declare global {
  interface Window {
    MercadoPago?: new (
      publicKey: string,
      options?: { locale?: string },
    ) => {
      bricks: () => {
        create: (
          brick: string,
          container: string,
          settings: Record<string, unknown>,
        ) => Promise<{ unmount?: () => void } | unknown>;
      };
    };
  }
}

function getBrickTheme() {
  return "default";
}

function loadMercadoPagoSdk(): Promise<void> {
  if (window.MercadoPago) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.mercadopago.com/js/v2"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("MP SDK failed")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("MP SDK failed"));
    document.head.appendChild(script);
  });
}

type Props = {
  slug: string;
  nome: string;
  valor: number;
  accountEmail: string;
  accountCpf: string | null;
  mpPublicKey: string;
  /** Compra feita pela Central: o "pronto" leva para Seus projetos. */
  daCentral?: boolean;
};

export function CheckoutFerramentaShell({
  slug,
  nome,
  valor,
  accountEmail,
  accountCpf,
  mpPublicKey,
  daCentral = false,
}: Props) {
  const submitLock = useRef(false);
  const metodoRef = useRef<"cartao" | "pix" | null>(null);
  const cardBrickController = useRef<{ unmount?: () => void } | null>(null);

  const [metodo, setMetodo] = useState<"cartao" | "pix" | null>(null);
  const [bricksCarregado, setBricksCarregado] = useState(false);
  const [pixData, setPixData] = useState<PixQrData | null>(null);
  const [gerandoPix, setGerandoPix] = useState(false);
  const [compraId, setCompraId] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState(false);

  metodoRef.current = metodo;

  useEffect(() => {
    ensureMpSecurityScript();
  }, []);

  useEffect(() => {
    if (metodo !== "cartao") return;
    let cancelled = false;

    async function montar() {
      try {
        await loadMercadoPagoSdk();
      } catch {
        toast.error("Erro ao carregar Mercado Pago.");
        return;
      }
      if (cancelled || !window.MercadoPago) return;
      try {
        cardBrickController.current?.unmount?.();
      } catch {
        /* ignore */
      }
      const container = document.getElementById("mp-card-bricks-ferramenta");
      if (container) container.innerHTML = "";
      setBricksCarregado(false);
      const mp = new window.MercadoPago(mpPublicKey, { locale: "pt-BR" });
      try {
        const controller = await mp.bricks().create(
          "cardPayment",
          "mp-card-bricks-ferramenta",
          {
            initialization: {
              amount: valor,
              payer: { email: accountEmail },
            },
            customization: { visual: { style: { theme: getBrickTheme() } } },
            callbacks: {
              onReady: () => {
                if (!cancelled) setBricksCarregado(true);
              },
              onSubmit: async (formData: MercadoPagoBricksFormData) => {
                if (metodoRef.current !== "cartao") throw new Error("metodo_invalido");
                if (submitLock.current) throw new Error("double_submit");
                submitLock.current = true;
                try {
                  const res = await fetch("/api/checkout/ferramenta", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      slug,
                      metodo: "CARTAO",
                      formData,
                      deviceSessionId: getMpDeviceSessionId(),
                    }),
                  });
                  const result = (await res.json()) as {
                    error?: string;
                    status?: string;
                    compraId?: string;
                  };
                  if (!res.ok || result.status === "CANCELADO") {
                    submitLock.current = false;
                    toast.error(result.error ?? "Pagamento recusado.");
                    return;
                  }
                  if (result.compraId) setCompraId(result.compraId);
                  if (result.status === "PAGO") {
                    setSucesso(true);
                    toast.success("Pagamento confirmado.");
                    return;
                  }
                  toast.message("Estamos confirmando o pagamento.");
                } finally {
                  submitLock.current = false;
                }
              },
              onError: () => {
                toast.error("Erro no formulário do cartão.");
              },
            },
          },
        );
        cardBrickController.current = controller as { unmount?: () => void };
      } catch {
        toast.error("Não foi possível montar o cartão.");
      }
    }

    void montar();
    return () => {
      cancelled = true;
    };
  }, [accountEmail, mpPublicKey, slug, valor, metodo]);

  useEffect(() => {
    if (!compraId || sucesso) return;
    const id = window.setInterval(async () => {
      const res = await fetch(`/api/checkout/ferramenta/status?compraId=${compraId}`);
      const data = (await res.json()) as { status?: string };
      if (data.status === "PAGO") {
        setSucesso(true);
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, [compraId, sucesso]);

  async function gerarPix(cpf: string) {
    setGerandoPix(true);
    try {
      const res = await fetch("/api/checkout/ferramenta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          metodo: "PIX",
          cpf,
          deviceSessionId: getMpDeviceSessionId(),
        }),
      });
      const result = (await res.json()) as {
        error?: string;
        status?: string;
        compraId?: string;
        pix?: PixQrData | null;
      };
      if (!res.ok) {
        toast.error(result.error ?? "Não foi possível gerar o Pix.");
        return;
      }
      if (result.compraId) setCompraId(result.compraId);
      if (result.status === "PAGO") {
        setSucesso(true);
        return;
      }
      setPixData(result.pix ?? null);
    } finally {
      setGerandoPix(false);
    }
  }

  if (sucesso) {
    return (
      <CheckoutSucessoCard
        planoNome={nome}
        proximaCobranca={null}
        titulo="Compra confirmada"
        subtitulo={daCentral ? `${nome} já está em Seus projetos, com o download e as atualizações.` : `${nome} já está no seu painel. Baixe em Minhas ferramentas.`}
        ctaHref="/conta/ferramentas"
        ctaLabel={daCentral ? "Abrir Seus projetos" : "Abrir minhas ferramentas"}
      />
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_340px]">
      <PremiumPageCard context="financeiro" className="p-5 sm:p-6">
        <h1 className="font-display text-2xl font-bold text-foreground">{nome}</h1>
        <p className="mt-1 text-[18px] font-semibold text-[#1F5C3F]">
          {formatarMoeda(valor)}
        </p>
        <p className="mt-2 text-[15px] text-muted">Pagamento único. Sem recorrência.</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMetodo("pix")}
            className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border text-[16px] font-semibold ${
              metodo === "pix"
                ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                : "border-border text-foreground"
            }`}
          >
            <QrCode className="size-5" aria-hidden />
            Pix
          </button>
          <button
            type="button"
            onClick={() => setMetodo("cartao")}
            className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border text-[16px] font-semibold ${
              metodo === "cartao"
                ? "border-[#1F5C3F] bg-[#1F5C3F]/10 text-[#1F5C3F]"
                : "border-border text-foreground"
            }`}
          >
            <CreditCard className="size-5" aria-hidden />
            Cartão
          </button>
        </div>

        {metodo === "pix" ? (
          <div className="mt-6">
            <CheckoutPixPanel
              accountEmail={accountEmail}
              accountCpf={accountCpf}
              gerando={gerandoPix}
              pix={pixData}
              onGerarPix={gerarPix}
            />
          </div>
        ) : null}

        {metodo === "cartao" ? (
          <div className="mt-6">
            {!bricksCarregado ? (
              <p className="flex items-center gap-2 text-[15px] text-muted">
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Carregando cartão…
              </p>
            ) : null}
            <div id="mp-card-bricks-ferramenta" />
          </div>
        ) : null}
      </PremiumPageCard>

      <PremiumPageCard context="financeiro" className="h-fit p-5">
        <p className="flex items-center gap-2 text-[15px] font-medium text-foreground">
          <ShieldCheck className="size-5 text-[#1F5C3F]" aria-hidden />
          Pagamento seguro
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          O download só é liberado depois da confirmação do Mercado Pago.
        </p>
      </PremiumPageCard>
    </div>
  );
}
