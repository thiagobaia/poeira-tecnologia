import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { coresPreviaDaUnidade } from "@/lib/previa-site";
import { prisma } from "@/lib/prisma";
import { buildTenantOrigin } from "@/lib/tenant";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";

const LARGURA = 1080;
const ALTURA = 1920;

/** Fundo da arte: a cor do site sem gradiente (o Satori aceita, mas sem color-mix). */
function corSolida(cor: string, reserva: string) {
  return cor.startsWith("#") ? cor : reserva;
}

/**
 * /api/arte-story?slug=barbearia-do-ze — arte 1080x1920 pro story: nome do
 * negócio, "Agende pelo link" e o endereço, na cor de destaque do site.
 * Só o que o site público já mostra (nome e endereço).
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = (searchParams.get("slug") ?? "").trim().toLowerCase().slice(0, 63);
  const sub = slug
    ? await prisma.subdominio.findUnique({
        where: { slug },
        select: { unidades: { where: { ativa: true }, take: 1, select: { id: true, nome: true } } },
      })
    : null;
  const unidade = sub?.unidades[0];
  if (!unidade) return new Response("Não encontrado.", { status: 404 });

  const [cores, display] = await Promise.all([
    coresPreviaDaUnidade(unidade.id),
    readFile(join(process.cwd(), "assets/og/bricolage-800.ttf")),
  ]);
  const fundo = corSolida(cores.fundo, "#0d0c0b");
  const texto = corSolida(cores.texto, "#f2ece2");
  const link = buildTenantOrigin(slug, request.headers.get("host")).replace(/^https?:\/\//, "");
  const nome = unidade.nome;
  const tamanho = nome.length <= 12 ? 150 : nome.length <= 22 ? 118 : nome.length <= 34 ? 92 : 72;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          padding: "160px 90px",
          background: fundo,
          color: texto,
          fontFamily: "Bricolage",
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            width: 140,
            height: 10,
            borderRadius: 999,
            background: cores.destaque,
            marginBottom: 80,
          }}
        />
        <div style={{ display: "flex", fontSize: tamanho, lineHeight: 1.02, letterSpacing: -3 }}>
          {nome}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 110,
            padding: "34px 64px",
            borderRadius: 999,
            background: cores.destaque,
            color: cores.destaqueTexto,
            fontSize: 64,
          }}
        >
          Agende pelo link
        </div>
        <div style={{ display: "flex", marginTop: 56, fontSize: 46, opacity: 0.85 }}>{link}</div>
      </div>
    ),
    {
      width: LARGURA,
      height: ALTURA,
      fonts: [{ name: "Bricolage", data: display, weight: 800, style: "normal" }],
      headers: {
        "Content-Disposition": `attachment; filename="story-${slug}.png"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
