import "server-only";

import { formatarHora, startOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import type { PainelPetKpi } from "@/lib/painel-pet";
import { agruparTurnos, ocupaVaga } from "@/lib/passeio-turno";
import { prisma } from "@/lib/prisma";

export type PetNoTurno = {
  agendamentoId: string;
  petNome: string;
  petRaca: string | null;
  petFoto: string | null;
  tutorNome: string;
  tutorTelefone: string;
  alergias: string | null;
  observacoes: string | null;
  status: string;
};

export type TurnoPasseio = {
  chave: string;
  dateKey: string;
  hora: string;
  servicoNome: string;
  profissionalNome: string;
  /** Pra "+ pet" abrir a gaveta com o passeio já escolhido. */
  servicoId: string | null;
  profissionalId: string;
  capacidade: number;
  ocupados: number;
  pets: PetNoTurno[];
};

function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Turnos de passeio em grupo (serviço com mais de um pet por horário) no período. */
export async function turnosDePasseio(
  unidadeId: string,
  inicioKey: string,
  dias: number,
): Promise<TurnoPasseio[]> {
  const agendamentos = await prisma.agendamento.findMany({
    where: {
      unidadeId,
      dataHoraInicio: {
        gte: startOfDayBR(inicioKey),
        lt: startOfDayBR(somarDias(inicioKey, dias)),
      },
      servico: { capacidadePorHorario: { gt: 1 } },
    },
    orderBy: [{ dataHoraInicio: "asc" }, { id: "asc" }],
    select: {
      id: true,
      servicoId: true,
      profissionalId: true,
      dataHoraInicio: true,
      status: true,
      servico: { select: { nome: true, capacidadePorHorario: true } },
      profissional: { select: { nome: true } },
      cliente: { select: { nome: true, telefone: true } },
      pet: { select: { nome: true, raca: true, fotoUrl: true, alergias: true, observacoes: true } },
      _count: { select: { itens: true } },
    },
  });
  const blocos = agruparTurnos(
    agendamentos
      .filter((a) => a._count.itens <= 1)
      .map((a) => ({ ...a, capacidadeTurno: a.servico?.capacidadePorHorario ?? 1 })),
  );
  return blocos.flatMap((b) => {
    if (b.tipo !== "turno") return [];
    const primeiro = b.itens[0];
    return [
      {
        chave: b.chave,
        dateKey: toDateKeyBR(primeiro.dataHoraInicio),
        hora: formatarHora(primeiro.dataHoraInicio),
        servicoNome: primeiro.servico?.nome ?? "Passeio",
        profissionalNome: primeiro.profissional.nome,
        servicoId: primeiro.servicoId,
        profissionalId: primeiro.profissionalId,
        capacidade: b.capacidade,
        ocupados: b.ocupados,
        pets: b.itens.map((a) => ({
          agendamentoId: a.id,
          petNome: a.pet?.nome ?? "Pet",
          petRaca: a.pet?.raca ?? null,
          petFoto: a.pet?.fotoUrl ?? null,
          tutorNome: a.cliente.nome,
          tutorTelefone: a.cliente.telefone,
          alergias: a.pet?.alergias ?? null,
          observacoes: a.pet?.observacoes ?? null,
          status: a.status,
        })),
      },
    ];
  });
}

/** KPIs do dashboard com o módulo Passeios em grupo ligado. */
export async function kpisPasseios(unidadeId: string, agora: Date): Promise<PainelPetKpi[]> {
  const hojeKey = toDateKeyBR(agora);
  const turnos = await turnosDePasseio(unidadeId, hojeKey, 1);
  const pets = turnos.reduce(
    (acc, t) => acc + t.pets.filter((p) => ocupaVaga(p.status)).length,
    0,
  );
  const vagas = turnos.reduce((acc, t) => acc + Math.max(0, t.capacidade - t.ocupados), 0);
  return [
    {
      id: "pets-passeio",
      rotulo: "Pets em passeio hoje",
      valor: String(pets),
      detalhe:
        turnos.length === 0
          ? "nenhum passeio marcado"
          : `em ${turnos.length} ${turnos.length === 1 ? "passeio" : "passeios"}`,
      icone: "coleira",
      href: "/passeios",
    },
    {
      id: "vagas-passeio",
      rotulo: "Vagas livres nos passeios de hoje",
      valor: String(vagas),
      detalhe: turnos.length > 0 && vagas === 0 ? "todos lotados" : undefined,
      icone: "cachorro",
      href: "/passeios",
      cheio: turnos.length > 0 && vagas === 0,
    },
  ];
}
