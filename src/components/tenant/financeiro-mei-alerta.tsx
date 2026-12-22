"use client";

import type { AlertaMEI } from "@/actions/tenant/financeiro";
import styles from "@/components/tenant/financeiro.module.css";
import { formatarMoeda } from "@/lib/format";
import { cn } from "@/lib/cn";
import { getFinanceiroStripeStyle } from "@/lib/financeiro-stripe-visual";
import { AlertOctagon, AlertTriangle } from "lucide-react";
import Link from "next/link";

type FinanceiroMeiAlertaProps = {
  alerta: AlertaMEI;
};

const MIGRACAO_SIMPLES_URL =
  "https://www.gov.br/empresas-e-negocios/pt-br/empreendedor/perguntas-frequentes/mei/como-sair-do-mei";

export function FinanceiroMeiAlerta({ alerta }: FinanceiroMeiAlertaProps) {
  if (!alerta.ativo || alerta.status === undefined) {
    return null;
  }

  const percentual = Math.min(alerta.percentual ?? 0, 100);
  const receita = alerta.receitaAnoAtual ?? 0;
  const limite = alerta.limiteAnual ?? 81_000;

  if (alerta.status === "ok") {
    return (
      <div
        className={cn(styles.stripeCard, styles.meiAlertaCard, styles.meiAlertaOk)}
        style={getFinanceiroStripeStyle("receita")}
        role="status"
      >
        <p className="text-sm font-medium text-foreground">
          MEI — {formatarMoeda(receita)} de {formatarMoeda(limite)} utilizados (
          {percentual.toFixed(1)}%)
        </p>
        <div className={styles.progressBar}>
          <div
            className={cn(styles.progressFill, styles.meiProgressOk)}
            style={{ width: `${percentual}%` }}
          />
        </div>
      </div>
    );
  }

  if (alerta.status === "atencao") {
    return (
      <div
        className={cn(styles.stripeCard, styles.meiAlertaCard, styles.meiAlertaAtencao)}
        style={getFinanceiroStripeStyle("atencao")}
        role="status"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-foreground">
              Atenção: você utilizou {percentual.toFixed(1)}% do limite MEI anual
            </p>
            {alerta.mesEstimadoLimite ? (
              <p className="text-sm text-aco">
                No ritmo atual, você atinge o limite em {alerta.mesEstimadoLimite}
              </p>
            ) : null}
            <div className={styles.progressBar}>
              <div
                className={cn(styles.progressFill, styles.meiProgressAtencao)}
                style={{ width: `${percentual}%` }}
              />
            </div>
            <Link
              href={MIGRACAO_SIMPLES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-sm font-medium underline underline-offset-2"
            >
              Saiba mais sobre migração para Simples Nacional
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(styles.stripeCard, styles.meiAlertaCard, styles.meiAlertaCritico)}
      style={getFinanceiroStripeStyle("despesa")}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="space-y-2">
          <p className="text-sm font-semibold text-foreground">
            Crítico: {percentual.toFixed(1)}% do limite MEI atingido
          </p>
          <p className="text-sm text-aco">
            Consulte seu contador sobre migração urgente
          </p>
          <div className={styles.progressBar}>
            <div
              className={cn(
                styles.progressFill,
                styles.meiProgressCritico,
                styles.meiProgressPulsing,
              )}
              style={{ width: `${percentual}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
