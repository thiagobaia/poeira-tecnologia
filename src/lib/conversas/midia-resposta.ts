import "server-only";

const MOSTRA_NA_TELA = ["audio/", "image/", "video/"];

/** Entrega um arquivo de conversa: documento isolado, áudio e vídeo por pedaços (Range). */
export function respostaDeMidia(request: Request, buf: Buffer, mimeGuardado: string | null) {
  const mime = mimeGuardado ?? "application/octet-stream";
  const naTela = MOSTRA_NA_TELA.some((p) => mime.startsWith(p));
  const base: Record<string, string> = {
    "Content-Type": naTela || mime === "application/pdf" ? mime : "application/octet-stream",
    "Content-Disposition": naTela ? "inline" : "attachment",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  // Documento abre isolado; áudio, foto e vídeo não (o Safari não toca mídia com sandbox).
  if (!naTela) base["Content-Security-Policy"] = "sandbox; default-src 'none'";

  // O Safari só toca áudio/vídeo se o servidor entregar por pedaços (Range).
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const total = buf.length;
    let ini = range[1] ? Number(range[1]) : total - Number(range[2]);
    let fim = range[1] && range[2] ? Number(range[2]) : total - 1;
    ini = Math.max(0, ini);
    fim = Math.min(total - 1, fim);
    if (ini > fim || ini >= total) return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${total}` } });
    return new Response(new Uint8Array(buf.subarray(ini, fim + 1)), {
      status: 206,
      headers: { ...base, "Content-Range": `bytes ${ini}-${fim}/${total}`, "Content-Length": String(fim - ini + 1) },
    });
  }
  return new Response(new Uint8Array(buf), { headers: { ...base, "Content-Length": String(buf.length) } });
}
