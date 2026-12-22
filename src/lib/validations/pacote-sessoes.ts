import { z } from "zod";

export const criarPacoteSessoesSchema = z.object({
  clienteId: z.string().min(1, "Selecione o tutor."),
  petId: z.string().min(1, "Selecione o pet.").optional().nullable(),
  servicoId: z.string().min(1, "Selecione o serviço."),
  totalSessoes: z.coerce.number().int().min(1, "Informe pelo menos 1 sessão.").max(99),
  precoTotal: z.coerce.number().positive("Informe o preço do pacote."),
  validadePreset: z.enum(["none", "3m", "6m"]).optional(),
  validade: z.string().optional().nullable(),
  permiteUsarExpirado: z.boolean().optional(),
});

export type CriarPacoteSessoesInput = z.infer<typeof criarPacoteSessoesSchema>;
