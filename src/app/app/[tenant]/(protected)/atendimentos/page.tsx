import { AtendimentosRouteShell } from "@/components/tenant/atendimentos-route-shell";
import { RegistroRapidoVazio } from "@/components/tenant/registro-rapido-vazio";
import { buscarAtendimentosHoje } from "@/actions/tenant/atendimentos";
import { requireTenantUser } from "@/lib/auth-guards";
import { getHorarioConfig } from "@/lib/horario-config";
import { isNichoPetshop } from "@/lib/nicho";
import { resolveAtendimentosWelcomeState } from "@/lib/atendimentos-welcome-config";
import { prisma } from "@/lib/prisma";
import { getUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { EstadiasHoje } from "@/components/tenant/hospedagem/estadias-hoje";
import { toDateKeyBR } from "@/lib/agenda-date";
import { HotelAbas } from "@/components/tenant/hospedagem/hotel-abas";
import { resolveTenantHref } from "@/lib/tenant-href";
import { estadiasDoDia, hotelTemHorarios } from "@/lib/hospedagem";
import { headers } from "next/headers";

/** Sem nenhum serviço a tela de boas-vindas continua valendo. */
const temServicoEstadia = (totalServicos: number) => totalServicos > 0;
import { ClipboardList } from "lucide-react";

type AtendimentosPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ ver?: string }>;
};

export default async function AtendimentosPage({
  params,
  searchParams,
}: AtendimentosPageProps) {
  const { ver } = await searchParams;
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(account.id);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [
    profissionais,
    servicos,
    horarioConfig,
    totalProfissionais,
    totalServicos,
    totalPlanos,
    unidade,
    diagnostico,
    totalAgendamentos,
  ] = await Promise.all([
    prisma.profissional.findMany({
      where: { ...scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
    }),
    prisma.servico.findMany({
      where: { ...scopeWhere, ativo: true },
      orderBy: { nome: "asc" },
    }),
    getHorarioConfig(account.id),
    prisma.profissional.count({ where: { ...scopeWhere, ativo: true } }),
    prisma.servico.count({ where: { ...scopeWhere, ativo: true } }),
    prisma.plano.count({ where: { ...scopeWhere, ativo: true } }),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId: account.id },
          select: { atendimentosIniciado: true, nicho: true, subSegmento: true },
        })
      : Promise.resolve(null),
    getUnidadeDiagnostico(account.id, unidadeId),
    prisma.agendamento.count({ where: scopeWhere }),
  ]);

  // Barbearia vinda do diagnóstico: profissional e serviço já existem, então
  // nada de welcome — empty state simples ou a fila direto.
  if (diagnostico && totalAgendamentos === 0) {
    return (
      <RegistroRapidoVazio
        titulo="Atendimentos"
        context="atendimentos"
        tenantSlug={tenant}
        servicos={diagnostico.servicos}
        icone={<ClipboardList />}
        texto="Registre cada cliente que você atender. Em 10 segundos o atendimento vira receita no seu financeiro."
        botao="Registrar primeiro atendimento"
      />
    );
  }

  // Hotel/creche: Estadias em 3 blocos (chegam, hospedados, saem hoje).
  const hotel = Boolean(unidadeId) && unidade?.subSegmento === "HOTEL_CRECHE" && temServicoEstadia(totalServicos);
  const comHorarios = hotel && unidadeId ? await hotelTemHorarios(unidadeId) : false;
  const verHorarios = comHorarios && ver === "horarios";
  const abas = comHorarios ? (
    <HotelAbas href={resolveTenantHref(basePath, "/atendimentos")} estadias="Estadias" horarios={verHorarios} />
  ) : null;
  if (unidadeId && hotel && !verHorarios) {
    const hojeKey = toDateKeyBR(new Date());
    const estadias = await estadiasDoDia(unidadeId, hojeKey);
    return (
      <EstadiasHoje
        tenantSlug={tenant}
        hojeKey={hojeKey}
        abas={abas}
        estadias={estadias}
        profissionais={profissionais.map((p) => ({ value: p.id, label: p.nome }))}
      />
    );
  }

  const temProfissional = totalProfissionais > 0;
  const temServico = totalServicos > 0;
  const atendimentosIniciado = unidade?.atendimentosIniciado ?? false;
  const welcomeState = diagnostico
    ? "fila"
    : resolveAtendimentosWelcomeState(temProfissional, temServico, atendimentosIniciado);

  const initialData =
    welcomeState === "fila" ? await buscarAtendimentosHoje(tenant) : null;

  return (
    <>
    {abas ? <div className="pb-4">{abas}</div> : null}
    <AtendimentosRouteShell
      welcomeState={welcomeState}
      basePath={basePath}
      tenantSlug={tenant}
      temProfissional={temProfissional}
      temServico={temServico}
      initialData={
        initialData ?? {
          agendados: [],
          semHorario: [],
          resumo: {
            total: 0,
            concluidos: 0,
            aguardando: 0,
            emAtendimento: 0,
            cancelados: 0,
          },
          dataHojeLabel: "",
        }
      }
      profissionais={profissionais.map((item) => ({
        value: item.id,
        label: item.nome,
      }))}
      servicos={servicos.map((item) => ({
        id: item.id,
        nome: item.nome,
        duracaoMinutos: item.duracaoMinutos,
        preco: item.preco.toString(),
      }))}
      duracaoMaximaMinutos={horarioConfig.duracaoMaximaMinutos}
      isPetshop={isNichoPetshop(unidade?.nicho)}
      temPlanos={totalPlanos > 0}
      nicho={unidade?.nicho}
      subSegmento={verHorarios ? "BANHO_TOSA" : unidade?.subSegmento}
      titulo={
        unidade?.subSegmento === "HOTEL_CRECHE" && !verHorarios
          ? "Estadias"
          : "Atendimentos"
      }
    />
    </>
  );
}
