import { z } from "zod";
import { TODAS_CATEGORIAS_DESPESA } from "@/lib/financeiro-categorias";

const formasPagamento = [
  "DINHEIRO",
  "PIX",
  "CARTAO_CREDITO",
  "CARTAO_DEBITO",
  "OUTROS",
] as const;

const tiposReceita = [
  "SERVICO",
  "GORJETA",
  "VENDA_PRODUTO",
  "PACOTE",
  "OUTROS",
] as const;

export const movimentoManualSchema = z
  .object({
    tipo: z.enum(["RECEITA", "DESPESA"]),
    descricao: z
      .string()
      .trim()
      .min(2, "Descrição deve ter pelo menos 2 caracteres.")
      .max(200, "Descrição deve ter no máximo 200 caracteres."),
    valor: z.coerce
      .number({ error: "Valor inválido." })
      .min(0.01, "Valor deve ser maior que zero.")
      .max(999999.99, "Valor muito alto."),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
    profissionalId: z
      .string()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    categoria: z
      .string()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    tipoReceita: z
      .string()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    fornecedor: z
      .string()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    formaPagamento: z
      .string()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    observacao: z
      .string()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    recorrente: z
      .string()
      .optional()
      .transform((value) => value === "on" || value === "true"),
    numeroNF: z
      .string()
      .optional()
      .transform((value) => (value && value.trim().length > 0 ? value.trim() : null)),
    cnpjFornecedor: z
      .string()
      .optional()
      .transform((value) => {
        if (!value) return null;
        const digits = value.replace(/\D/g, "");
        return digits.length > 0 ? digits : null;
      }),
    cpfPrestador: z
      .string()
      .optional()
      .transform((value) => {
        if (!value) return null;
        const digits = value.replace(/\D/g, "");
        return digits.length > 0 ? digits : null;
      }),
    dedutivel: z
      .string()
      .optional()
      .transform((value) => value === "on" || value === "true"),
  })
  .superRefine((data, ctx) => {
    if (data.tipo === "DESPESA") {
      if (!data.categoria) {
        ctx.addIssue({
          code: "custom",
          message: "Selecione uma categoria.",
          path: ["categoria"],
        });
      } else if (!TODAS_CATEGORIAS_DESPESA.includes(data.categoria as never)) {
        ctx.addIssue({
          code: "custom",
          message: "Categoria inválida.",
          path: ["categoria"],
        });
      }
    }

    if (data.tipo === "RECEITA" && !data.tipoReceita) {
      ctx.addIssue({
        code: "custom",
        message: "Selecione o tipo de receita.",
        path: ["tipoReceita"],
      });
    }

    if (
      data.tipoReceita &&
      !tiposReceita.includes(data.tipoReceita as (typeof tiposReceita)[number])
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Tipo de receita inválido.",
        path: ["tipoReceita"],
      });
    }

    if (
      data.formaPagamento &&
      !formasPagamento.includes(
        data.formaPagamento as (typeof formasPagamento)[number],
      )
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Forma de pagamento inválida.",
        path: ["formaPagamento"],
      });
    }
  });

export const contaRecorrenteSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Nome deve ter pelo menos 2 caracteres.")
    .max(120, "Nome deve ter no máximo 120 caracteres."),
  categoria: z
    .string()
    .refine(
      (value) => TODAS_CATEGORIAS_DESPESA.includes(value as never),
      "Categoria inválida.",
    ),
  valor: z.coerce
    .number({ error: "Valor inválido." })
    .min(0.01, "Valor deve ser maior que zero.")
    .max(999999.99, "Valor muito alto."),
  diaVencimento: z.coerce
    .number()
    .int()
    .min(1, "Dia deve ser entre 1 e 31.")
    .max(31, "Dia deve ser entre 1 e 31."),
  descricao: z
    .string()
    .optional()
    .transform((value) => (value && value.trim().length > 0 ? value.trim() : null)),
  ativo: z
    .string()
    .optional()
    .transform((value) => value !== "false"),
});

function optionalString(value: FormDataEntryValue | null) {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function parseMovimentoManualFormData(formData: FormData) {
  return {
    tipo: formData.get("tipo"),
    descricao: formData.get("descricao"),
    valor: formData.get("valor"),
    data: formData.get("data"),
    profissionalId: optionalString(formData.get("profissionalId")),
    categoria: optionalString(formData.get("categoria")),
    tipoReceita: optionalString(formData.get("tipoReceita")),
    fornecedor: optionalString(formData.get("fornecedor")),
    formaPagamento: optionalString(formData.get("formaPagamento")),
    observacao: optionalString(formData.get("observacao")),
    recorrente: optionalString(formData.get("recorrente")),
    numeroNF: optionalString(formData.get("numeroNF")),
    cnpjFornecedor: optionalString(formData.get("cnpjFornecedor")),
    cpfPrestador: optionalString(formData.get("cpfPrestador")),
    dedutivel: optionalString(formData.get("dedutivel")),
  };
}

export function parseContaRecorrenteFormData(formData: FormData) {
  return {
    nome: formData.get("nome"),
    categoria: formData.get("categoria"),
    valor: formData.get("valor"),
    diaVencimento: formData.get("diaVencimento"),
    descricao: optionalString(formData.get("descricao")),
    ativo: optionalString(formData.get("ativo")),
  };
}

export function dataInputToDate(data: string) {
  const [year, month, day] = data.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function diaVencimentoParaData(mes: number, ano: number, dia: number) {
  const ultimoDia = new Date(ano, mes, 0).getDate();
  const diaAjustado = Math.min(dia, ultimoDia);
  return new Date(ano, mes - 1, diaAjustado, 12, 0, 0, 0);
}
