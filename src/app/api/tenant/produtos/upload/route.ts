import { resolveProdutosTenant } from "@/lib/produtos-api-server";
import { buildUploadPublicUrl, detectImageMimeFromMagicBytes } from "@/lib/uploads";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_SIZE = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  const auth = await resolveProdutosTenant(request);
  if (!auth) {
    return NextResponse.json({ error: "Acesso negado." }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Arquivo não enviado." }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Formato não suportado. Use JPG, PNG ou WebP." },
      { status: 400 },
    );
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "Arquivo muito grande. Limite: 2 MB." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageMimeFromMagicBytes(buffer);
  if (!detected || !ALLOWED_TYPES.has(detected)) {
    return NextResponse.json(
      { error: "Formato não suportado. Use JPG, PNG ou WebP." },
      { status: 400 },
    );
  }

  const originalName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  const ext =
    detected === "image/png" ? "png" : detected === "image/webp" ? "webp" : "jpg";
  const filename = `${Date.now()}-${originalName.replace(/\.[^.]+$/, "")}.${ext}`;

  const uploadDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    "produtos",
    auth.account.id,
  );
  await mkdir(uploadDir, { recursive: true });

  await writeFile(path.join(uploadDir, filename), buffer);

  const publicPath = buildUploadPublicUrl(`produtos/${auth.account.id}/${filename}`);

  return NextResponse.json({ path: publicPath });
}
