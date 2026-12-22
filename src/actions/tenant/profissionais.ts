"use server";

import {
  MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO,
  profissionalTemHistoricoExterno,
  STATUS_AGENDAMENTO_HISTORICO_EXTERNO,
} from "@/lib/exclusao-historico";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { buildScopeWhere, buildScopeWhereWithLegacy, getUnidadeIdForCreate, resolveQueryScope } from "@/lib/unidade-scope";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { removeUploadedImage, saveUploadedImage } from "@/lib/uploads";
import {
  validarAlmocoProfissional,
  validarHorariosContraFuncionamento,
} from "@/lib/validations/profissional-horario";
import {
  dateToTimeString,
  parseProfissionalFormData,
  profissionalSchema,
  timeStringToDate,
} from "@/lib/validations/profissional";
import { revalidateTenantPublicPaths } from "@/lib/revalidate-unidade";
import { revalidatePath } from "next/cache";

export type ProfissionalActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const UPLOAD_SUBDIR = "profissionais";

function revalidateProfissionaisPaths(tenantSlug: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/profissionais"));
  revalidateTenantPublicPaths(tenantSlug);
}

async function handleFotoUpload(
  formData: FormData,
  removerFoto: boolean,
  fotoAtual: string | null,
): Promise<string | null> {
  const fotoFile = formData.get("foto");

  if (fotoFile instanceof File && fotoFile.size > 0) {
    if (fotoAtual) {
      await removeUploadedImage(fotoAtual, UPLOAD_SUBDIR);
    }

    return saveUploadedImage(fotoFile, UPLOAD_SUBDIR, "profissional");
  }

  if (removerFoto && fotoAtual) {
    await removeUploadedImage(fotoAtual, UPLOAD_SUBDIR);
    return null;
  }

  return fotoAtual;
}

function buildHorariosData(
  horarios: Array<{
    diaSemana: string;
    ativo: boolean;
    horaInicio: string;
    horaFim: string;
  }>,
) {
  return horarios
    .filter((horario) => horario.ativo)
    .map((horario) => ({
      diaSemana: horario.diaSemana as "SEG" | "TER" | "QUA" | "QUI" | "SEX" | "SAB" | "DOM",
      horaInicio: timeStringToDate(horario.horaInicio),
      horaFim: timeStringToDate(horario.horaFim),
    }));
}

async function validarHorariosProfissional(
  accountId: string,
  horarios: Array<{
    diaSemana: string;
    ativo: boolean;
    horaInicio: string;
    horaFim: string;
  }>,
  almocoAtivo: boolean,
  almocoInicio: string,
  almocoFim: string,
  segueHorarioUnidade: boolean,
): Promise<{ valido: true } | { valido: false; message: string }> {
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [horariosFuncionamento, unidade] = await Promise.all([
    prisma.horarioFuncionamento.findMany({
      where: scopeWhere,
    }),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId, ativa: true },
          select: { nicho: true },
        })
      : Promise.resolve(null),
  ]);

  if (segueHorarioUnidade) {
    // Sem funcionamento salvo ainda, o almoço só é conferido contra ele depois.
    const janelas =
      horariosFuncionamento.length > 0
        ? horariosFuncionamento.map((horario) => ({
            horaInicio: dateToTimeString(horario.horaInicio),
            horaFim: dateToTimeString(horario.horaFim),
          }))
        : [{ horaInicio: "00:00", horaFim: "23:59" }];
    return validarAlmocoProfissional(almocoAtivo, almocoInicio, almocoFim, janelas);
  }

  const validacaoHorarios = validarHorariosContraFuncionamento(
    horarios.map((horario) => ({
      diaSemana: horario.diaSemana as "SEG" | "TER" | "QUA" | "QUI" | "SEX" | "SAB" | "DOM",
      ativo: horario.ativo,
      horaInicio: horario.horaInicio,
      horaFim: horario.horaFim,
    })),
    horariosFuncionamento,
    unidade?.nicho,
  );

  if (!validacaoHorarios.valido) {
    return validacaoHorarios;
  }

  const horariosAtivos = horarios
    .filter((horario) => horario.ativo)
    .map((horario) => ({
      horaInicio: horario.horaInicio,
      horaFim: horario.horaFim,
    }));

  return validarAlmocoProfissional(
    almocoAtivo,
    almocoInicio,
    almocoFim,
    horariosAtivos,
  );
}

