import type { ReactNode } from "react";

import { RodapeMarca } from "@/components/layout/topo-marca";
import type { RedeSocial } from "@/lib/redes-sociais-plataforma";
import { recursosLigados } from "@/lib/recursos";
import { segmentosLigados } from "@/lib/segmentos";
import { getSiteBrandLogos, type SiteBrandLogos } from "@/lib/site-config";
import { MARCA } from "@/marca";

/** Páginas públicas terminam com o mesmo rodapé da one page. */
export async function RodapeCeu({ children }: { logos?: SiteBrandLogos; redes?: RedeSocial[]; topo?: "claro" | "escuro"; children?: ReactNode }) {
  const [recursos, logos, segmentos] = await Promise.all([recursosLigados(), getSiteBrandLogos(), segmentosLigados()]);
  return (
    <div style={{ "--marca": MARCA.cor } as React.CSSProperties}>
      {children ? <div className="tp-cta">{children}</div> : null}
      <RodapeMarca logo={logos.logoTextoBranco} recursos={recursos} segmentos={segmentos} />
    </div>
  );
}
