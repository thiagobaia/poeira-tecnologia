import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const criarAgendamentoSchema = z
  .object({
    clienteModo: z.enum(["existente", "novo"]),
    clienteId: z.string().optional(),
    clienteNome: z.string().trim().optional(),
    clienteTelefone: z.string().trim().optional(),
    profissionalId: z.string().min(1, "Selecione um profissional."),
    servicoIds: z
      .array(z.string().min(1))
      .min(1, "Selecione pelo menos um serviço."),
    dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
    horaInicio: z
      .string()
      .trim()
      .regex(timeRegex, "Selecione um horário válido."),
    petId: z.string().optional(),
    petNome: z.string().trim().optional(),
    petRaca: z.string().trim().optional(),
    petPorte: z.string().trim().optional(),
    usarPacoteSessoes: z.boolean().optional(),
    enderecoBusca: z.string().trim().max(300).optional(),
    instrucoesEspeciais: z.string().trim().max(500).optional(),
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

export const remarcarAgendamentoSchema = z.object({
  agendamentoId: z.string().min(1),
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  horaInicio: z
    .string()
    .trim()
    .regex(timeRegex, "Selecione um horário válido."),
});

export const bloqueioRapidoSchema = z
  .object({
    profissionalId: z.string().min(1, "Selecione um profissional."),
    dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
    horaInicio: z
      .string()
      .trim()
      .regex(timeRegex, "Horário de início inválido."),
    horaFim: z
      .string()
      .trim()
      .regex(timeRegex, "Horário de fim inválido."),
    observacao: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.horaInicio >= data.horaFim) {
      ctx.addIssue({
        code: "custom",
        message: "O horário de fim deve ser depois do início.",
        path: ["horaFim"],
      });
    }
  });

export function parseCriarAgendamentoFormData(formData: FormData) {
  return {
    clienteModo: formData.get("clienteModo"),
    clienteId: formData.get("clienteId")?.toString() || undefined,
    clienteNome: formData.get("clienteNome")?.toString() || undefined,
    clienteTelefone: formData.get("clienteTelefone")?.toString() || undefined,
    profissionalId: formData.get("profissionalId"),
    servicoIds: formData
      .getAll("servicoIds")
      .map((v) => v.toString())
      .filter(Boolean),
    dateKey: formData.get("dateKey"),
    horaInicio: formData.get("horaInicio"),
    petId: formData.get("petId")?.toString() || undefined,
    petNome: formData.get("petNome")?.toString() || undefined,
    petRaca: formData.get("petRaca")?.toString() || undefined,
    petPorte: formData.get("petPorte")?.toString() || undefined,
    usarPacoteSessoes: formData.get("usarPacoteSessoes") === "true",
    enderecoBusca: formData.get("enderecoBusca")?.toString() || undefined,
    instrucoesEspeciais: formData.get("instrucoesEspeciais")?.toString() || undefined,
  };
}

export function parseRemarcarAgendamentoFormData(formData: FormData) {
  return {
    agendamentoId: formData.get("agendamentoId"),
    dateKey: formData.get("dateKey"),
    horaInicio: formData.get("horaInicio"),
  };
}

export function parseBloqueioRapidoFormData(formData: FormData) {
  return {
    profissionalId: formData.get("profissionalId"),
    dateKey: formData.get("dateKey"),
    horaInicio: formData.get("horaInicio"),
    horaFim: formData.get("horaFim"),
    observacao: formData.get("observacao")?.toString() || undefined,
  };
}