export async function criarProfissional(
  tenantSlug: string,
  _prevState: ProfissionalActionState,
  formData: FormData,
): Promise<ProfissionalActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const parsed = profissionalSchema.safeParse(parseProfissionalFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { nome, especialidade, ativo, removerFoto, horarios, segueHorarioUnidade, percentualComissao, almocoAtivo, almocoInicio, almocoFim, tipoPrestador, cpf, cnpj } =
    parsed.data;

  const validacaoHorarios = await validarHorariosProfissional(
    account.id,
    horarios,
    almocoAtivo,
    almocoInicio,
    almocoFim,
    segueHorarioUnidade,
  );

  if (!validacaoHorarios.valido) {
    return { success: false, message: validacaoHorarios.message };
  }

  try {
    const foto = await handleFotoUpload(formData, removerFoto, null);
    // Seguindo a unidade não guarda horário próprio: o funcionamento vale direto.
    const horariosData = segueHorarioUnidade ? [] : buildHorariosData(horarios);
    const unidadeId = await getUnidadeIdForCreate(account.id);

    await prisma.profissional.create({
      data: {
        accountId: account.id,
        unidadeId,
        nome,
        especialidade,
        ativo,
        foto,
        percentualComissao,
        almocoAtivo,
        almocoInicio: almocoAtivo ? almocoInicio : null,
        almocoFim: almocoAtivo ? almocoFim : null,
        tipoPrestador,
        cpf,
        cnpj,
        segueHorarioUnidade,
        horariosTrabalho: {
          create: horariosData,
        },
      },
    });

    revalidateProfissionaisPaths(tenantSlug);

    return {
      success: true,
      message: "Profissional criado com sucesso!",
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível criar o profissional. Tente novamente.";

    return { success: false, message };
  }
}

export async function editarProfissional(
  tenantSlug: string,
  _prevState: ProfissionalActionState,
  formData: FormData,
): Promise<ProfissionalActionState> {
  const { account } = await requireTenantUserAction(tenantSlug);

  const id = formData.get("id");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Profissional não encontrado." };
  }

  const parsed = profissionalSchema.safeParse(parseProfissionalFormData(formData));

  if (!parsed.success) {
    return {
      success: false,
      message: "Verifique os campos do formulário.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { nome, especialidade, ativo, removerFoto, horarios, segueHorarioUnidade, percentualComissao, almocoAtivo, almocoInicio, almocoFim, tipoPrestador, cpf, cnpj } =
    parsed.data;

  const validacaoHorarios = await validarHorariosProfissional(
    account.id,
    horarios,
    almocoAtivo,
    almocoInicio,
    almocoFim,
    segueHorarioUnidade,
  );

  if (!validacaoHorarios.valido) {
    return { success: false, message: validacaoHorarios.message };
  }

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const profissional = await prisma.profissional.findFirst({
      where: { id, ...scopeWhere },
    });

    if (!profissional) {
      return { success: false, message: "Profissional não encontrado." };
    }

    const foto = await handleFotoUpload(formData, removerFoto, profissional.foto);
    // Seguindo a unidade, o horário próprio guardado fica intocado para quando voltar a valer.
    const horariosData = buildHorariosData(horarios);

    await prisma.$transaction([
      ...(segueHorarioUnidade
        ? []
        : [prisma.horarioTrabalho.deleteMany({ where: { profissionalId: id } })]),
      prisma.profissional.update({
        where: { id },
        data: {
          nome,
          especialidade,
          ativo,
          foto,
          percentualComissao,
          almocoAtivo,
          almocoInicio: almocoAtivo ? almocoInicio : null,
          almocoFim: almocoAtivo ? almocoFim : null,
          tipoPrestador,
          cpf,
          cnpj,
          segueHorarioUnidade,
          ...(segueHorarioUnidade
            ? {}
            : { horariosTrabalho: { create: horariosData } }),
        },
      }),
    ]);

    revalidateProfissionaisPaths(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, `/profissionais/${id}/editar`));

    return {
      success: true,
      message: "Profissional atualizado com sucesso!",
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível atualizar o profissional. Tente novamente.";

    return { success: false, message };
  }
}

export async function voltarASeguirHorarioUnidade(
  tenantSlug: string,
  profissionalId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const profissional = await prisma.profissional.findFirst({
      where: { id: profissionalId, ...scopeWhere },
      select: { id: true },
    });

    if (!profissional) {
      return { success: false, message: "Profissional não encontrado." };
    }

    // O horário próprio continua guardado; só deixa de valer.
    await prisma.profissional.update({
      where: { id: profissionalId },
      data: { segueHorarioUnidade: true },
    });

    revalidateProfissionaisPaths(tenantSlug);
    revalidatePath(getTenantAppPath(tenantSlug, `/profissionais/${profissionalId}/editar`));

    return { success: true, message: "Agora segue o horário de funcionamento." };
  } catch {
    return { success: false, message: "Não foi possível atualizar o horário." };
  }
}

