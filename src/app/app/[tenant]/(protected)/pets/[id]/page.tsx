import type { ClienteHistoricoItem } from "@/actions/tenant/clientes";
import { PetPerfil } from "@/components/tenant/pets/pet-perfil";
import { formatarHora, toDateKeyBR } from "@/lib/agenda-date";
import { STATUS_AGENDAMENTO_LABELS } from "@/lib/agenda-status";
import { getNomeServicos, getServicosDoAgendamento } from "@/lib/agendamento-servicos";
import { requireTenantUser } from "@/lib/auth-guards";
import { formatarData } from "@/lib/format";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

type PetFichaPageProps = {
  params: Promise<{ tenant: string; id: string }>;
};

export default async function PetFichaPage({ params }: PetFichaPageProps) {
  const { tenant, id } = await params;
  const { account } = await requireTenantUser(tenant);
  const unidade = await resolvePetshopUnidade(account.id);
  if (!unidade) notFound();

  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const pet = await prisma.pet.findFirst({
    where: { id, unidadeId: unidade.id },
    include: {
      cliente: {
        select: { id: true, nome: true, telefone: true, email: true },
      },
      vacinas: { orderBy: { dataAplicacao: "desc" } },
      agendamentos: {
        include: {
          profissional: { select: { nome: true } },
          servico: true,
          itens: { include: { servico: true } },
        },
        orderBy: { dataHoraInicio: "desc" },
      },
    },
  });

  if (!pet) notFound();

  const historico: ClienteHistoricoItem[] = pet.agendamentos.map((a) => ({
    id: a.id,
    dia: toDateKeyBR(a.dataHoraInicio),
    data: formatarData(a.dataHoraInicio),
    horario: formatarHora(a.dataHoraInicio),
    servicoNome: getNomeServicos(a),
    profissionalNome: a.profissional.nome,
    status: a.status,
    statusLabel: STATUS_AGENDAMENTO_LABELS[a.status],
    cobertoPlano: getServicosDoAgendamento(a).some((s) => s.cobertoPlano),
    precoCobrado: Number(a.precoCobrado),
  }));

  return (
    <PetPerfil
      tenantSlug={tenant}
      basePath={basePath}
      hoje={toDateKeyBR(new Date())}
      historico={historico}
      vacinas={pet.vacinas.map((v) => ({
        id: v.id,
        nome: v.nome,
        dataAplicacao: v.dataAplicacao.toISOString(),
        proximaDose: v.proximaDose?.toISOString() ?? null,
        veterinario: v.veterinario,
        observacoes: v.observacoes,
      }))}
      pet={{
        id: pet.id,
        nome: pet.nome,
        raca: pet.raca,
        porte: pet.porte,
        peso: pet.peso,
        nascimento: pet.nascimento?.toISOString() ?? null,
        sexo: pet.sexo,
        temperamento: pet.temperamento,
        alergias: pet.alergias,
        observacoes: pet.observacoes,
        fotoUrl: pet.fotoUrl,
        tutor: { id: pet.cliente.id, nome: pet.cliente.nome, telefone: pet.cliente.telefone },
      }}
    />
  );
}
