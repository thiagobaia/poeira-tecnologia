import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    videoId?: unknown;
    completed?: unknown;
  } | null;

  const videoId = typeof body?.videoId === "string" ? body.videoId : null;
  const completed = body?.completed === true;

  if (!videoId) {
    return NextResponse.json({ error: "videoId obrigatório" }, { status: 400 });
  }

  const video = await prisma.learningVideo.findUnique({
    where: { id: videoId },
    select: { id: true },
  });
  if (!video) {
    return NextResponse.json({ error: "Vídeo não encontrado" }, { status: 404 });
  }

  if (completed) {
    await prisma.learningProgress.upsert({
      where: { userId_videoId: { userId: session.user.id, videoId } },
      create: { userId: session.user.id, videoId, completed: true },
      update: { completed: true, completadoEm: new Date() },
    });
  } else {
    await prisma.learningProgress.deleteMany({
      where: { userId: session.user.id, videoId },
    });
  }

  return NextResponse.json({ success: true });
}