export async function alternarStatusProfissional(
  tenantSlug: string,
  profissionalId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const profissional = await prisma.profissional.findFirst({
      where: { id: profissionalId, ...scopeWhere },
    });

    if (!profissional) {
      return { success: false, message: "Profissional não encontrado." };
    }

    await prisma.profissional.update({
      where: { id: profissionalId },
      data: { ativo: !profissional.ativo },
    });

    revalidateProfissionaisPaths(tenantSlug);

    return {
      success: true,
      message: profissional.ativo
        ? "Profissional desativado."
        : "Profissional ativado com sucesso!",
    };
  } catch {
    return {
      success: false,
      message: "Não foi possível alterar o status do profissional.",
    };
  }
}

export async function excluirProfissional(
  tenantSlug: string,
  profissionalId: string,
): Promise<{ success: boolean; message: string }> {
  const { account } = await requireTenantUserAction(tenantSlug);

  try {
    const { scopeId, scopeType } = await resolveQueryScope(account.id);
    const scopeWhere = buildScopeWhereWithLegacy(account.id, scopeId, scopeType);

    const profissional = await prisma.profissional.findFirst({
      where: { id: profissionalId, ...scopeWhere },
      include: {
        _count: {
          select: {
            agendamentos: {
              where: { status: { in: STATUS_AGENDAMENTO_HISTORICO_EXTERNO } },
            },
          },
        },
      },
    });

    if (!profissional) {
      return { success: false, message: "Profissional não encontrado." };
    }

    if (profissionalTemHistoricoExterno(profissional._count.agendamentos)) {
      return {
        success: false,
        message: MENSAGEM_EXCLUSAO_HISTORICO_EXTERNO,
      };
    }

    if (profissional.foto) {
      await removeUploadedImage(profissional.foto, UPLOAD_SUBDIR);
    }

    await prisma.$transaction(async (tx) => {
      await tx.agendamento.deleteMany({
        where: { profissionalId, status: "CANCELADO" },
      });
      await tx.profissional.delete({ where: { id: profissionalId } });
    });

    revalidateProfissionaisPaths(tenantSlug);

    return { success: true, message: "Profissional excluído com sucesso." };
  } catch {
    return {
      success: false,
      message: "Não foi possível excluir o profissional. Tente novamente.",
    };
  }
}
