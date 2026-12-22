import type { SiteHeaderProps } from "@/components/layout/site-header";
import { TopoMarca } from "@/components/layout/topo-marca";
import { recursosLigados } from "@/lib/recursos";

/** Páginas públicas usam o mesmo topo da one page. */
export async function SiteHeaderWrapper({ logos, heroEscuro }: SiteHeaderProps) {
  return (
    <>
      <TopoMarca logo={logos.logoTextoBranco} recursos={await recursosLigados()} />
      {heroEscuro ? null : <div className="tp-vao" aria-hidden />}
    </>
  );
}
