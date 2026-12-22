export type PlanosTab = "planos" | "assinantes" | "pendentes" | "historico";

export type ServicoPlanoItem = {
  id: string;
  nome: string;
};

export type ServicoDisponivelItem = {
  id: string;
  nome: string;
  preco: number;
  duracaoMinutos: number;
};

export type PlanoItem = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  duracaoDias: number;
  limiteUsos: number | null;
  ativo: boolean;
  servicos: ServicoPlanoItem[];
  totalAssinantes: number;
  receitaMensal: number;
  criadoEm: string;
  atualizadoEm: string;
};

export type AssinaturaStatus = "PENDENTE" | "ATIVA" | "VENCIDA" | "CANCELADA";

export type AssinaturaItem = {
  id: string;
  status: AssinaturaStatus;
  origem: "BARBEIRO" | "APP";
  inicioEm: string | null;
  fimEm: string | null;
  usosConsumidos: number;
  usosRestantes: number | null;
  diasRestantes: number | null;
  percentualUso: number | null;
  avisoLimiteEnviado: boolean;
  observacao: string | null;
  criadoEm: string;
  cliente: {
    id: string;
    nome: string;
    telefone: string;
  };
  plano: {
    id: string;
    nome: string;
    preco: number;
    duracaoDias: number;
    limiteUsos: number | null;
    servicos: ServicoPlanoItem[];
  };
};

export type PlanoUsoItem = {
  id: string;
  consumidoEm: string;
  cliente: { id: string; nome: string };
  plano: { id: string; nome: string };
  servico: { id: string; nome: string } | null;
  agendamento: { id: string; dataHoraInicio: string } | null;
  assinaturaId: string;
};

export type PlanosResumo = {
  totalPlanosAtivos: number;
  totalAssinantes: number;
  receitaMensalTotal: number;
};

export type GatilhoAssinaturaFiltro = "vencidas" | "vence_7d" | "limite_80" | null;
