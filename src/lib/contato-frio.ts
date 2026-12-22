import { servicosPadraoEstetica } from "@/lib/estetica";
import { isSubSegmentoPetshop } from "@/lib/nicho";
import { SERVICOS_PET } from "@/lib/servicos-padrao";

/**
 * Contato frio: página de demonstração de um negócio real, montada no admin
 * antes de o dono virar cliente. A demo é uma conta normal com `isDemo`;
 * converter é só entregar a chave (dono, senha temporária e trial).
 */

export const DEMO_DIAS = 30;

export type NichoDemo = "BARBEARIA" | "PETSHOP" | "ESTETICA" | "ACADEMIA";

export const NICHOS_DEMO: Array<{ valor: NichoDemo; label: string }> = [
  { valor: "BARBEARIA", label: "Barbearia" },
  { valor: "ESTETICA", label: "Estética" },
  { valor: "PETSHOP", label: "Pet shop" },
  { valor: "ACADEMIA", label: "Academia" },
];

export type ServicoDemo = {
  nome: string;
  duracaoMinutos: number;
  preco: number;
  categoria?: string | null;
  iconeSlug?: string | null;
};

const SERVICOS_BARBEARIA: ServicoDemo[] = [
  { nome: "Corte de Cabelo", duracaoMinutos: 30, preco: 40, categoria: "Corte", iconeSlug: "tesoura" },
  { nome: "Barba", duracaoMinutos: 30, preco: 35, categoria: "Barba", iconeSlug: "barba" },
  { nome: "Corte + Barba", duracaoMinutos: 60, preco: 70, categoria: "Combo", iconeSlug: "navalha" },
  { nome: "Pezinho", duracaoMinutos: 15, preco: 15, categoria: "Acabamento", iconeSlug: "navalha-reta" },
  { nome: "Sobrancelha", duracaoMinutos: 15, preco: 15, categoria: "Acabamento", iconeSlug: "espelho" },
];

const SERVICOS_ACADEMIA: ServicoDemo[] = [
  { nome: "Aula experimental", duracaoMinutos: 60, preco: 0, categoria: "Aula" },
  { nome: "Avaliação física", duracaoMinutos: 45, preco: 80, categoria: "Avaliação" },
  { nome: "Personal trainer (1 aula)", duracaoMinutos: 60, preco: 100, categoria: "Personal" },
  { nome: "Aula de funcional", duracaoMinutos: 50, preco: 40, categoria: "Aula" },
];

/** Preço sugerido do pet (a lista padrão do pet nasce sem preço). */
const PRECO_PET: Record<string, number> = {
  Banho: 60,
  "Banho e tosa": 90,
  "Tosa higiênica": 40,
  Hidratação: 35,
  "Corte de unhas": 20,
  "Passeio 30 min": 30,
  "Passeio 1 hora": 50,
  "Diária de hotel": 90,
  "Creche (day care)": 60,
  "Tosa completa": 80,
};

/** Serviços que já vêm no formulário da demo (editáveis). */
export function servicosPadraoDemo(nicho: NichoDemo, subSegmento?: string | null): ServicoDemo[] {
  if (nicho === "BARBEARIA") return SERVICOS_BARBEARIA;
  if (nicho === "ACADEMIA") return SERVICOS_ACADEMIA;
  if (nicho === "ESTETICA") {
    return servicosPadraoEstetica(subSegmento ?? "SALAO_BELEZA").map((s) => ({
      nome: s.nome,
      duracaoMinutos: s.duracaoMinutos,
      preco: s.preco,
      categoria: s.categoria,
      iconeSlug: s.iconeSlug,
    }));
  }
  const sub = isSubSegmentoPetshop(subSegmento) ? subSegmento : "BANHO_TOSA";
  return SERVICOS_PET[sub].map((s) => ({
    nome: s.nome,
    duracaoMinutos: s.duracaoMinutos,
    preco: PRECO_PET[s.nome] ?? 50,
    categoria: s.categoria,
    iconeSlug: s.iconeSlug,
  }));
}

export type StatusDemo = "DEMO" | "EXPIRADA" | "CONVERTIDA";

export function statusDemo(
  conta: { isDemo: boolean; demoExpiraEm: Date | null; convertidaEm: Date | null },
  agora = new Date(),
): StatusDemo {
  if (!conta.isDemo && conta.convertidaEm) return "CONVERTIDA";
  if (conta.demoExpiraEm && conta.demoExpiraEm < agora) return "EXPIRADA";
  return "DEMO";
}

export function demoExpirada(
  conta: { isDemo?: boolean; demoExpiraEm?: Date | null },
  agora = new Date(),
): boolean {
  return Boolean(conta.isDemo && conta.demoExpiraEm && conta.demoExpiraEm < agora);
}

/** Sem 0/O, 1/l/I: dá pra ditar por telefone sem erro. */
const ALFABETO_SENHA = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function gerarSenhaTemporaria(tamanho = 10): string {
  const bytes = new Uint32Array(tamanho);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALFABETO_SENHA[b % ALFABETO_SENHA.length]).join("");
}

/** Nicho a partir do texto livre (ex.: categoria colada do Maps). */
export function nichoDoTexto(texto: string): NichoDemo | null {
  const t = texto.toLowerCase();
  if (/barb/.test(t)) return "BARBEARIA";
  if (/pet|veterin|banho e tosa|dog/.test(t)) return "PETSHOP";
  if (/academ|gym|fitness|crossfit|pilates/.test(t)) return "ACADEMIA";
  if (/est[eé]tic|sal[aã]o|beleza|nail|unha|sobrancelha|spa|cabele/.test(t)) return "ESTETICA";
  return null;
}
