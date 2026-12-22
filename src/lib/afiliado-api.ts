import type { Afiliado } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireAfiliadoApi(): Promise<{ afiliado: Afiliado } | null> {
  const session = await auth();

  if (!session?.user) {
    return null;
  }

  const afiliado = await prisma.afiliado.findFirst({
    where: { userId: session.user.id },
  });

  if (!afiliado) {
    return null;
  }

  return { afiliado };
}
