"use client";

import { PainelWeatherIcon } from "@/components/tenant/painel-weather-icon";
import type { PainelClima } from "@/lib/painel-clima";
import { isDiaPorHorarioLocal } from "@/lib/painel-greeting";
import { CloudOff, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type ComercialDashboardClimaProps = {
  clima: PainelClima;
  configuracoesHref: string;
};

/**
 * Card de clima do dashboard Comercial.
 * Mesmo layout do painel do cliente (`DashboardClimaPanel` em aba-inicio.tsx),
 * mas o CTA de "Configurar localização" aponta para `/comercial/configuracoes?tab=perfil`.
 */
export function ComercialDashboardClima({
  clima,
  configuracoesHref,
}: ComercialDashboardClimaProps) {
  const [isDay, setIsDay] = useState(() => isDiaPorHorarioLocal());

  useEffect(() => {
    setIsDay(isDiaPorHorarioLocal());
    const id = window.setInterval(
      () => setIsDay(isDiaPorHorarioLocal()),
      60_000,
    );
    return () => window.clearInterval(id);
  }, []);

  if (clima.kind === "unconfigured") {
    return (
      <div className="dashboard-welcome-clima flex h-full flex-col justify-center gap-3 p-5">
        <div className="flex items-start gap-3">
          <MapPin
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-servicos)]"
            aria-hidden
          />
          <div className="min-w-0 space-y-3">
            <p className="text-sm leading-relaxed text-muted">
              Informe sua cidade em Configurações para ver o clima local.
            </p>
            <Link
              href={configuracoesHref}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--accent-servicos)]/30 bg-[var(--accent-servicos)]/10 px-3 py-2 text-sm font-semibold text-foreground transition hover:border-[var(--accent-servicos)]/50 hover:bg-[var(--accent-servicos)]/15"
            >
              Configurar localização
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (clima.kind === "unavailable") {
    return (
      <div className="dashboard-welcome-clima flex h-full flex-col items-center justify-center gap-2 p-5 text-center">
        <CloudOff className="h-8 w-8 text-muted/60" aria-hidden />
        <p className="text-sm text-muted">Clima indisponível no momento</p>
      </div>
    );
  }

  return (
    <div
      className="dashboard-welcome-clima flex h-full items-center p-5"
      aria-label={`Clima em ${clima.cidade}: ${clima.temperatura} graus, ${clima.condicao}`}
    >
      <div className="dashboard-welcome-clima__row flex w-full items-center gap-4">
        <div className="dashboard-welcome-clima__icon shrink-0" aria-hidden>
          <PainelWeatherIcon
            weatherCode={clima.weatherCode}
            isDay={isDay}
            className="h-14 w-14 sm:h-16 sm:w-16"
          />
        </div>
        <div className="dashboard-welcome-clima__meta min-w-0">
          <p className="dashboard-welcome-clima__temp font-display font-bold tabular-nums text-foreground">
            {clima.temperatura}°
          </p>
          <p className="dashboard-welcome-clima__condicao mt-0.5 text-sm font-semibold leading-snug text-foreground">
            {clima.condicao}
          </p>
          <p className="dashboard-welcome-clima__local mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
            <span className="truncate">{clima.cidade}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
