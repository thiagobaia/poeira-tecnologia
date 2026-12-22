"use server";

import {
  calcularDiagnostico,
  respostasDiagnosticoSchema,
} from "@/lib/diagnostico-barbearia";
import { resumoVagasFundador, type ResumoVagasFundador } from "@/lib/plano-fundador";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const entradaSchema = z.object({
  origem: z
    .string()
    .trim()
    .regex(/^(landing-barbearia|artigo-[a-z0-9-]{1,180})$/),
  sessaoId: z.string().trim().min(8).max(64),
  nome: z.string().trim().min(2).max(60),
  respostas: respostasDiagnosticoSchema,
});

export type SalvarQuizState = {
  /** Vagas do Fundador no momento do resultado (null = sem oferta). */
  fundador: ResumoVagasFundador | null;
};

/**
 * Salva todo diagnóstico concluído (com ou sem conta) e devolve as vagas do
 * Fundador pra tela decidir qual CTA mostrar. Nunca falha pro usuário.
 */
export async function salvarQuizResponse(entrada: unknown): Promise<SalvarQuizState> {
  const parsed = entradaSchema.safeParse(entrada);
  if (parsed.success) {
    const { origem, sessaoId, nome, respostas } = parsed.data;
    const c = calcularDiagnostico(respostas);
    try {
      await prisma.quizResponse.create({
        data: {
          origem,
          sessaoId,
          nome,
          respostas,
          resultadoLucroOtimista: c.lucroEstimado.toFixed(2),
          resultadoLucroProvavel: c.lucroProvavel.toFixed(2),
        },
      });
    } catch (error) {
      console.error("[quiz] Falha ao salvar resposta:", error);
    }
  }

  return consultarVagasFundador();
}

/** Só as vagas — usado quando o resultado salvo no navegador é reaberto. */
export async function consultarVagasFundador(): Promise<SalvarQuizState> {
  try {
    const vagas = await resumoVagasFundador();
    return { fundador: vagas.total > 0 && vagas.restantes > 0 ? vagas : null };
  } catch (error) {
    console.error("[quiz] Falha ao ler vagas do Fundador:", error);
    return { fundador: null };
  }
}
