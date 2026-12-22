export type AspectoPortfolio = "1:1" | "3:4";

const MAX_WIDTH = 1200;
const QUALITY = 0.8;
const TIPOS_ACEITOS = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validarArquivoPortfolio(file: File): string | null {
  if (!TIPOS_ACEITOS.has(file.type)) {
    return "Formato não suportado. Use JPG, PNG ou WebP.";
  }
  if (file.size > 5 * 1024 * 1024) {
    return "Imagem muito grande. O limite é 5 MB.";
  }
  return null;
}

function ratioFor(aspecto: AspectoPortfolio) {
  return aspecto === "3:4" ? 3 / 4 : 1;
}

export async function otimizarFotoPortfolio(
  file: File,
  aspecto: AspectoPortfolio,
): Promise<File> {
  const erro = validarArquivoPortfolio(file);
  if (erro) throw new Error(erro);

  const bitmap = await createImageBitmap(file);
  const targetRatio = ratioFor(aspecto);

  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  const currentRatio = sw / sh;

  if (currentRatio > targetRatio) {
    sw = Math.round(sh * targetRatio);
    sx = Math.round((bitmap.width - sw) / 2);
  } else if (currentRatio < targetRatio) {
    sh = Math.round(sw / targetRatio);
    sy = Math.round((bitmap.height - sh) / 2);
  }

  let outW = sw;
  let outH = sh;
  if (outW > MAX_WIDTH) {
    outH = Math.round((MAX_WIDTH / outW) * outH);
    outW = MAX_WIDTH;
  }

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Não foi possível processar a imagem.");
  }
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, outW, outH);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Não foi possível compactar a imagem."));
      },
      "image/jpeg",
      QUALITY,
    );
  });

  const base = file.name.replace(/\.[^.]+$/, "") || "portfolio";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}
