import { dedupeAsync } from "@/lib/dedupe-async";
import { isDiaPorHorarioLocal } from "@/lib/painel-greeting";

export type PainelLocalizacaoInput = {
  latitude?: number | null;
  longitude?: number | null;
  endereco?: string | null;
  enderecoFormatado?: string | null;
  cidade?: string | null;
  estado?: string | null;
  logradouro?: string | null;
  bairro?: string | null;
  cep?: string | null;
};

export type PainelClima =
  | {
      kind: "loaded";
      temperatura: number;
      weatherCode: number;
      condicao: string;
      cidade: string;
      windSpeed: number;
      /** Dia/noite pelo horário local (America/Sao_Paulo), não pelo cache da API. */
      isDay: boolean;
    }
  | { kind: "unconfigured" }
  | { kind: "unavailable" };

const UF_PARA_ADMIN1: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

type GeocodeResult = {
  latitude: number;
  longitude: number;
  cidade: string;
  admin1?: string | null;
};

const GEOCODING_TTL_MS = 24 * 60 * 60 * 1000;
const FORECAST_TTL_MS = 3 * 60 * 60 * 1000;
const CLIMA_TTL_MS = 3 * 60 * 60 * 1000;

function isDev() {
  return process.env.NODE_ENV === "development";
}

function mensagemErro(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "erro desconhecido";
}

function logClimaErro(mensagem: string) {
  console.error(`[clima] falha ao consultar previsão: ${mensagem}`);
}

function logClimaSucesso(opts: {
  cidade: string;
  estado: string | null;
  temperatura: number;
  condicao: string;
  isDay: boolean;
}) {
  if (!isDev()) return;
  const local = opts.estado
    ? `${opts.cidade}/${opts.estado.toUpperCase()}`
    : opts.cidade;
  const periodo = opts.isDay ? "dia" : "noite";
  console.info(
    `[clima] ${local} · ${opts.temperatura}°C · ${opts.condicao.toLowerCase()} · ${periodo}`,
  );
}

/** WMO Weather interpretation codes → rótulo curto em pt-BR. */
export function getCondicaoClima(weatherCode: number): string {
  if (weatherCode === 0) return "Céu limpo";
  if (weatherCode === 1) return "Principalmente limpo";
  if (weatherCode === 2) return "Parcialmente nublado";
  if (weatherCode === 3) return "Nublado";
  if (weatherCode === 45 || weatherCode === 48) return "Neblina";
  if (weatherCode >= 51 && weatherCode <= 55) return "Garoa";
  if (weatherCode >= 56 && weatherCode <= 57) return "Garoa gelada";
  if (weatherCode >= 61 && weatherCode <= 65) return "Chuva";
  if (weatherCode >= 66 && weatherCode <= 67) return "Chuva gelada";
  if (weatherCode >= 71 && weatherCode <= 77) return "Neve";
  if (weatherCode >= 80 && weatherCode <= 82) return "Pancadas de chuva";
  if (weatherCode >= 85 && weatherCode <= 86) return "Pancadas de neve";
  if (weatherCode === 95) return "Tempestade";
  if (weatherCode === 96 || weatherCode === 99) return "Tempestade com granizo";
  return "Condição variável";
}

function temLocalizacaoConfigurada(input: PainelLocalizacaoInput): boolean {
  if (input.latitude != null && input.longitude != null) {
    return true;
  }

  if (input.enderecoFormatado?.trim() || input.endereco?.trim()) {
    return true;
  }

  if (input.cidade?.trim()) {
    return true;
  }

  if (input.cep?.replace(/\D/g, "").length === 8) {
    return true;
  }

  if (input.logradouro?.trim() && input.cidade?.trim()) {
    return true;
  }

  return false;
}

function parseEnderecoFormatado(endereco: string): {
  cidade: string | null;
  estado: string | null;
} {
  const partes = endereco
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean);

  if (partes.length >= 2) {
    return {
      cidade: partes[1],
      estado: partes.length >= 3 ? partes[2] : null,
    };
  }

  if (partes.length === 1) {
    return { cidade: partes[0], estado: null };
  }

  return { cidade: null, estado: null };
}

