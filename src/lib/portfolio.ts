export const PORTFOLIO_UPLOAD_SUBDIR = "portfolio";

export const PORTFOLIO_ITEM_SELECT = {
  id: true,
  titulo: true,
  descricao: true,
  fotoAntes: true,
  fotoDepois: true,
  publicoOnePage: true,
  destaque: true,
  ordem: true,
  criadoEm: true,
  profissionalId: true,
  clienteId: true,
  servicoId: true,
  atendimentoId: true,
  profissional: { select: { id: true, nome: true } },
  cliente: { select: { id: true, nome: true } },
  servico: { select: { id: true, nome: true } },
} as const;

export type PortfolioItemListagem = {
  id: string;
  titulo: string | null;
  descricao: string | null;
  fotoAntes: string | null;
  fotoDepois: string;
  publicoOnePage: boolean;
  destaque: boolean;
  ordem: number;
  criadoEm: string;
  profissionalId: string | null;
  clienteId: string | null;
  servicoId: string | null;
  atendimentoId: string | null;
  profissionalNome: string | null;
  clienteNome: string | null;
  servicoNome: string | null;
};

export type PortfolioFiltros = {
  profissionalId?: string;
  servicoId?: string;
  periodoInicio?: string;
  periodoFim?: string;
};

export type PortfolioItemPublico = {
  id: string;
  titulo: string | null;
  descricao: string | null;
  fotoAntes: string | null;
  fotoDepois: string;
  servicoNome: string | null;
  profissionalNome: string | null;
};

export function mapPortfolioItem(item: {
  id: string;
  titulo: string | null;
  descricao: string | null;
  fotoAntes: string | null;
  fotoDepois: string;
  publicoOnePage: boolean;
  destaque: boolean;
  ordem: number;
  criadoEm: Date;
  profissionalId: string | null;
  clienteId: string | null;
  servicoId: string | null;
  atendimentoId: string | null;
  profissional: { id: string; nome: string } | null;
  cliente: { id: string; nome: string } | null;
  servico: { id: string; nome: string } | null;
}): PortfolioItemListagem {
  return {
    id: item.id,
    titulo: item.titulo,
    descricao: item.descricao,
    fotoAntes: item.fotoAntes,
    fotoDepois: item.fotoDepois,
    publicoOnePage: item.publicoOnePage,
    destaque: item.destaque,
    ordem: item.ordem,
    criadoEm: item.criadoEm.toISOString(),
    profissionalId: item.profissionalId,
    clienteId: item.clienteId,
    servicoId: item.servicoId,
    atendimentoId: item.atendimentoId,
    profissionalNome: item.profissional?.nome ?? null,
    clienteNome: item.cliente?.nome ?? null,
    servicoNome: item.servico?.nome ?? null,
  };
}

export function periodoToDateRange(inicio?: string, fim?: string) {
  const gte = inicio ? new Date(`${inicio}T00:00:00.000-03:00`) : undefined;
  const lte = fim ? new Date(`${fim}T23:59:59.999-03:00`) : undefined;
  if (!gte && !lte) return undefined;
  return {
    ...(gte && !Number.isNaN(gte.getTime()) ? { gte } : {}),
    ...(lte && !Number.isNaN(lte.getTime()) ? { lte } : {}),
  };
}
