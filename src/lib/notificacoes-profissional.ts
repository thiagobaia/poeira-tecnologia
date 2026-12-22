import { prisma } from "@/lib/prisma";

export async function criarNotificacaoProfissional(params: {
  profissionalId: string;
  tipo: string;
  titulo: string;
  mensagem: string;
}) {
  await prisma.notificacaoProfissional.create({
    data: {
      profissionalId: params.profissionalId,
      tipo: params.tipo,
      titulo: params.titulo,
      mensagem: params.mensagem,
    },
  });
}

export async function listarNotificacoesProfissional(
  profissionalId: string,
  take = 20,
) {
  return prisma.notificacaoProfissional.findMany({
    where: { profissionalId },
    orderBy: { criadoEm: "desc" },
    take,
  });
}

export async function contarNaoLidasProfissional(profissionalId: string) {
  return prisma.notificacaoProfissional.count({
    where: { profissionalId, lida: false },
  });
}

export async function marcarNotificacoesLidas(profissionalId: string) {
  await prisma.notificacaoProfissional.updateMany({
    where: { profissionalId, lida: false },
    data: { lida: true },
  });
}
