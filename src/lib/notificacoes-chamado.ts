import type { ChamadoAreaDestino } from "@/generated/prisma/client";
import { AREA_CHAMADO_LABEL } from "@/lib/chamados-ui";
import { criarNotificacaoProfissional } from "@/lib/notificacoes-profissional";
import { prisma } from "@/lib/prisma";

/** Notifica profissionais da área (ou todos ADMIN cargo) sobre chamado novo/encaminhado. */
export async function notificarAreaChamado(opts: {
  areaDestino: ChamadoAreaDestino;
  chamadoId: string;
  titulo: string;
  origem: string;
}) {
  if (opts.areaDestino === "ADMIN") {
    // SUPER_ADMIN vê no painel; profissionais cargo ADMIN também.
    const admins = await prisma.profissionalPlataforma.findMany({
      where: { ativo: true, cargo: "ADMIN" },
      select: { id: true },
    });
    await Promise.all(
      admins.map((p) =>
        criarNotificacaoProfissional({
          profissionalId: p.id,
          tipo: "chamado_novo",
          titulo: "Novo chamado para Admin",
          mensagem: `${opts.origem}: ${opts.titulo}`,
        }),
      ),
    );
    return;
  }

  const destinarios = await prisma.profissionalPlataforma.findMany({
    where: { ativo: true, cargo: opts.areaDestino },
    select: { id: true },
  });

  await Promise.all(
    destinarios.map((p) =>
      criarNotificacaoProfissional({
        profissionalId: p.id,
        tipo: "chamado_novo",
        titulo: `Novo chamado · ${AREA_CHAMADO_LABEL[opts.areaDestino]}`,
        mensagem: `${opts.origem}: ${opts.titulo}`,
      }),
    ),
  );
}

/** Notifica o atendente quando o cliente (ou abridor) responde. */
export async function notificarRespostaChamado(opts: {
  atendenteId: string | null;
  titulo: string;
  autorNome: string;
}) {
  if (!opts.atendenteId) return;
  await criarNotificacaoProfissional({
    profissionalId: opts.atendenteId,
    tipo: "chamado_resposta",
    titulo: "Nova resposta no chamado",
    mensagem: `${opts.autorNome} respondeu em “${opts.titulo}”.`,
  });
}
