import { MARCA } from "@/marca";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const paginas = ["", "/planos", "/sistema-para-barbearia", "/sistema-para-pet-shop", "/sistema-para-estetica"];
  if (MARCA.bonus.artigos) paginas.push("/artigos");
  if (MARCA.bonus.afiliados) paginas.push("/afiliados");
  return paginas.map((p) => ({ url: `https://${MARCA.dominio}${p}` }));
}
