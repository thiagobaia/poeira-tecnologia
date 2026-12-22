/** Rótulos e estados das ferramentas nas páginas públicas. */

const CATEGORIAS: Record<string, string> = {
  app: "Aplicativo",
  template: "Template",
  material: "Material",
  plugin: "Plugin",
};

export function categoriaFerramentaLabel(categoria: string | null | undefined): string {
  return (categoria && CATEGORIAS[categoria]) || "Ferramenta";
}

export function ferramentaEmBreve(f: {
  statusPublicacao?: string | null;
  badge?: string | null;
}): boolean {
  return f.statusPublicacao === "EM_BREVE" || f.badge === "em_breve";
}

const SELOS: Record<string, string> = {
  novo: "Novo",
  popular: "Popular",
  destaque: "Destaque",
  gratuito: "Grátis",
  em_breve: "Em breve",
};

export function seloFerramenta(f: {
  badge?: string | null;
  statusPublicacao?: string | null;
  gratuita: boolean;
}): string | null {
  if (ferramentaEmBreve(f)) return "Em breve";
  if (f.gratuita) return "Grátis";
  return (f.badge && SELOS[f.badge]) || null;
}
