export type ProdutoVariacaoItem = {
  id: string;
  nome: string;
  precoVenda: number | null;
  precoCusto: number | null;
  estoque: number;
  ativo: boolean;
};

export type ProdutoItem = {
  id: string;
  nome: string;
  descricao: string | null;
  foto: string | null;
  linkexterno: string | null;
  precoVenda: number;
  precoCusto: number | null;
  precoPromo: number | null;
  promoInicio: string | null;
  promoFim: string | null;
  estoque: number;
  estoqueMinimo: number;
  ativo: boolean;
  destaque: boolean;
  categoriaId: string | null;
  categoria: { id: string; nome: string } | null;
  variacoes: ProdutoVariacaoItem[];
  _count: { vendas: number; reservas: number };
  emPromocao: boolean;
  precoAtual: number;
  totalVendido30dias: number;
  diasSemVenda: number;
  giroEstoque: number;
  ultimaMovimentacao?: { tipo: string; criadoEm: string } | null;
};

export type CategoriaItem = {
  id: string;
  nome: string;
};

export type MovimentacaoItem = {
  id: string;
  produtoId: string;
  produtoNome: string;
  variacaoId: string | null;
  tipo: string;
  quantidade: number;
  motivo: string | null;
  criadoEm: string;
};

export type AgendamentoDiaItem = {
  id: string;
  horario: string;
  clienteNome: string;
  profissionalNome: string;
  servicoNome: string;
  clienteId: string;
};

export type VendaItem = {
  id: string;
  produtoId: string;
  produtoNome: string;
  quantidade: number;
  precoUnitario: number;
  total: number;
  clienteNome: string | null;
  agendamentoId: string | null;
  atendimentoLabel: string | null;
  horario: string;
  vendidoEm: string;
};

export type ReservaItem = {
  id: string;
  produtoId: string;
  produtoNome: string;
  produtoFoto: string | null;
  variacaoId: string | null;
  variacaoNome: string | null;
  clienteId: string | null;
  clienteNome: string | null;
  clienteTelefone: string | null;
  quantidade: number;
  dataPrevista: string | null;
  status: "PENDENTE" | "CONFIRMADA" | "RETIRADA" | "CANCELADA";
  observacao: string | null;
  criadoEm: string;
  precoAtual: number;
};

export type ProdutosTab = "produtos" | "vendas" | "reservas" | "estoque";

export type GatilhoFiltro = "estoque_critico" | "parado" | null;
