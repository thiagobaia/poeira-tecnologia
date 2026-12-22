import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  contentTypeFromUploadPath,
  resolveUploadDiskPath,
} from "@/lib/uploads";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ compraId: string }> },
) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { compraId } = await context.params;
  const compra = await prisma.compraFerramenta.findFirst({
    where: {
      id: compraId,
      accountId: session.user.accountId,
      status: "PAGO",
    },
    include: {
      ferramenta: {
        include: {
          versoes: { orderBy: { criadoEm: "desc" }, take: 1 },
        },
      },
    },
  });

  if (!compra) {
    return NextResponse.json({ error: "Download indisponível." }, { status: 403 });
  }

  const versao = compra.ferramenta.versoes[0];
  if (!versao?.linkDownload) {
    return NextResponse.json({ error: "Nenhuma versão publicada." }, { status: 404 });
  }

  const link = versao.linkDownload.trim();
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
    return new NextResponse(webStream, {
      headers: {
        "Content-Type": contentTypeFromUploadPath(diskPath),
        "Content-Length": String(info.size),
        "Content-Disposition": `attachment; filename="${compra.ferramenta.slug}-${versao.versao}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Arquivo não encontrado." }, { status: 404 });
  }
}
