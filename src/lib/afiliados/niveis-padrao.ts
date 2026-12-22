/**
 * Níveis de comissão padrão (seed e "Popular padrão" do admin). Módulo puro.
 * O valor em uso é sempre o da tabela niveis_comissao, editada no admin.
 */
export const NIVEIS_COMISSAO_PADRAO = [
  { nivel: 1, nome: "Bronze", percentual: 30, clientesMinimos: 0 },
  { nivel: 2, nome: "Prata", percentual: 35, clientesMinimos: 5 },
  { nivel: 3, nome: "Ouro", percentual: 40, clientesMinimos: 15 },
  { nivel: 4, nome: "Platina", percentual: 45, clientesMinimos: 30 },
  { nivel: 5, nome: "Diamante", percentual: 50, clientesMinimos: 50 },
] as const;