function extrairLocalidade(input: PainelLocalizacaoInput): {
  cidade: string | null;
  estado: string | null;
} {
  if (input.cidade?.trim()) {
    return {
      cidade: input.cidade.trim(),
      estado: input.estado?.trim() || null,
    };
  }

  const endereco =
    input.enderecoFormatado?.trim() || input.endereco?.trim() || "";

  if (endereco) {
    const parsed = parseEnderecoFormatado(endereco);
    if (parsed.cidade) {
      return {
        cidade: parsed.cidade,
        estado: parsed.estado || input.estado?.trim() || null,
      };
    }
  }

  return {
    cidade: null,
    estado: input.estado?.trim() || null,
  };
}

function normalizarTexto(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function admin1Esperado(estado: string | null): string | null {
  if (!estado) return null;
  const uf = estado.trim().toUpperCase();
  if (UF_PARA_ADMIN1[uf]) return UF_PARA_ADMIN1[uf];
  return estado.trim();
}

function escolherResultado(
  results: GeocodeResult[],
  estado: string | null,
): GeocodeResult | null {
  if (results.length === 0) return null;

  const esperado = admin1Esperado(estado);
  if (!esperado) return results[0];

  const esperadoNorm = normalizarTexto(esperado);
  const match = results.find(
    (r) => r.admin1 && normalizarTexto(r.admin1) === esperadoNorm,
  );
  return match ?? results[0];
}

function chaveLocalizacao(input: PainelLocalizacaoInput): string {
  const cep = input.cep?.replace(/\D/g, "") ?? "";
  return [
    input.latitude ?? "",
    input.longitude ?? "",
    input.cidade?.trim().toLowerCase() ?? "",
    input.estado?.trim().toUpperCase() ?? "",
    cep,
    (input.enderecoFormatado ?? input.endereco ?? "").trim().toLowerCase(),
  ].join("|");
}

/**
 * Open-Meteo geocoding falha com queries tipo "Cidade, MG" / "Cidade, MG, Brazil".
 * Buscamos pelo nome da cidade e filtramos por UF/admin1 no resultado.
 */
async function geocodificarCidadeUncached(
  cidade: string,
  estado: string | null,
): Promise<GeocodeResult | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cidade)}&count=10&language=pt&countryCode=BR&format=json`;

  try {
    const response = await fetch(url, {
      next: { revalidate: 60 * 60 * 24 },
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      results?: Array<{
        latitude: number;
        longitude: number;
        name?: string;
        admin1?: string;
      }>;
    };

    const results: GeocodeResult[] = (data.results ?? []).map((r) => ({
      latitude: r.latitude,
      longitude: r.longitude,
      cidade: r.name ?? cidade,
      admin1: r.admin1 ?? null,
    }));

    return escolherResultado(results, estado);
  } catch (error) {
    logClimaErro(mensagemErro(error));
    return null;
  }
}

function geocodificarCidade(
  cidade: string,
  estado: string | null,
): Promise<GeocodeResult | null> {
  const key = `${normalizarTexto(cidade)}|${(estado ?? "").trim().toUpperCase()}`;
  return dedupeAsync(
    key,
    () => geocodificarCidadeUncached(cidade, estado),
    { namespace: "clima:geocoding", ttlMs: GEOCODING_TTL_MS },
  );
}

async function geocodificarPorCepUncached(
  cep: string,
): Promise<GeocodeResult | null> {
  const digits = cep.replace(/\D/g, "");
  if (digits.length !== 8) return null;

  const url = `https://brasilapi.com.br/api/cep/v2/${digits}`;

  try {
    const response = await fetch(url, {
      next: { revalidate: 60 * 60 * 24 * 7 },
    });

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      city?: string;
      state?: string;
      location?: {
        coordinates?: { latitude?: number | string; longitude?: number | string };
      };
    };

    const lat = Number(data.location?.coordinates?.latitude);
    const lon = Number(data.location?.coordinates?.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return null;
    }

    return {
      latitude: lat,
      longitude: lon,
      cidade: data.city?.trim() || digits,
      admin1: data.state ?? null,
    };
  } catch (error) {
    logClimaErro(mensagemErro(error));
    return null;
  }
}

