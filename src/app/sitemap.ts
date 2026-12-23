import { segmentosLigados } from "@/lib/segmentos";
import { MARCA } from "@/marca";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paginas = ["", "/planos", ...(await segmentosLigados()).map((s) => s.href as string)];
  if (MARCA.bonus.artigos) paginas.push("/artigos");
  if (MARCA.bonus.afiliados) paginas.push("/afiliados");
  return paginas.map((p) => ({ url: `https://${MARCA.dominio}${p}` }));
}
