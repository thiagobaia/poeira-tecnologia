import { prisma } from "@/lib/prisma";
import { normalizarCpf, validarCpf } from "@/lib/cpf";

/** Normaliza telefone para identidade global (apenas dígitos, prefixo 55 quando BR). */
export function normalizarTelefonePessoaGlobal(telefone: string): string {
  const digits = telefone.replace(/\D/g, "");

  if (digits.length === 0) {
    return "";
  }

  if (digits.startsWith("55") && digits.length >= 12) {
    return digits;
  }

  if (digits.length >= 10 && digits.length <= 11) {
    return `55${digits}`;
  }

  return digits;
}

/**
 * Resolve ou cria PessoaGlobal por CPF (prioritário) ou telefone.
 * Retorna o ID para vincular ao Cliente.
 */
export async function resolverPessoaGlobal(
  cpf: string | null | undefined,
  telefone: string,
): Promise<string> {
  const cpfNormalizado = cpf ? normalizarCpf(cpf) : null;
  const telefoneNormalizado = normalizarTelefonePessoaGlobal(telefone);

  if (cpfNormalizado) {
    if (!validarCpf(cpfNormalizado)) {
      throw new Error("CPF inválido.");
    }

    const pessoa = await prisma.pessoaGlobal.upsert({
      where: { cpf: cpfNormalizado },
      create: {
        cpf: cpfNormalizado,
        telefone: telefoneNormalizado || null,
      },
      update: {},
    });

    return pessoa.id;
  }

  if (!telefoneNormalizado) {
    throw new Error("Telefone inválido.");
  }

  const pessoa = await prisma.pessoaGlobal.upsert({
    where: { telefone: telefoneNormalizado },
    create: { telefone: telefoneNormalizado },
    update: {},
  });

  return pessoa.id;
}
