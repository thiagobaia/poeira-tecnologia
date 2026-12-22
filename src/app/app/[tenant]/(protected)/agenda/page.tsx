import { AgendaRouteShell } from "@/components/tenant/agenda-route-shell";
import { ModuloVazioBloco, ModuloVazioLink } from "@/components/tenant/modulo-vazio";
import { requireTenantUser } from "@/lib/auth-guards";
import { resolveAgendaWelcomeState } from "@/lib/agenda-welcome-config";
import { getHorarioConfig } from "@/lib/horario-config";
import { AgendaReservasBoard } from "@/components/tenant/agenda-reservas-board";
import { isNichoPetshop } from "@/lib/nicho";
import { isHotelCreche } from "@/lib/nicho-vocabulario";
import { prisma } from "@/lib/prisma";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { getTenantSiteConfig } from "@/lib/tenant-site-config";
import { toDateKeyBR } from "@/lib/agenda-date";
import { buildScopeWhere, resolveQueryScope } from "@/lib/unidade-scope";
import { STATUS_ATIVOS_CALENDARIO } from "@/lib/agenda-status";
import type { DiaSemana } from "@/generated/prisma/client";
import { isUnidadeDiagnostico } from "@/lib/unidade-diagnostico";
import { resolveTenantHref } from "@/lib/tenant-href";
import { HotelAbas } from "@/components/tenant/hospedagem/hotel-abas";
import { hotelTemHorarios, TIPOS_ESTADIA } from "@/lib/hospedagem";
import { headers } from "next/headers";
import { CalendarClock } from "lucide-react";

type AgendaPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ ver?: string }>;
};

