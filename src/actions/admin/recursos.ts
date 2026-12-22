"use server";

import { revalidatePath } from "next/cache";

import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { RECURSOS } from "@/lib/recursos";
import { MARCA } from "@/marca";

export async function alternarRecurso(id: string, ligar: boolean) {
  await requireSuperAdminAction();
  const recurso = RECURSOS.find((r) => r.id === id);
  if (!recurso || !MARCA.bonus[recurso.id]) throw new Error("Recurso fora do seu pacote.");
  if (ligar) await prisma.$executeRaw`delete from recursos_desligados where id = ${recurso.id}`;
  else await prisma.$executeRaw`insert into recursos_desligados (id) values (${recurso.id}) on conflict do nothing`;
  revalidatePath("/", "layout");
}
