import { z } from "zod";

export const criarAtendimentoRapidoSchema = z
  .object({
    tipoEntrada: z.enum(["ENCAIXE", "PRESENCIAL"]),
    clienteModo: z.enum(["existente", "novo"]),
    clienteId: z.string().optional(),
    clienteNome: z.string().trim().optional(),
    clienteTelefone: z.string().trim().optional(),
    profissionalId: z.string().min(1, "Selecione um profissional."),
    servicoIds: z
      .array(z.string().min(1))
      .min(1, "Selecione pelo menos um serviço."),
    jaEmAtendimento: z.boolean().default(false),
    petId: z.string().optional(),
    petNome: z.string().trim().optional(),
    petRaca: z.string().trim().optional(),
    petPorte: z.string().trim().optional(),
    usarPacoteSessoes: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.clienteModo === "existente" && !data.clienteId) {
      ctx.addIssue({
        code: "custom",
        message: "Selecione um cliente.",
        path: ["clienteId"],
      });
    }

    if (data.clienteModo === "novo") {
      if (!data.clienteNome || data.clienteNome.length < 2) {
        ctx.addIssue({
          code: "custom",
          message: "Nome do cliente deve ter pelo menos 2 caracteres.",
          path: ["clienteNome"],
        });
      }

      if (!data.clienteTelefone || data.clienteTelefone.length < 8) {
        ctx.addIssue({
          code: "custom",
          message: "Telefone inválido.",
          path: ["clienteTelefone"],
        });
      }
    }
  });

export function parseCriarAtendimentoRapidoFormData(formData: FormData) {
  return {
    tipoEntrada: formData.get("tipoEntrada"),
    clienteModo: formData.get("clienteModo"),
    clienteId: formData.get("clienteId")?.toString() || undefined,
    clienteNome: formData.get("clienteNome")?.toString() || undefined,
    clienteTelefone: formData.get("clienteTelefone")?.toString() || undefined,
    profissionalId: formData.get("profissionalId"),
    servicoIds: formData
      .getAll("servicoIds")
      .map((v) => v.toString())
      .filter(Boolean),
    jaEmAtendimento: formData.get("jaEmAtendimento") === "true",
    petId: formData.get("petId")?.toString() || undefined,
    petNome: formData.get("petNome")?.toString() || undefined,
    petRaca: formData.get("petRaca")?.toString() || undefined,
    petPorte: formData.get("petPorte")?.toString() || undefined,
    usarPacoteSessoes: formData.get("usarPacoteSessoes") === "true",
  };
}
