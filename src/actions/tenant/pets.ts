"use server";

import { requireTenantUserAction } from "@/lib/auth-guards";
import { formatarHora } from "@/lib/agenda-date";
import { STATUS_AGENDAMENTO_LABELS } from "@/lib/agenda-status";
import { getNomeServicos } from "@/lib/agendamento-servicos";
import { formatarData } from "@/lib/format";
import { petTemVacinaAtrasada } from "@/lib/petshop";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import { getTenantAppPath } from "@/lib/tenant-paths";
import {
  removeUploadedImage,
  saveUploadedImage,
} from "@/lib/uploads";
import {
  parsePetFormData,
  parseVacinaFormData,
  petRapidoSchema,
  petSchema,
  petUpdateSchema,
  vacinaSchema,
} from "@/lib/validations/pet";
import { revalidatePath } from "next/cache";

export type PetActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
  petId?: string;
};

const UPLOAD_SUBDIR = "pets";

const initialFail = (message: string, fieldErrors?: Record<string, string[]>): PetActionState => ({
  success: false,
  message,
  fieldErrors,
});

function revalidatePetPaths(tenantSlug: string, petId?: string, clienteId?: string) {
  revalidatePath(getTenantAppPath(tenantSlug, "/pets"));
  revalidatePath(getTenantAppPath(tenantSlug, "/clientes"));
  if (petId) {
    revalidatePath(getTenantAppPath(tenantSlug, `/pets/${petId}`));
    revalidatePath(getTenantAppPath(tenantSlug, `/pets/${petId}/editar`));
  }
  if (clienteId) {
    revalidatePath(getTenantAppPath(tenantSlug, `/clientes/${clienteId}/editar`));
  }
}

async function requirePetshopContext(tenantSlug: string) {
  const { account } = await requireTenantUserAction(tenantSlug);
  const unidade = await resolvePetshopUnidade(account.id);
  if (!unidade) {
    return {
      ok: false as const,
      message: "Pets estão disponíveis apenas para unidades petshop.",
    };
  }
  return { ok: true as const, account, unidade };
}

async function findOwnedPet(unidadeId: string, petId: string) {
  return prisma.pet.findFirst({
    where: { id: petId, unidadeId },
  });
}

async function findOwnedCliente(
  accountId: string,
  unidadeId: string,
  clienteId: string,
) {
  return prisma.cliente.findFirst({
    where: {
      id: clienteId,
      accountId,
      OR: [{ unidadeId }, { unidadeId: null }],
    },
  });
}

async function handleFotoUpload(
  formData: FormData,
  removerFoto: boolean,
  fotoAtual: string | null,
): Promise<string | null> {
  const foto = formData.get("foto");

  if (foto instanceof File && foto.size > 0) {
    if (fotoAtual) {
      await removeUploadedImage(fotoAtual, UPLOAD_SUBDIR);
    }
    return saveUploadedImage(foto, UPLOAD_SUBDIR, "pet");
  }

  if (removerFoto && fotoAtual) {
    await removeUploadedImage(fotoAtual, UPLOAD_SUBDIR);
    return null;
  }

  return fotoAtual;
}

