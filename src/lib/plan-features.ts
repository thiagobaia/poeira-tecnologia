export function parsePlanoFeatures(features: string): string[] {
  return features
    .split("|")
    .map((feature) => feature.trim())
    .filter(Boolean);
}

export function serializePlanoFeatures(features: string[]): string {
  return features
    .map((feature) => feature.trim())
    .filter(Boolean)
    .join("|");
}

export function formatarMaxUnidades(maxUnidades: number): string {
  return maxUnidades === 1 ? "1 unidade" : `${maxUnidades} unidades`;
}