function geocodificarPorCep(cep: string): Promise<GeocodeResult | null> {
  const digits = cep.replace(/\D/g, "");
  return dedupeAsync(
    digits,
    () => geocodificarPorCepUncached(digits),
    { namespace: "clima:geocoding:cep", ttlMs: GEOCODING_TTL_MS },
  );
}

async function resolverCoordenadas(input: PainelLocalizacaoInput) {
  const { cidade, estado } = extrairLocalidade(input);

  if (input.latitude != null && input.longitude != null) {
    return {
      latitude: input.latitude,
      longitude: input.longitude,
      cidade: cidade || "Local",
      estado,
    };
  }

  if (cidade) {
    const geocoded = await geocodificarCidade(cidade, estado);
    if (geocoded) {
      return {
        latitude: geocoded.latitude,
        longitude: geocoded.longitude,
        cidade: geocoded.cidade || cidade,
        estado,
      };
    }
  }

  if (input.cep) {
    const porCep = await geocodificarPorCep(input.cep);
    if (porCep) {
      return {
        latitude: porCep.latitude,
        longitude: porCep.longitude,
        cidade: porCep.cidade || cidade || "Local",
        estado: estado || porCep.admin1 || null,
      };
    }
  }

  return null;
}

async function buscarForecastUncached(
  latitude: number,
  longitude: number,
  cidade: string,
  estado: string | null,
): Promise<PainelClima> {
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,windspeed_10m&timezone=America%2FSao_Paulo`;

  try {
    const response = await fetch(forecastUrl, {
      next: { revalidate: 60 * 60 * 3 },
    });

    if (!response.ok) {
      logClimaErro(`previsão HTTP ${response.status}`);
      return { kind: "unavailable" };
    }

    const data = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        windspeed_10m?: number;
      };
    };

    if (
      data.current?.temperature_2m === undefined ||
      data.current.weather_code === undefined
    ) {
      logClimaErro("payload de previsão incompleto");
      return { kind: "unavailable" };
    }

    const isDay = isDiaPorHorarioLocal();
    const condicao = getCondicaoClima(data.current.weather_code);
    const temperatura = Math.round(data.current.temperature_2m);

    const loaded = {
      kind: "loaded" as const,
      temperatura,
      weatherCode: data.current.weather_code,
      condicao,
      cidade,
      windSpeed: Math.round(data.current.windspeed_10m ?? 0),
      isDay,
    };

    logClimaSucesso({
      cidade,
      estado,
      temperatura,
      condicao,
      isDay,
    });

    return loaded;
  } catch (error) {
    logClimaErro(mensagemErro(error));
    return { kind: "unavailable" };
  }
}

function buscarForecast(
  latitude: number,
  longitude: number,
  cidade: string,
  estado: string | null,
): Promise<PainelClima> {
  const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  return dedupeAsync(
    key,
    () => buscarForecastUncached(latitude, longitude, cidade, estado),
    { namespace: "clima:forecast", ttlMs: FORECAST_TTL_MS },
  );
}

async function getPainelClimaUncached(
  input: PainelLocalizacaoInput,
): Promise<PainelClima> {
  if (!temLocalizacaoConfigurada(input)) {
    return { kind: "unconfigured" };
  }

  const coords = await resolverCoordenadas(input);

  if (!coords) {
    logClimaErro("não foi possível resolver a localização");
    return { kind: "unavailable" };
  }

  return buscarForecast(
    coords.latitude,
    coords.longitude,
    coords.cidade,
    coords.estado,
  );
}

export async function getPainelClima(
  input: PainelLocalizacaoInput,
): Promise<PainelClima> {
  const clima = await dedupeAsync(
    chaveLocalizacao(input),
    () => getPainelClimaUncached(input),
    { namespace: "clima:painel", ttlMs: CLIMA_TTL_MS },
  );

  // Temperatura/condição podem ficar em cache; isDay deve refletir a hora atual.
  if (clima.kind === "loaded") {
    return { ...clima, isDay: isDiaPorHorarioLocal() };
  }

  return clima;
}
