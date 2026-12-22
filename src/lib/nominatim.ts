export type NominatimAddress = {
  city?: string;
  town?: string;
  municipality?: string;
  village?: string;
  state?: string;
};

export type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: NominatimAddress;
};

export function extrairCidadeNominatim(resultado: NominatimResult): string {
  const address = resultado.address;
  if (!address) {
    return "";
  }

  return (
    address.city ??
    address.town ??
    address.municipality ??
    address.village ??
    ""
  );
}

export async function buscarEnderecosNominatim(
  termo: string,
): Promise<NominatimResult[]> {
  const query = termo.trim();
  if (query.length < 3) {
    return [];
  }

  const url = new URL("/api/nominatim/search", window.location.origin);
  url.searchParams.set("q", query);

  const response = await fetch(url.toString(), {
    headers: {
      "Accept-Language": "pt-BR",
    },
  });

  if (!response.ok) {
    throw new Error("Não foi possível buscar endereços.");
  }

  return response.json() as Promise<NominatimResult[]>;
}

/** Geocodifica um endereço em texto livre → melhor correspondência (lat/lng), ou null. */
export async function geocodificarEndereco(
  endereco: string,
): Promise<{ lat: number; lng: number } | null> {
  const resultados = await buscarEnderecosNominatim(endereco);
  const primeiro = resultados[0];
  if (!primeiro) {
    return null;
  }

  const lat = parseFloat(primeiro.lat);
  const lng = parseFloat(primeiro.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  return { lat, lng };
}
