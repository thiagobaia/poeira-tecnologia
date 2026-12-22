import { ComercialDashboard } from "@/components/comercial/comercial-dashboard";
import {
  carregarMetricasComercialPara,
  requireComercialOuAdmin,
} from "@/lib/campanhas";
import { prisma } from "@/lib/prisma";

export default async function ComercialPage() {
  const sessao = await requireComercialOuAdmin();
  const [metricas, profissional] = await Promise.all([
    carregarMetricasComercialPara(sessao),
    prisma.profissionalPlataforma.findFirst({
      where: { userId: sessao.userId, ativo: true },
      select: {
        cidade: true,
        estado: true,
        latitude: true,
        longitude: true,
      },
    }),
  ]);

  return (
    <ComercialDashboard
      nome={sessao.nome.split(" ")[0] ?? sessao.nome}
      isSuperAdmin={metricas.isSuperAdmin}
      ativas={metricas.ativas}
      aguardando={metricas.aguardando}
      rascunhos={metricas.rascunhos}
      proxima={metricas.proxima}
      ativasLista={metricas.ativasLista}
      aguardandoLista={metricas.aguardandoLista}
      rascunhosLista={metricas.rascunhosLista}
      performance={metricas.performance}
      ultimaAguardandoEm={metricas.ultimaAguardandoEm}
      atividadeRecente={metricas.atividadeRecente}
      localizacao={{
        cidade: profissional?.cidade ?? null,
        estado: profissional?.estado ?? null,
        latitude: profissional?.latitude ?? null,
        longitude: profissional?.longitude ?? null,
      }}
    />
  );
}
