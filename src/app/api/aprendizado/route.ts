import { auth } from "@/lib/auth";
import { isNichoValue } from "@/lib/nicho";
import { prisma } from "@/lib/prisma";
import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const PAINEL_VALUES = [
  "TENANT",
  "DASHBOARD",
  "FERRAMENTAS",
  "SERVICOS",
  "AFILIADOS",
] as const;

type LearningPainelValue = (typeof PAINEL_VALUES)[number];

function isPainelValido(value: string | null): value is LearningPainelValue {
  return !!value && (PAINEL_VALUES as readonly string[]).includes(value);
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const painel = request.nextUrl.searchParams.get("painel");
  if (!isPainelValido(painel)) {
    return NextResponse.json({ error: "Painel inválido" }, { status: 400 });
  }

  const nichoParam = request.nextUrl.searchParams.get("nicho");

  const modulos = await prisma.learningModule.findMany({
    where: {
      painel,
      ativo: true,
      ...(painel === "TENANT"
        ? { nicho: isNichoValue(nichoParam) ? nichoParam : "BARBEARIA" }
        : {}),
    },
    orderBy: { ordem: "asc" },
    select: {
      id: true,
      titulo: true,
      descricao: true,
      videos: {
        where: { ativo: true },
        orderBy: { ordem: "asc" },
        select: {
          id: true,
          titulo: true,
          youtubeUrl: true,
          descricao: true,
          duracao: true,
          thumbnailUrl: true,
          progresso: {
            where: { userId: session.user.id },
            select: { completed: true },
          },
        },
      },
    },
  });

  return NextResponse.json({
    modulos: modulos.map((modulo) => ({
      id: modulo.id,
      titulo: modulo.titulo,
      descricao: modulo.descricao,
      videos: modulo.videos.map((video) => ({
        id: video.id,
        titulo: video.titulo,
        youtubeUrl: video.youtubeUrl,
        descricao: video.descricao,
        duracao: video.duracao,
        thumbnailUrl: video.thumbnailUrl,
        completed: video.progresso.some((p) => p.completed),
      })),
    })),
  });
}
