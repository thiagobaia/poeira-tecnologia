import { respostasDiagnosticoSchema } from "@/lib/diagnostico-barbearia";
import { servicosPorUso, type ServicoRegistro } from "@/lib/painel-dinheiro";
import { prisma } from "@/lib/prisma";

/**
 * Painel novo ("dinheiro primeiro"): toda barbearia usa, venha do quiz ou do
 * cadastro tradicional — o sistema é um só. As respostas do diagnóstico, quando
 * existem, só acrescentam a projeção; não decidem qual painel o dono vê.
 */
export function usaPainelNovo(unidade: {
  nicho: string | null;
  diagnosticoRespostas: unknown;
}): boolean {
  return (
    unidade.nicho === "BARBEARIA" ||
    respostasDiagnosticoSchema.safeParse(unidade.diagnosticoRespostas).success
  );
}

/**
 * Unidade no painel novo: os módulos pulam welcome/jornada e mostram empty
 * state simples com o registro rápido do painel. null = jornada antiga
 * (demais nichos).
 */
export async function getUnidadeDiagnostico(
  accountId: string,
  unidadeId: string | null | undefined,
): Promise<{ unidadeId: string; servicos: ServicoRegistro[] } | null> {
  if (!unidadeId) return null;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId },
    select: { id: true, nicho: true, diagnosticoRespostas: true },
  });
  if (!unidade || !usaPainelNovo(unidade)) return null;
  return { unidadeId: unidade.id, servicos: await servicosPorUso(unidade.id) };
}

/** Só a flag: a unidade usa o painel novo? */
export async function isUnidadeDiagnostico(
  accountId: string,
  unidadeId: string | null | undefined,
): Promise<boolean> {
  if (!unidadeId) return false;
  const unidade = await prisma.unidade.findFirst({
    where: { id: unidadeId, accountId },
    select: { nicho: true, diagnosticoRespostas: true },
  });
  return Boolean(unidade && usaPainelNovo(unidade));
}
