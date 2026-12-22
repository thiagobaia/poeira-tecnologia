import {
  contentTypeFromUploadPath,
  resolveUploadDiskPath,
} from "@/lib/uploads";
import { readFile, stat } from "node:fs/promises";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments } = await context.params;
  const relativePath = segments.map((segment) => decodeURIComponent(segment)).join("/");

  if (!relativePath || relativePath.includes("..")) {
    return new NextResponse("Não encontrado", { status: 404 });
  }

  const diskPath = resolveUploadDiskPath(`/api/uploads/${relativePath}`);

  if (!diskPath) {
    return new NextResponse("Não encontrado", { status: 404 });
  }

  try {
    const fileStat = await stat(diskPath);

    if (!fileStat.isFile()) {
      return new NextResponse("Não encontrado", { status: 404 });
    }

    const buffer = await readFile(diskPath);
    const contentType = contentTypeFromUploadPath(diskPath);
    const isSvg = contentType === "image/svg+xml";
    const isRasterImage = contentType.startsWith("image/") && !isSvg;

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Length": String(fileStat.size),
      "Cache-Control": "public, max-age=3600, must-revalidate",
      "Last-Modified": fileStat.mtime.toUTCString(),
      "X-Content-Type-Options": "nosniff",
    };

    if (isSvg) {
      headers["Content-Security-Policy"] =
        "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    } else if (!isRasterImage) {
      headers["Content-Disposition"] = "attachment";
    }

    return new NextResponse(buffer, {
      status: 200,
      headers,
    });
  } catch {
    return new NextResponse("Não encontrado", { status: 404 });
  }
}
