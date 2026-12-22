type WeatherIconProps = {
  weatherCode: number;
  /** Dia (sol) vs noite (lua). Preferir horário local, não o `is_day` cacheado da API. */
  isDay?: boolean;
  className?: string;
};

/**
 * Ícones usam `currentColor` para herdar a cor do container
 * (evita `text-mineral` quase branco no modo claro).
 * Variação dia/noite via `isDay` (sol ↔ lua, etc.).
 */
export function PainelWeatherIcon({
  weatherCode,
  isDay = true,
  className = "h-8 w-8",
}: WeatherIconProps) {
  // Céu limpo / principalmente limpo
  if (weatherCode === 0 || weatherCode === 1) {
    if (!isDay) {
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
          <path
            d="M18 14.2A6.8 6.8 0 0 1 8.6 5.6 7.8 7.8 0 1 0 18 14.2z"
            fill="currentColor"
          />
          <circle cx="14.2" cy="11.2" r="0.9" fill="currentColor" opacity="0.35" />
          <circle cx="16.4" cy="13.6" r="0.55" fill="currentColor" opacity="0.28" />
          {weatherCode === 1 ? (
            <path
              d="M5.5 19a3.4 3.4 0 1 1 .75-6.7A4.2 4.2 0 0 1 15.8 13a3 3 0 0 1 .45 6H5.5z"
              fill="currentColor"
              opacity="0.4"
            />
          ) : null}
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        <circle cx="12" cy="12" r="4.25" fill="currentColor" />
        <path
          d="M12 1.75v2.35M12 19.9v2.35M3.4 3.4l1.66 1.66M18.94 18.94l1.66 1.66M1.75 12h2.35M19.9 12h2.35M3.4 20.6l1.66-1.66M18.94 5.06l1.66-1.66"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        {weatherCode === 1 ? (
          <path
            d="M5.5 19a3.4 3.4 0 1 1 .75-6.7A4.2 4.2 0 0 1 15.8 13a3 3 0 0 1 .45 6H5.5z"
            fill="currentColor"
            opacity="0.38"
          />
        ) : null}
      </svg>
    );
  }

  // Parcialmente nublado
  if (weatherCode === 2) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        {isDay ? (
          <>
            <circle cx="8.5" cy="8.5" r="3" fill="currentColor" />
            <path
              d="M8.5 3.2v1.2M4.3 4.3l.85.85M3.2 8.5h1.2"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path
            d="M14.5 8A4.4 4.4 0 0 1 9.4 3.2 5.2 5.2 0 1 0 14.5 8z"
            fill="currentColor"
          />
        )}
        <path
          d="M6.5 18.2a4.2 4.2 0 1 1 .92-8.3A5.2 5.2 0 0 1 19.2 10a3.6 3.6 0 0 1 .52 7.2H6.5z"
          fill="currentColor"
          opacity="0.72"
        />
      </svg>
    );
  }

  // Nublado / neblina
  if (weatherCode <= 3 || weatherCode === 45 || weatherCode === 48) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        <path
          d="M6.5 17.5a4.2 4.2 0 1 1 .92-8.3A5.2 5.2 0 0 1 19.2 9.3a3.6 3.6 0 0 1 .52 7.2H6.5z"
          fill="currentColor"
          opacity={isDay ? 1 : 0.88}
        />
        {(weatherCode === 45 || weatherCode === 48) && (
          <path
            d="M5 20.2h12M7 22h9"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.55"
          />
        )}
      </svg>
    );
  }

  // Garoa / chuva
  if (
    (weatherCode >= 51 && weatherCode <= 67) ||
    (weatherCode >= 80 && weatherCode <= 82)
  ) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        <path
          d="M6.5 15.5a4.2 4.2 0 1 1 .92-8.3A5.2 5.2 0 0 1 19.2 7.3a3.6 3.6 0 0 1 .52 7.2H6.5z"
          fill="currentColor"
          opacity={isDay ? 1 : 0.85}
        />
        <path
          d="M8 18l1.1 2.2M12 18l1.1 2.2M16 18l1.1 2.2"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Neve
  if (
    (weatherCode >= 71 && weatherCode <= 77) ||
    (weatherCode >= 85 && weatherCode <= 86)
  ) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        <path
          d="M6.5 15.5a4.2 4.2 0 1 1 .92-8.3A5.2 5.2 0 0 1 19.2 7.3a3.6 3.6 0 0 1 .52 7.2H6.5z"
          fill="currentColor"
          opacity={isDay ? 1 : 0.85}
        />
        <path
          d="M8.5 18.8h.01M12 18.8h.01M15.5 18.8h.01M10 20.8h.01M14 20.8h.01"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // Tempestade
  if (weatherCode >= 95) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        <path
          d="M6.5 15.5a4.2 4.2 0 1 1 .92-8.3A5.2 5.2 0 0 1 19.2 7.3a3.6 3.6 0 0 1 .52 7.2H6.5z"
          fill="currentColor"
          opacity={isDay ? 1 : 0.85}
        />
        <path
          d="M13.2 10.5l-2.4 4.2h3.2l-2.5 4.3"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <path
        d="M6.5 17.5a4.2 4.2 0 1 1 .92-8.3A5.2 5.2 0 0 1 19.2 9.3a3.6 3.6 0 0 1 .52 7.2H6.5z"
        fill="currentColor"
      />
    </svg>
  );
}

export function PainelWeatherIconSmall(props: {
  weatherCode: number;
  isDay?: boolean;
}) {
  return <PainelWeatherIcon {...props} className="h-5 w-5" />;
}
