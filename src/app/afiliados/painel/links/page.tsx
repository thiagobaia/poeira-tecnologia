import { redirect } from "next/navigation";

import { GeradorLink } from "@/components/afiliados/painel/gerador-link";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import { afiliadoDaSessao } from "@/lib/afiliados/painel";
import { destinosFixos, origemDosLinks, type DestinoLink } from "@/lib/afiliados/links";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";

export default async function LinksAfiliado() {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;

  const [config, ferramentas, salvos] = await Promise.all([
    getPlatformConfig(),
    prisma.ferramenta.findMany({
      where: { ativa: true, statusPublicacao: { not: "INATIVO" } },
      orderBy: [{ destaque: "desc" }, { nome: "asc" }],
      select: { slug: true, nome: true },
      take: 60,
    }),
    prisma.afiliadoLink.findMany({ where: { afiliadoId: afiliado.id }, orderBy: { criadoEm: "desc" } }),
  ]);

  const fixos = destinosFixos(config.nichosDisponiveis);
  const iFerramentas = fixos.findIndex((d) => d.id === "ferramentas");
  const destinos: DestinoLink[] = [
    ...fixos.slice(0, iFerramentas + 1),
    ...ferramentas.map((f) => ({ id: `f-${f.slug}`, grupo: "Ferramentas", rotulo: f.nome, caminho: `/ferramentas/${f.slug}` })),
    ...fixos.slice(iFerramentas + 1),
  ];

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Links" subtitulo="Um link por página e por anúncio, com UTMs e QR code." />
      <GeradorLink
        origem={origemDosLinks(afiliado.linkIndicacao)}
        codigo={afiliado.codigoIndicacao}
        destinos={destinos}
        salvos={salvos.map((s) => ({
          id: s.id,
          nome: s.nome,
          destino: s.destino,
          sub: s.sub,
          utm_source: s.utmSource,
          utm_medium: s.utmMedium,
          utm_campaign: s.utmCampaign,
          utm_content: s.utmContent,
          utm_term: s.utmTerm,
        }))}
      />
    </>
  );
}