export async function criarPet(
  tenantSlug: string,
  _prevState: PetActionState,
  formData: FormData,
): Promise<PetActionState> {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return initialFail(ctx.message);

  const parsed = petSchema.safeParse(parsePetFormData(formData));
  if (!parsed.success) {
    return initialFail(
      "Verifique os campos do formulário.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const data = parsed.data;

  try {
    let clienteId = data.clienteId ?? null;

    if (clienteId) {
      const tutor = await findOwnedCliente(
        ctx.account.id,
        ctx.unidade.id,
        clienteId,
      );
      if (!tutor) {
        return initialFail("Tutor não encontrado nesta unidade.", {
          clienteId: ["Tutor inválido."],
        });
      }
    } else {
      const pessoaGlobalId = await resolverPessoaGlobal(
        null,
        data.tutorTelefone!,
      );
      const novoTutor = await prisma.cliente.create({
        data: {
          accountId: ctx.account.id,
          unidadeId: ctx.unidade.id,
          nome: data.tutorNome!.trim(),
          telefone: data.tutorTelefone!,
          pessoaGlobalId,
          criadoPor: "RECEPCAO",
        },
      });
      clienteId = novoTutor.id;
    }

    const fotoUrl = await handleFotoUpload(formData, false, null);

    const pet = await prisma.pet.create({
      data: {
        clienteId,
        unidadeId: ctx.unidade.id,
        nome: data.nome,
        raca: data.raca ?? null,
        porte: data.porte ?? null,
        peso: data.peso ?? null,
        nascimento: data.nascimento ?? null,
        sexo: data.sexo ?? null,
        temperamento: data.temperamento ?? null,
        alergias: data.alergias ?? null,
        observacoes: data.observacoes ?? null,
        fotoUrl,
      },
    });

    revalidatePetPaths(tenantSlug, pet.id, clienteId);

    return {
      success: true,
      message: "Pet cadastrado com sucesso!",
      petId: pet.id,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("Imagem")) {
      return initialFail(error.message);
    }
    return initialFail("Não foi possível cadastrar o pet. Tente novamente.");
  }
}

export async function atualizarPet(
  tenantSlug: string,
  petId: string,
  _prevState: PetActionState,
  formData: FormData,
): Promise<PetActionState> {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return initialFail(ctx.message);

  const pet = await findOwnedPet(ctx.unidade.id, petId);
  if (!pet) {
    return initialFail("Pet não encontrado.");
  }

  const parsed = petUpdateSchema.safeParse(parsePetFormData(formData));
  if (!parsed.success) {
    return initialFail(
      "Verifique os campos do formulário.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const data = parsed.data;

  try {
    const tutor = await findOwnedCliente(
      ctx.account.id,
      ctx.unidade.id,
      data.clienteId,
    );
    if (!tutor) {
      return initialFail("Tutor não encontrado nesta unidade.", {
        clienteId: ["Tutor inválido."],
      });
    }

    const fotoUrl = await handleFotoUpload(
      formData,
      Boolean(data.removerFoto),
      pet.fotoUrl,
    );

    await prisma.pet.update({
      where: { id: pet.id },
      data: {
        clienteId: tutor.id,
        nome: data.nome,
        raca: data.raca ?? null,
        porte: data.porte ?? null,
        peso: data.peso ?? null,
        nascimento: data.nascimento ?? null,
        sexo: data.sexo ?? null,
        temperamento: data.temperamento ?? null,
        alergias: data.alergias ?? null,
        observacoes: data.observacoes ?? null,
        fotoUrl,
      },
    });

    revalidatePetPaths(tenantSlug, pet.id, tutor.id);

    return { success: true, message: "Pet atualizado com sucesso!", petId: pet.id };
  } catch (error) {
    if (error instanceof Error && error.message.includes("Imagem")) {
      return initialFail(error.message);
    }
    return initialFail("Não foi possível atualizar o pet. Tente novamente.");
  }
}

export async function excluirPet(tenantSlug: string, petId: string) {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return { success: false, message: ctx.message };

  const pet = await findOwnedPet(ctx.unidade.id, petId);
  if (!pet) {
    return { success: false, message: "Pet não encontrado." };
  }

  if (pet.fotoUrl) {
    await removeUploadedImage(pet.fotoUrl, UPLOAD_SUBDIR);
  }

  await prisma.pet.delete({ where: { id: pet.id } });
  revalidatePetPaths(tenantSlug, pet.id, pet.clienteId);

  return { success: true, message: "Pet excluído." };
}

export async function adicionarVacina(
  tenantSlug: string,
  petId: string,
  _prevState: PetActionState,
  formData: FormData,
): Promise<PetActionState> {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return initialFail(ctx.message);

  const pet = await findOwnedPet(ctx.unidade.id, petId);
  if (!pet) return initialFail("Pet não encontrado.");

  const parsed = vacinaSchema.safeParse(parseVacinaFormData(formData));
  if (!parsed.success) {
    return initialFail(
      "Verifique os dados da vacina.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const data = parsed.data;

  await prisma.petVacina.create({
    data: {
      petId: pet.id,
      nome: data.nome,
      dataAplicacao: data.dataAplicacao,
      proximaDose: data.proximaDose ?? null,
      veterinario: data.veterinario ?? null,
      observacoes: data.observacoes ?? null,
    },
  });

  revalidatePetPaths(tenantSlug, pet.id, pet.clienteId);
  return { success: true, message: "Vacina registrada." };
}

export async function removerVacina(tenantSlug: string, vacinaId: string) {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return { success: false, message: ctx.message };

  const vacina = await prisma.petVacina.findFirst({
    where: {
      id: vacinaId,
      pet: { unidadeId: ctx.unidade.id },
    },
    select: { id: true, petId: true, pet: { select: { clienteId: true } } },
  });

  if (!vacina) {
    return { success: false, message: "Vacina não encontrada." };
  }

  await prisma.petVacina.delete({ where: { id: vacina.id } });
  revalidatePetPaths(tenantSlug, vacina.petId, vacina.pet.clienteId);
  return { success: true, message: "Vacina removida." };
}

export async function buscarPetsDoCliente(tenantSlug: string, clienteId: string) {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return [];

  const tutor = await findOwnedCliente(ctx.account.id, ctx.unidade.id, clienteId);
  if (!tutor) return [];

  const pets = await prisma.pet.findMany({
    where: { clienteId, unidadeId: ctx.unidade.id },
    include: { vacinas: { select: { nome: true, dataAplicacao: true, proximaDose: true } } },
    orderBy: { nome: "asc" },
  });

  return pets.map((pet) => ({
    id: pet.id,
    nome: pet.nome,
    raca: pet.raca,
    porte: pet.porte,
    fotoUrl: pet.fotoUrl,
    temperamento: pet.temperamento,
    vacinaAtrasada: petTemVacinaAtrasada(pet.vacinas),
  }));
}

export async function criarPetRapido(
  tenantSlug: string,
  input: { clienteId: string; nome: string; raca: string; porte: string },
): Promise<{
  success: boolean;
  message: string;
  pet?: {
    id: string;
    nome: string;
    raca: string | null;
    porte: string | null;
    fotoUrl: string | null;
  };
}> {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return { success: false, message: ctx.message };

  const parsed = petRapidoSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: parsed.error.issues[0]?.message ?? "Verifique os dados do pet.",
    };
  }

  const tutor = await findOwnedCliente(
    ctx.account.id,
    ctx.unidade.id,
    parsed.data.clienteId,
  );
  if (!tutor) {
    return { success: false, message: "Tutor não encontrado nesta unidade." };
  }

  const pet = await prisma.pet.create({
    data: {
      clienteId: tutor.id,
      unidadeId: ctx.unidade.id,
      nome: parsed.data.nome,
      raca: parsed.data.raca,
      porte: parsed.data.porte,
    },
  });

  revalidatePetPaths(tenantSlug, pet.id, tutor.id);

  return {
    success: true,
    message: "Pet cadastrado.",
    pet: {
      id: pet.id,
      nome: pet.nome,
      raca: pet.raca,
      porte: pet.porte,
      fotoUrl: pet.fotoUrl,
    },
  };
}

export type PetFichaAgendamento = {
  id: string;
  data: string;
  horario: string;
  servicoNome: string;
  profissionalNome: string;
  status: string;
  statusLabel: string;
};

export async function buscarHistoricoPet(tenantSlug: string, petId: string) {
  const ctx = await requirePetshopContext(tenantSlug);
  if (!ctx.ok) return [];

  const pet = await findOwnedPet(ctx.unidade.id, petId);
  if (!pet) return [];

  const agendamentos = await prisma.agendamento.findMany({
    where: { petId: pet.id, unidadeId: ctx.unidade.id },
    include: {
      profissional: { select: { nome: true } },
      servico: true,
      itens: { include: { servico: true } },
    },
    orderBy: { dataHoraInicio: "desc" },
  });

  return agendamentos.map((agendamento) => ({
    id: agendamento.id,
    data: formatarData(agendamento.dataHoraInicio),
    horario: formatarHora(agendamento.dataHoraInicio),
    servicoNome: getNomeServicos(agendamento),
    profissionalNome: agendamento.profissional.nome,
    status: agendamento.status,
    statusLabel: STATUS_AGENDAMENTO_LABELS[agendamento.status],
  })) satisfies PetFichaAgendamento[];
}
