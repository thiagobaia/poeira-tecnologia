export const FORMAS_PAGAMENTO = [
  { value: "DINHEIRO", label: "Dinheiro" },
  { value: "PIX", label: "PIX" },
  { value: "CARTAO_CREDITO", label: "Cartão de crédito" },
  { value: "CARTAO_DEBITO", label: "Cartão de débito" },
  { value: "OUTROS", label: "Outros" },
] as const;

export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]["value"];

export const TIPOS_RECEITA = [
  { value: "SERVICO", label: "Serviço" },
  { value: "GORJETA", label: "Gorjeta" },
  { value: "VENDA_PRODUTO", label: "Venda de produto" },
  { value: "PACOTE", label: "Pacote" },
  { value: "OUTROS", label: "Outros" },
] as const;

export type TipoReceita = (typeof TIPOS_RECEITA)[number]["value"];

export const CATEGORIAS_DESPESA_GRUPOS = [
  {
    grupo: "Estrutura",
    categorias: [
      "Aluguel",
      "Energia",
      "Água",
      "Internet",
      "IPTU",
      "Condomínio",
    ],
  },
  {
    grupo: "Produtos",
    categorias: [
      "Shampoo",
      "Pomada",
      "Gel",
      "Navalhas",
      "Lâminas",
      "Toalhas",
      "Álcool",
      "Luvas",
    ],
  },
  {
    grupo: "Funcionários",
    categorias: [
      "Comissão",
      "Salário",
      "Vale transporte",
      "Vale alimentação",
    ],
  },
  {
    grupo: "Marketing",
    categorias: [
      "Instagram Ads",
      "Facebook Ads",
      "Google Ads",
      "Panfletos",
    ],
  },
  {
    grupo: "Equipamentos",
    categorias: [
      "Máquina",
      "Secador",
      "Tesoura",
      "Manutenção",
    ],
  },
  {
    grupo: "Outros",
    categorias: [
      "Café",
      "Limpeza",
      "Material escritório",
      "Outros",
    ],
  },
] as const;

export const TODAS_CATEGORIAS_DESPESA = CATEGORIAS_DESPESA_GRUPOS.flatMap(
  (g) => g.categorias,
);

export function labelFormaPagamento(value: string | null | undefined): string {
  if (!value) return "—";
  return FORMAS_PAGAMENTO.find((f) => f.value === value)?.label ?? value;
}

export function labelTipoReceita(value: string | null | undefined): string {
  if (!value) return "—";
  return TIPOS_RECEITA.find((t) => t.value === value)?.label ?? value;
}

export function labelCategoriaMovimento(
  tipo: "RECEITA" | "DESPESA",
  categoria: string | null | undefined,
  tipoReceita: string | null | undefined,
): string {
  if (tipo === "RECEITA") {
    if (tipoReceita) return labelTipoReceita(tipoReceita);
    return categoria ?? "—";
  }
  return categoria ?? "—";
}