export default async function AgendaPage({ params, searchParams }: AgendaPageProps) {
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
    siteConfig,
    horarioConfig,
    horariosFuncionamento,
    totalProfissionais,
    totalServicos,
    unidade,
    diagnostico,
    totalAgendamentos,
  ] = await Promise.all([
    prisma.profissional.findMany({
      where: { ...scopeWhere, ativo: true },
      include: {
        horariosTrabalho: { select: { diaSemana: true } },
      },
      orderBy: { nome: "asc" },
    }),
    // Hotel e creche reservam pela tela de Hospedagem, não por horário.
    prisma.servico.findMany({
      where: { ...scopeWhere, ativo: true, tipo: "PADRAO" },
      orderBy: { nome: "asc" },
    }),
    getTenantSiteConfig(account.id),
    getHorarioConfig(account.id),
    prisma.horarioFuncionamento.findMany({
      where: scopeWhere,
      select: { diaSemana: true },
    }),
    prisma.profissional.count({ where: { ...scopeWhere, ativo: true } }),
    prisma.servico.count({ where: { ...scopeWhere, ativo: true } }),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId: account.id },
          select: {
            agendaIniciada: true,
            nicho: true,
            subSegmento: true,
            vagasHospedagem: true,
            vagasCreche: true,
          },
        })
      : Promise.resolve(null),
    isUnidadeDiagnostico(account.id, unidadeId),
    prisma.agendamento.count({ where: scopeWhere }),
  ]);

  const temProfissional = totalProfissionais > 0;
  const temServico = totalServicos > 0;
  const agendaIniciada = unidade?.agendaIniciada ?? false;
  const welcomeState = resolveAgendaWelcomeState(
    temProfissional,
    temServico,
    agendaIniciada,
  );

  const diasAbertos = [
    ...new Set(horariosFuncionamento.map((item) => item.diaSemana)),
  ] as DiaSemana[];


  const hotel = welcomeState === "grade" && isHotelCreche(unidade?.subSegmento);
  const comHorarios = hotel && unidadeId ? await hotelTemHorarios(unidadeId) : false;
  const verHorarios = comHorarios && ver === "horarios";
  const abas = comHorarios ? (
    <HotelAbas href={resolveTenantHref(basePath, "/agenda")} estadias="Reservas" horarios={verHorarios} />
  ) : null;

  const reservasHotel =
    hotel && !verHorarios
      ? await prisma.agendamento.findMany({
          where: {
            ...scopeWhere,
            status: { in: STATUS_ATIVOS_CALENDARIO },
            servico: { tipo: { in: TIPOS_ESTADIA } },
            dataHoraFim: { gte: new Date() },
          },
          orderBy: { dataHoraInicio: "asc" },
          take: 80,
          select: {
            id: true,
            dataHoraInicio: true,
            dataHoraFim: true,
            status: true,
            chamadoEm: true,
            checkoutEm: true,
            cliente: { select: { nome: true } },
            pet: { select: { nome: true, fotoUrl: true } },
            servico: { select: { nome: true, tipo: true } },
          },
        })
      : [];

  return (
    <>
    {verHorarios ? <div className="pb-4">{abas}</div> : null}
    <AgendaRouteShell
      welcomeState={welcomeState}
      basePath={basePath}
      tenantSlug={tenant}
      temProfissional={temProfissional}
      temServico={temServico}
      profissionais={profissionais.map((item) => ({
        value: item.id,
        label: item.nome,
        diasTrabalho: item.segueHorarioUnidade
          ? diasAbertos
          : item.horariosTrabalho.map((horario) => horario.diaSemana),
      }))}
      servicos={servicos.map((item) => ({
        id: item.id,
        nome: item.nome,
        duracaoMinutos: item.duracaoMinutos,
        preco: item.preco.toString(),
      }))}
      calendarioConfig={{
        diasAbertos,
        limiteMaximoDias: horarioConfig.limiteMaximoDias,
      }}
      duracaoMaximaMinutos={horarioConfig.duracaoMaximaMinutos}
      isPetshop={isNichoPetshop(unidade?.nicho)}
      nicho={unidade?.nicho}
      subSegmento={verHorarios ? "BANHO_TOSA" : unidade?.subSegmento}
      whatsappTemplates={{
        confirmar: siteConfig.whatsappConfirmarTemplate,
        cancelar: siteConfig.whatsappCancelarTemplate,
        remarcar: siteConfig.whatsappRemarcarTemplate,
      }}
      insights={
        // Conta vinda do diagnóstico sem horário de funcionamento: só o atalho
        // pra configurar (o "Novo agendamento" já está no cabeçalho).
        diagnostico && totalAgendamentos === 0 && diasAbertos.length === 0 ? (
          <ModuloVazioBloco
            icone={<CalendarClock />}
            titulo="Agenda"
            texto="Antes do primeiro horário, diga os dias e horários em que você atende."
          >
            <ModuloVazioLink href={resolveTenantHref(basePath, "/configuracoes?tab=horario")}>
              Configurar horários
            </ModuloVazioLink>
          </ModuloVazioBloco>
        ) : undefined
      }
      quadroReservas={
        hotel && !verHorarios ? (
          <AgendaReservasBoard
            tenantSlug={tenant}
            hojeKey={toDateKeyBR(new Date())}
            abas={abas}
            vagasHotel={unidade?.vagasHospedagem ?? 0}
            vagasCreche={unidade?.vagasCreche ?? 0}
            profissionais={profissionais.map((p) => ({ value: p.id, label: p.nome }))}
            horarioHref={resolveTenantHref(basePath, "/configuracoes?tab=horario")}
            reservas={reservasHotel.map((reserva) => ({
              id: reserva.id,
              petNome: reserva.pet?.nome ?? "Pet",
              petFoto: reserva.pet?.fotoUrl ?? null,
              tutorNome: reserva.cliente.nome,
              servicoNome: reserva.servico?.nome ?? "Hospedagem",
              dataEntrada: toDateKeyBR(reserva.dataHoraInicio),
              dataSaida: toDateKeyBR(reserva.dataHoraFim),
              tipo: reserva.servico?.tipo === "CRECHE" ? "CRECHE" : "HOSPEDAGEM",
              hospedado: reserva.status === "COMPARECEU",
              saiu: Boolean(reserva.checkoutEm),
              statusLabel: reserva.checkoutEm
                ? "Saiu"
                : reserva.status === "COMPARECEU"
                  ? "Hospedado"
                  : "Reservado",
            }))}
          />
        ) : undefined
      }
    />
    </>
  );
}
