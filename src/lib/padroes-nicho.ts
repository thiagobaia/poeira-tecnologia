import type { DiaSemana } from "@/generated/prisma/client";
import { isDogWalker, isHotelCreche } from "@/lib/nicho-vocabulario";

/**
 * O que o sistema já sabe pelo nicho: nenhum formulário de configuração abre
 * vazio. O dono só confirma ("está certo?") ou ajusta.
 */

export type HorarioPadrao = {
  dias: DiaSemana[];
  inicio: string;
  fim: string;
  /** "Você atende ter a sáb, 9h às 19h?" */
  frase: string;
};

const TER_SAB: DiaSemana[] = ["TER", "QUA", "QUI", "SEX", "SAB"];
const SEG_SAB: DiaSemana[] = ["SEG", "TER", "QUA", "QUI", "SEX", "SAB"];
const SEG_SEX: DiaSemana[] = ["SEG", "TER", "QUA", "QUI", "SEX"];

export function horarioPadraoDoNicho(
  nicho: string | null | undefined,
  subSegmento: string | null | undefined,
): HorarioPadrao {
  if (nicho === "PETSHOP") {
    if (isHotelCreche(subSegmento)) {
      return { dias: SEG_SAB, inicio: "08:00", fim: "18:00", frase: "check-in de seg a sáb, 8h às 18h" };
    }
    if (isDogWalker(subSegmento)) {
      return { dias: SEG_SEX, inicio: "07:00", fim: "19:00", frase: "seg a sex, 7h às 19h" };
    }
    return { dias: SEG_SAB, inicio: "08:00", fim: "18:00", frase: "seg a sáb, 8h às 18h" };
  }
  if (nicho === "ESTETICA") {
    return { dias: SEG_SAB, inicio: "09:00", fim: "19:00", frase: "seg a sáb, 9h às 19h" };
  }
  return { dias: TER_SAB, inicio: "09:00", fim: "19:00", frase: "ter a sáb, 9h às 19h" };
}

/**
 * Dias sem vir para o cliente contar como "sumido" (card do Dashboard, busca
 * e aba Clientes sumidos). Cada nicho tem o seu ritmo de volta.
 */
export const DIAS_CLIENTE_SUMIDO_POR_NICHO = {
  BARBEARIA: 40,
  BANHO_TOSA: 35,
  DOG_WALKER: 21,
  ESTETICA: 60,
  HOTEL_CRECHE: 90,
  /** Nicho sem regra própria. */
  PADRAO: 60,
} as const;

export function diasClienteSumido(
  nicho: string | null | undefined,
  subSegmento: string | null | undefined,
): number {
  if (nicho === "PETSHOP") {
    if (isHotelCreche(subSegmento)) return DIAS_CLIENTE_SUMIDO_POR_NICHO.HOTEL_CRECHE;
    if (isDogWalker(subSegmento)) return DIAS_CLIENTE_SUMIDO_POR_NICHO.DOG_WALKER;
    return DIAS_CLIENTE_SUMIDO_POR_NICHO.BANHO_TOSA;
  }
  if (nicho === "ESTETICA") return DIAS_CLIENTE_SUMIDO_POR_NICHO.ESTETICA;
  if (nicho === "BARBEARIA") return DIAS_CLIENTE_SUMIDO_POR_NICHO.BARBEARIA;
  return DIAS_CLIENTE_SUMIDO_POR_NICHO.PADRAO;
}

/** Comissão sugerida quando o profissional ainda não tem uma. */
export function comissaoPadraoDoNicho(nicho: string | null | undefined): number {
  if (nicho === "ESTETICA") return 40;
  if (nicho === "PETSHOP") return 30;
  return 40;
}

export type ContaFixaSugerida = {
  nome: string;
  /** Categoria do Financeiro (financeiro-categorias). */
  categoria: string;
  /** Muda todo mês (água, luz): o Dashboard pergunta o valor no vencimento. */
  variavel: boolean;
  dia: number;
};

const conta = (nome: string, categoria: string, variavel = false, dia = 10): ContaFixaSugerida => ({
  nome,
  categoria,
  variavel,
  dia,
});

/** "Quanto custa manter o negócio aberto?": já vem a lista do nicho. */
export function contasFixasSugeridas(
  nicho: string | null | undefined,
  subSegmento: string | null | undefined,
): ContaFixaSugerida[] {
  if (nicho === "PETSHOP" && isHotelCreche(subSegmento)) {
    return [
      conta("Aluguel", "Aluguel", false, 5),
      conta("Água", "Água", true),
      conta("Luz", "Energia", true),
      conta("Ração", "Outros"),
      conta("Limpeza", "Limpeza"),
      conta("Funcionários", "Salário", false, 5),
    ];
  }
  if (nicho === "PETSHOP") {
    return [
      conta("Aluguel", "Aluguel", false, 5),
      conta("Água", "Água", true),
      conta("Luz", "Energia", true),
      conta("Shampoo e produtos", "Shampoo"),
      conta("Ração e petiscos de revenda", "Outros"),
      conta("Internet", "Internet"),
    ];
  }
  if (nicho === "ESTETICA") {
    return [
      conta("Aluguel", "Aluguel", false, 5),
      conta("Luz", "Energia", true),
      conta("Descartáveis", "Luvas"),
      conta("Cosméticos e insumos", "Outros"),
      conta("Internet", "Internet"),
      conta("Contador", "Outros"),
    ];
  }
  return [
    conta("Aluguel", "Aluguel", false, 5),
    conta("Água", "Água", true),
    conta("Luz", "Energia", true),
    conta("Internet", "Internet"),
    conta("Produtos (pomada, lâmina, toalha)", "Pomada"),
    conta("Contador", "Outros"),
    conta("Sistema e maquininha", "Outros"),
  ];
}
