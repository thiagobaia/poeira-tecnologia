import { Inicio } from "@/components/inicio/inicio";
import { MARCA } from "@/marca";
import { obterPlanosVitrine } from "@/lib/planos-vitrine";
import { getPlatformConfig } from "@/lib/platform-config";
import { recursosLigados } from "@/lib/recursos";
import { getSiteBrandLogos } from "@/lib/site-config";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: `${MARCA.empresa}: sistema para barbearia, pet shop e estética` },
  description: "Seu site, agendamento online, clientes e financeiro num sistema só. Teste grátis, sem cartão.",
};

export default async function Pagina() {
  const [config, planos, logos, recursos] = await Promise.all([
    getPlatformConfig(),
    obterPlanosVitrine().catch(() => []),
    getSiteBrandLogos(),
    recursosLigados(),
  ]);
  return (
    <Inicio
      logo={logos.logoTextoBranco}
      diasTrial={config.diasTrial}
      recursos={recursos}
      planos={planos.map((p) => ({
        id: p.id,
        nome: p.nome,
        preco: Number(p.preco),
        descricao: p.features.join(" · "),
        destaque: p.destaque,
      }))}
    />
  );
}
