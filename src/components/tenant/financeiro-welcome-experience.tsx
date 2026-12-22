"use client";

import { desbloquearFinanceiro } from "@/actions/tenant/financeiro";
import type { FinanceiroWelcomeState } from "@/lib/financeiro-welcome-config";
import { cn } from "@/lib/cn";
import { ArrowRight, DollarSign, Sparkles, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { toast } from "sonner";

type FinanceiroWelcomeExperienceProps = {
  state: Extract<FinanceiroWelcomeState, "bloqueado" | "transicao">;
  tenantSlug: string;
};

export function FinanceiroWelcomeExperience({
  state,
  tenantSlug,
}: FinanceiroWelcomeExperienceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const bloqueado = state === "bloqueado";

  const handleVerFinanceiro = useCallback(() => {
    startTransition(async () => {
      const result = await desbloquearFinanceiro(tenantSlug);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }, [router, tenantSlug]);

  return (
    <div
      className="servicos-welcome financeiro-welcome"
      data-accent-context="financeiro"
    >
      <div className="servicos-welcome__atmosphere" aria-hidden>
        <div className="servicos-welcome__orb servicos-welcome__orb--a" />
        <div className="servicos-welcome__orb servicos-welcome__orb--b" />
        <div className="servicos-welcome__orb servicos-welcome__orb--c" />
        <div className="servicos-welcome__sheen" />
      </div>

      <div className="servicos-welcome__content">
        <header className="servicos-welcome__hero" data-reveal>
          <p className="servicos-welcome__eyebrow">Financeiro</p>
          <h1 className="servicos-welcome__headline font-display">
            {bloqueado
              ? "Seu financeiro ativa com a primeira receita"
              : "Parabéns, você gerou sua primeira receita"}
          </h1>
          <p className="servicos-welcome__subheadline">
            {bloqueado
              ? "O módulo Financeiro será liberado automaticamente quando entrar a primeira receita na unidade — vinda de um atendimento concluído, venda de produto ou venda de plano."
              : "Vamos analisar com calma."}
          </p>
        </header>

        <section
          className="financeiro-welcome__preview"
          aria-label="Prévia do módulo financeiro"
          data-reveal
          data-reveal-delay="1"
        >
          <div className="financeiro-welcome__preview-grid">
            <article
              className={cn(
                "financeiro-welcome__preview-card",
                bloqueado && "financeiro-welcome__preview-card--dormant",
              )}
            >
              <TrendingUp className="financeiro-welcome__preview-icon" aria-hidden />
              <h2 className="financeiro-welcome__preview-title">Receita</h2>
              <p className="financeiro-welcome__preview-desc">
                Acompanhe entradas de serviços, produtos e planos.
              </p>
            </article>

            <article
              className={cn(
                "financeiro-welcome__preview-card",
                bloqueado && "financeiro-welcome__preview-card--dormant",
              )}
            >
              <DollarSign className="financeiro-welcome__preview-icon" aria-hidden />
              <h2 className="financeiro-welcome__preview-title">Despesas</h2>
              <p className="financeiro-welcome__preview-desc">
                Controle custos, comissões e contas recorrentes.
              </p>
            </article>

            <article
              className={cn(
                "financeiro-welcome__preview-card",
                bloqueado && "financeiro-welcome__preview-card--dormant",
              )}
            >
              <Sparkles className="financeiro-welcome__preview-icon" aria-hidden />
              <h2 className="financeiro-welcome__preview-title">Lucro</h2>
              <p className="financeiro-welcome__preview-desc">
                Veja o resultado líquido e o desempenho por profissional.
              </p>
            </article>
          </div>
        </section>

        {!bloqueado ? (
          <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="2">
            <button
              type="button"
              className="servicos-welcome__cta servicos-welcome__cta--operacional"
              onClick={handleVerFinanceiro}
              disabled={isPending}
            >
              <span>{isPending ? "Abrindo…" : "Ver meu financeiro"}</span>
              <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
