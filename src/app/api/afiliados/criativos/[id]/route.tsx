import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { CRIATIVOS, FORMATOS, type Formato } from "@/lib/afiliados/criativos";
import { getPlatformConfig } from "@/lib/platform-config";

let fontes: Promise<[Buffer, Buffer]> | null = null;
function carregarFontes() {
  fontes ??= Promise.all([
    readFile(join(process.cwd(), "assets/og/bricolage-800.ttf")),
    readFile(join(process.cwd(), "assets/og/geist-mono-500.ttf")),
  ]);
  return fontes;
}

/** Foto de public/ como data URL JPEG/PNG (o gerador de imagem não lê webp). */
const cacheFotos = new Map<string, Promise<string>>();
function fotoDataUrl(caminho: string, largura: number): Promise<string> {
  const chave = `${caminho}@${largura}`;
  let p = cacheFotos.get(chave);
  if (!p) {
    p = (async () => {
      const arquivo = join(process.cwd(), "public", caminho.replace(/^\/+/, ""));
      // Com transparência (retratos dos chefes em webp) sai PNG; foto sem alfa sai JPEG.
      const png = caminho.endsWith(".png") || Boolean((await sharp(arquivo).metadata()).hasAlpha);
      const img = sharp(arquivo).resize({ width: largura, withoutEnlargement: false });
      const buf = png ? await img.png().toBuffer() : await img.jpeg({ quality: 86 }).toBuffer();
      return `data:image/${png ? "png" : "jpeg"};base64,${buf.toString("base64")}`;
    })();
    cacheFotos.set(chave, p);
  }
  return p;
}

/**
 * Criativo pronto do afiliado em PNG: ?f=quadrado (1080×1080) ou story
 * (1080×1920); &baixar=1 devolve como anexo. Pouco texto na arte (título e
 * chamada); o texto longo vai no anúncio (aba Materiais).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const dados = await afiliadoDaSessao();
  if (!dados) return new Response("Não autorizado", { status: 401 });
  const { id } = await params;
  const c = CRIATIVOS.find((x) => x.id === id);
  if (!c) return new Response("Criativo não encontrado", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const formato: Formato = sp.get("f") === "story" ? "story" : "quadrado";
  const { largura, altura } = FORMATOS[formato];
  const story = formato === "story";

  const [[display, mono], config, fotos] = await Promise.all([
    carregarFontes(),
    getPlatformConfig(),
    Promise.all(c.fotos.map((f) => fotoDataUrl(f, largura))),
  ]);
  const chamada = `Teste grátis por ${config.diasTrial} dias`;
  const tituloPx = story ? 104 : c.titulo.length > 40 ? 76 : 84;

  const central = false;
  const alturaFoto = story ? 1060 : 600;

  const imagem = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: central ? "linear-gradient(165deg, #1a45c4 0%, #1F5C3F 38%, #1a45c4 70%, #0b2370 100%)" : c.cores.fundo, color: c.cores.tinta, fontFamily: "Bricolage", position: "relative" }}>
        {central ? (
          <div
            style={{
              display: "flex",
              position: "relative",
              height: alturaFoto,
              alignItems: "flex-end",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            {fotos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={src}
                alt=""
                width={380}
                height={380}
                style={{ objectFit: "contain", marginLeft: i === 0 ? 0 : -90, marginBottom: i === 1 ? 0 : -24, zIndex: i === 1 ? 2 : 1 }}
              />
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", position: "relative", height: alturaFoto, overflow: "hidden" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fotos[0]} alt="" width={largura} height={alturaFoto} style={{ objectFit: "cover", width: largura, height: alturaFoto }} />
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 220, display: "flex", background: `linear-gradient(to bottom, transparent, ${c.cores.fundo})` }} />
          </div>
        )}

        <div
          style={{
            position: "absolute",
            top: 56,
            left: 64,
            display: "flex",
            padding: "12px 22px",
            borderRadius: 999,
            background: central ? "rgba(255,255,255,0.16)" : c.cores.fundo,
            color: central ? "#ffffff" : c.cores.tinta,
            fontFamily: "Mono",
            fontSize: 26,
            letterSpacing: 1,
            textTransform: "uppercase",
          }}
        >
          {c.selo}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: story ? "40px 72px 120px" : "8px 64px 56px" }}>
          <div style={{ display: "flex", fontSize: tituloPx, lineHeight: 1.02, letterSpacing: -3, maxWidth: story ? 940 : 960 }}>{c.titulo}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
            <div
              style={{
                display: "flex",
                padding: story ? "26px 40px" : "20px 32px",
                borderRadius: 18,
                background: c.cores.destaque,
                color: c.cores.sobreDestaque,
                fontSize: story ? 42 : 34,
                letterSpacing: -1,
              }}
            >
              {chamada}
            </div>
            <div style={{ display: "flex", fontFamily: "Mono", fontSize: story ? 32 : 28, opacity: 0.8 }}>poeira.tech</div>
          </div>
        </div>
      </div>
    ),
    {
      width: largura,
      height: altura,
      fonts: [
        { name: "Bricolage", data: display, weight: 800, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
    },
  );

  const headers = new Headers(imagem.headers);
  headers.set("Cache-Control", "private, max-age=3600");
  if (sp.get("baixar") === "1") headers.set("Content-Disposition", `attachment; filename="${c.id}-${formato}.png"`);
  return new Response(imagem.body, { status: 200, headers });
}
