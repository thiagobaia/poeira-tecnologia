import type { FuncionamentoPublico } from "@/lib/horario-funcionamento";
import type { PaletaSlug, TemaSlug } from "@/lib/tenant-site-themes";

export type ProfissionalPublico = {
  id: string;
  nome: string;
  foto: string | null;
  especialidade: string;
  notaMedia?: number | null;
  totalAvaliacoes?: number;
};

export type ServicoPublico = {
  id: string;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  iconeSlug: string | null;
  imagemUrl: string | null;
  duracaoMinutos: number;
  /** Passeio em grupo: pets no mesmo horário (ausente = 1). */
  capacidadePorHorario?: number;
  /** Hotel (diária por noite) e creche (por dia); ausente = horário na agenda. */
  tipo?: "PADRAO" | "HOSPEDAGEM" | "CRECHE";
  preco: string;
  /** Combo formal: ids dos serviços que o compõem (para calcular a economia). */
  comboServicoIds?: string[];
};

export type ProdutoPublico = {
  id: string;
  nome: string;
  foto: string | null;
  categoriaNome: string | null;
  precoVenda: number;
  precoAtual: number;
  emPromocao: boolean;
  linkexterno: string | null;
  destaque: boolean;
};

export type PlanoPublico = {
  id: string;
  nome: string;
  descricao: string | null;
  preco: number;
  duracaoDias: number;
  limiteUsos: number | null;
  servicos: Array<{ id: string; nome: string }>;
};

export type AvaliacaoPublica = {
  id: string;
  autorNome: string;
  nota: number;
  comentario: string;
  resposta: string | null;
  criadaEm: Date;
};

export type FaqPublico = {
  id: string;
  pergunta: string;
  resposta: string;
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

export type UnidadePublica = {
  id: string;
  nome: string;
  nicho: string;
  cidade: string | null;
  endereco: string | null;
  principal: boolean;
  logo?: string | null;
};

export type TenantPublicPageProps = {
  nome: string;
  sobre: string;
  fraseManifesto?: string | null;
  logo: string | null;
  fotoCapa: string | null;
  fotosHero: string[];
  efeitoTransicao: string;
  tempoTransicaoSegundos: number;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  endereco: string | null;
  latitude: number | null;
  longitude: number | null;
  enderecoFormatado: string | null;
  telefone: string | null;
  instagram: string | null;
  facebook: string | null;
  tiktok: string | null;
  youtube: string | null;
  siteUrl: string | null;
  horarioFuncionamento: string | null;
  loginPath: string;
  /** Slug do subdomínio — necessário para APIs públicas de agendamento. */
  tenantSlug?: string;
  temaSlug?: TemaSlug | string | null;
  paletaSlug?: PaletaSlug | string | null;
  /** Hex customizado do accent do storefront (ex: #DC2626). */
  corAccent?: string | null;
  profissionais: ProfissionalPublico[];
  servicos: ServicoPublico[];
  produtos: ProdutoPublico[];
  planos: PlanoPublico[];
  avaliacoes: AvaliacaoPublica[];
  faqs?: FaqPublico[];
  /** Trabalhos públicos (estética). Se vazio, a seção não renderiza. */
  portfolioItens?: PortfolioItemPublico[];
  /** Fotos da galeria ("Nosso trabalho"). Se vazio, seção não renderiza. */
  galeriaFotos?: string[];
  mostrarProfissionais: boolean;
  mostrarServicos: boolean;
  mostrarAvaliacoes: boolean;
  mostrarEndereco: boolean;
  mostrarTelefone: boolean;
  mostrarWhatsapp: boolean;
  mostrarRedesSociais: boolean;
  unidadesDisponiveis?: UnidadePublica[];
  unidadeAtivaId?: string | null;
  unidadeNicho?: string | null;
  unidadeSubSegmento?: string | null;
  painelPath?: string;
  logoRede?: string | null;
  /** Semana estruturada + status "Aberto · fecha às 20h" (calculado no servidor). */
  funcionamento?: FuncionamentoPublico | null;
  /** Média e total de todas as avaliações visíveis (não só as listadas). */
  notaResumo?: { media: number; total: number } | null;
  cidade?: string | null;
  /** Só as fotos que o negócio subiu (sem a galeria de exemplo do segmento). */
  fotosDoNegocio?: string[];
  /** `object-position` da foto do topo (ex.: "50% 30%"). */
  focoFotoTopo?: string | null;
  /** true quando `sobre` é o texto gerado para conta nova. */
  sobreEhPadrao?: boolean;
  /** Rota /agendar: abre o fluxo já na escolha de serviço. */
  abrirAgendamento?: boolean;
  /**
   * false quando falta serviço com preço ou horário: os botões de agendar
   * viram "Agendar pelo WhatsApp" (nada quebrado pro cliente).
   */
  agendaAberta?: boolean;
  /** Número usado pelo "Agendar pelo WhatsApp" (site ou cadastro da conta). */
  whatsappAgendamento?: string | null;
  /** Clássico: paleta (latao/navalha/aco) e base invertida. */
  paletaClassico?: string | null;
  baseClara?: boolean;
  bairro?: string | null;
  /** Foto do topo com ≥ 1200px de largura (abaixo disso o computador usa o topo tipográfico). */
  fotoTopoLarga?: boolean;
};
