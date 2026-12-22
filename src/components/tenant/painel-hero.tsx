"use client";

import { PainelWeatherIcon } from "@/components/tenant/painel-weather-icon";
import {
  getSaudacaoPorHorario,
  isDiaPorHorarioLocal,
} from "@/lib/painel-greeting";
import type { PainelClima } from "@/lib/painel-clima";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { CloudOff, MapPin } from "lucide-react";
import { useEffect, useState } from "react";

type PainelHeroProps = {
  accountNome: string;
  quote: string;
  clima: PainelClima;
  nicho?: string | null;
};

function PainelClimaCard({
  clima,
  isDay,
  nicho,
}: {
  clima: PainelClima;
  isDay: boolean;
  nicho?: string | null;
}) {
  if (clima.kind === "unconfigured") {
    const v = vocabDe(nicho);
    return (
      <div className="painel-clima-card flex h-full flex-col justify-center gap-3 p-5 sm:p-6">
        <div className="flex items-center gap-3 text-aco">
          <MapPin className="h-6 w-6 shrink-0 text-mineral" aria-hidden />
          <p className="text-base leading-relaxed">
            Configure o endereço {v.negocioPrep} em Configurações para ver o clima
            local.
          </p>
        </div>
      </div>
    );
  }

  if (clima.kind === "unavailable") {
    return (
      <div className="painel-clima-card flex h-full flex-col items-center justify-center gap-3 p-5 text-center sm:p-6">
        <CloudOff className="h-10 w-10 text-aco/50" aria-hidden />
        <p className="text-base text-aco">Clima indisponível no momento</p>
      </div>
    );
  }

  return (
    <div
      className="painel-clima-card flex h-full items-center p-5 sm:p-6"
      aria-label={`Clima em ${clima.cidade}: ${clima.temperatura} graus, ${clima.condicao}`}
    >
      <div className="flex w-full items-center gap-4">
        <div className="painel-clima-card__icon shrink-0">
          <PainelWeatherIcon
            weatherCode={clima.weatherCode}
            isDay={isDay}
            className="h-12 w-12 sm:h-14 sm:w-14"
          />
        </div>
        <div className="min-w-0">
          <p className="painel-espelho-rotulo">Agora</p>
          <p className="painel-clima-temp mt-1 font-display font-bold tabular-nums text-concreto">
            {clima.temperatura}°
          </p>
          <p className="mt-0.5 text-sm font-semibold leading-snug text-concreto">
            {clima.condicao}
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-aco">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-mineral" aria-hidden />
            <span className="truncate">{clima.cidade}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export function PainelHero({ accountNome, quote, clima, nicho }: PainelHeroProps) {
  const [saudacao, setSaudacao] = useState(() => getSaudacaoPorHorario());
  const [isDay, setIsDay] = useState(() => isDiaPorHorarioLocal());

  useEffect(() => {
    function syncHorarioLocal() {
      setSaudacao(getSaudacaoPorHorario());
      setIsDay(isDiaPorHorarioLocal());
    }

    syncHorarioLocal();
    const intervalId = window.setInterval(syncHorarioLocal, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <section className="painel-hero overflow-hidden">
      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,20rem)] lg:items-stretch lg:gap-8 lg:p-8">
        <div className="flex min-w-0 flex-col justify-center">
          <p className="painel-secao-eyebrow">{saudacao}</p>
          <h1 className="painel-hero-nome mt-2">{accountNome}</h1>
          <p className="mt-2 text-sm text-aco sm:text-base">
            Seu painel de controle, em tempo real.
          </p>
          <blockquote className="painel-hero-quote mt-5">{quote}</blockquote>
        </div>

        <PainelClimaCard clima={clima} isDay={isDay} nicho={nicho} />
      </div>
    </section>
  );
}
