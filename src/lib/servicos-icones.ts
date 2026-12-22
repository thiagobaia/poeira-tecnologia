export const SERVICO_ICONES = [
  "Code",
  "Globe",
  "Smartphone",
  "Layers",
  "Sparkles",
  "Palette",
  "Rocket",
  "Wrench",
  "Bot",
  "Database",
  "Layout",
  "ShoppingBag",
] as const;

export type ServicoIconeNome = (typeof SERVICO_ICONES)[number];

export function iconeServicoValido(nome: string | null | undefined): ServicoIconeNome {
  if (nome && (SERVICO_ICONES as readonly string[]).includes(nome)) {
    return nome as ServicoIconeNome;
  }
  return "Sparkles";
}
