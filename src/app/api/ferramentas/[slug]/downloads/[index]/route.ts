import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { auth } from "@/lib/auth";
import { downloadsDaFerramenta } from "@/lib/ferramentas";
import { prisma } from "@/lib/prisma";
import {
  contentTypeFromUploadPath,
  resolveUploadDiskPath,
} from "@/lib/uploads";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; index: string }> },
) {
  const { slug, index: indexRaw } = await context.params;
  const index = Number(indexRaw);
  if (!Number.isInteger(index) || index < 0) {
    return NextResponse.json({ error: "Download inválido." }, { status: 400 });
  }

  const ferramenta = await prisma.ferramenta.findUnique({
    where: { slug, ativa: true },
    select: { id: true, slug: true, downloadsJson: true },
  });
  if (!ferramenta) {
    return NextResponse.json({ error: "Ferramenta não encontrada." }, { status: 404 });
  }

  const downloads = downloadsDaFerramenta(ferramenta.downloadsJson);
  const item = downloads[index];
  if (!item) {
    return NextResponse.json({ error: "Download não encontrado." }, { status: 404 });
  }

  if (!item.gratuito) {
    const session = await auth();
    const accountId = session?.user?.accountId;
    if (!accountId) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }
    const compra = await prisma.compraFerramenta.findFirst({
      where: {
        accountId,
        ferramentaId: ferramenta.id,
        status: "PAGO",
      },
      select: { id: true },
    });
    if (!compra) {
      return NextResponse.json(
        { error: "Disponível apenas para quem comprou a ferramenta." },
        { status: 403 },
      );
    }
  }

  const link = item.url.trim();
  if (link.startsWith("http://") || link.startsWith("https://")) {
    return NextResponse.redirect(link);
  }

  const diskPath = resolveUploadDiskPath(link);
  if (!diskPath) {
    return NextResponse.json({ error: "Arquivo inválido." }, { status: 404 });
  }

  try {
    const info = await stat(diskPath);
    if (!info.isFile()) {
      return NextResponse.json({ error: "Arquivo inválido." }, { status: 404 });
    }
    const nodeStream = createReadStream(diskPath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    const safeName = item.label.replace(/[^\w.\-]+/g, "-").slice(0, 80) || ferramenta.slug;
    return new NextResponse(webStream, {
      headers: {
        "Content-Type": contentTypeFromUploadPath(diskPath),
        "Content-Length": String(info.size),
        "Content-Disposition": `attachment; filename="${safeName}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
  }
}
