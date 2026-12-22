"use server";

import type { ModoOperacao } from "@/generated/prisma/client";
import { requireTenantUserAction } from "@/lib/auth-guards";
import {
  isModuloFixo,
  isModuloId,
  modulosAoTrocarModo,
  modulosEfetivos,
  modulosPadrao,
  normalizarModulos,
} from "@/lib/modulos-unidade";
import { respostasDiagnosticoSchema } from "@/lib/diagnostico-barbearia";
import { enviarBoasVindasPosPrimeiraEntrada } from "@/lib/boas-vindas-pos-entrada";
import { isMissaoId, lerMissoesPuladas } from "@/lib/missao-dashboard";
import { prisma } from "@/lib/prisma";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";

type Resultado = { success: boolean; message: string };

const MODOS = new Set<ModoOperacao>(["WALKIN", "AGENDAMENTO"]);

async function unidadeDoTenant(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return null;
  return prisma.unidade.findFirst({
    where: { id: unidadeId, accountId: account.id },
    select: {
      id: true,
      nicho: true,
      subSegmento: true,
      modoOperacao: true,
      modulosAtivos: true,
      diagnosticoRespostas: true,
    },
  });
}

function revalidarPainel(tenantSlug: string) {
  // Layout: a sidebar lê os módulos ativos.
  revalidatePath(getTenantAppPath(tenantSlug, ""), "layout");
}

/**
 * Pergunta de primeira vez (e troca em Configurações → Módulos). Na primeira
 * escolha preenche os módulos padrão; nas seguintes só a Agenda acompanha.
 */
export async function escolherModoOperacao(
  tenantSlug: string,
  modo: ModoOperacao,
): Promise<Resultado> {
  if (!MODOS.has(modo)) return { success: false, message: "Opção inválida." };
  const unidade = await unidadeDoTenant(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };

  let modulos: string[];
  if (unidade.modoOperacao === null) {
    modulos = modulosPadrao(modo);
  } else {
    modulos = modulosAoTrocarModo(unidade.modulosAtivos, modo);
  }

  await prisma.unidade.update({
    where: { id: unidade.id },
    data: { modoOperacao: modo, modulosAtivos: modulos },
  });
  if (
    unidade.modoOperacao === null &&
    respostasDiagnosticoSchema.safeParse(unidade.diagnosticoRespostas).success
  ) {
    await enviarBoasVindasPosPrimeiraEntrada(unidade.id).catch((error) =>
      console.error("[modulos] Falha no e-mail de boas-vindas:", error),
    );
  }
  revalidarPainel(tenantSlug);
  return { success: true, message: "Pronto." };
}

export async function alternarModulo(
  tenantSlug: string,
  moduloId: string,
  ativo: boolean,
): Promise<Resultado> {
  const unidade = await unidadeDoTenant(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };
  if (!isModuloId(moduloId, unidade.nicho)) {
    return { success: false, message: "Módulo inválido." };
  }
  if (!ativo && isModuloFixo(moduloId)) {
    return { success: false, message: "Esse módulo fica sempre ligado." };
  }

  // Pet shop sem escolha salva parte dos padrões do subsegmento.
  const atuais = (modulosEfetivos(unidade) ?? unidade.modulosAtivos).filter(
    (id) => id !== moduloId,
  );
  await prisma.unidade.update({
    where: { id: unidade.id },
    data: {
      modulosAtivos: normalizarModulos(
        ativo ? [...atuais, moduloId] : atuais,
        unidade.nicho,
      ),
    },
  });
  revalidarPainel(tenantSlug);
  return {
    success: true,
    message: ativo ? "Módulo ligado." : "Módulo desligado. Seus dados continuam salvos.",
  };
}

/** × na missão do dashboard: não mostra mais essa. */
export async function pularMissao(
  tenantSlug: string,
  missaoId: string,
): Promise<Resultado> {
  if (!isMissaoId(missaoId)) {
    return { success: false, message: "Missão inválida." };
  }
  const unidade = await unidadeDoTenant(tenantSlug);
  if (!unidade) return { success: false, message: "Unidade não encontrada." };

  const atual = await prisma.unidade.findUnique({
    where: { id: unidade.id },
    select: { missoesPuladas: true },
  });
  const puladas = lerMissoesPuladas(atual?.missoesPuladas);
  if (!puladas.includes(missaoId)) {
    await prisma.unidade.update({
      where: { id: unidade.id },
      data: { missoesPuladas: [...puladas, missaoId] },
    });
  }
  revalidarPainel(tenantSlug);
  return { success: true, message: "Ok." };
}
