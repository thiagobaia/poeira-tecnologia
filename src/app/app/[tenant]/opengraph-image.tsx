import { semRecortes } from "@/lib/foto-recorte";
import { prisma } from "@/lib/prisma";
import { getClassicoTokens, resolveTemaSlug } from "@/lib/tenant-site-themes";
import { headers } from "next/headers";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Agende seu horário online";

/**
 * Imagem de link do site do cliente: o nome do negócio, sem a arte de
 * marketing da Poeira Tecnologia (que é herdada da raiz se este arquivo não existir).
 */
export default async function Image({ params }: { params: Promise<{ tenant: string }> }) {
  const { tenant } = await params;
  const sub = await prisma.subdominio
    .findUnique({
      where: { slug: tenant },
      select: {
        unidades: {
          where: { ativa: true },
          take: 1,
          select: {
            nome: true,
            nicho: true,
            tenantSiteConfigs: {
              select: { temaSlug: true, fotoCapa: true, fotosHero: true, paletaSlug: true, corAccent: true, baseClara: true },
            },
          },
        },
        account: { select: { nome: true } },
      },
    })
    .catch(() => null);
  const nome = sub?.unidades[0]?.nome ?? sub?.account?.nome ?? "Agende online";
  const display = await readFile(join(process.cwd(), "assets/og/bricolage-800.ttf"));
  const tamanho = nome.length <= 18 ? 104 : nome.length <= 32 ? 84 : 64;

  // Clássico com foto: a foto do topo com o nome numa faixa de papel.
  const unidade = sub?.unidades[0];
  const config = unidade?.tenantSiteConfigs;
  const fotoTopo =
    semRecortes([config?.fotoCapa ?? "", ...(config?.fotosHero ?? [])])[0] ?? null;
  const host = (await headers()).get("host");
  if (
    unidade &&
    fotoTopo &&
    host &&
    resolveTemaSlug(config?.temaSlug, unidade.nicho) === "classico"
  ) {
    const protocolo = host.includes("localhost") ? "http" : "https";
    const fotoUrl = new URL(fotoTopo, `${protocolo}://${host}`).toString();
    const cores = getClassicoTokens(config?.paletaSlug, config?.corAccent, config?.baseClara);
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: cores.base }}>
          <img src={fotoUrl} alt="" width={1200} height={430} style={{ width: 1200, height: 430, objectFit: "cover" }} />
          <div
            style={{
              display: "flex",
              flex: 1,
              alignItems: "center",
              padding: "0 64px",
              borderTop: `10px solid ${cores.destaque}`,
              color: cores.baseInk,
              fontFamily: "Bricolage",
              fontSize: Math.min(tamanho, 84),
              lineHeight: 1,
              letterSpacing: "-0.03em",
            }}
          >
            {nome}
          </div>
        </div>
      ),
      {
        ...size,
        fonts: [{ name: "Bricolage", data: display, weight: 800, style: "normal" }],
      },
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "radial-gradient(90% 90% at 100% 100%, #2a2723, #111111 65%)",
          color: "#f4f1ea",
          fontFamily: "Bricolage",
        }}
      >
        <span style={{ fontSize: tamanho, lineHeight: 1.04, letterSpacing: "-0.035em", maxWidth: 1040 }}>
          {nome}
        </span>
        <span style={{ marginTop: 28, fontSize: 40, color: "#d2cbbf", letterSpacing: "-0.02em" }}>
          Agende seu horário online
        </span>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Bricolage", data: display, weight: 800, style: "normal" }],
    },
  );
}
