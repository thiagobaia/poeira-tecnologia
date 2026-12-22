import { ChamadoAreaDestino } from "@/generated/prisma/client";
import { requireSuperAdminOrAtendenteAction } from "@/lib/auth-guards";
import { AREA_CHAMADO_LABEL } from "@/lib/chamados-ui";
import { enviarEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const AREAS = Object.values(ChamadoAreaDestino);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSuperAdminOrAtendenteAction();
  } catch {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    areaDestino?: string;
  };

  const areaRaw = String(body.areaDestino ?? "").toUpperCase();
  if (!AREAS.includes(areaRaw as ChamadoAreaDestino)) {
    return NextResponse.json({ error: "Área inválida." }, { status: 400 });
  }
  const areaDestino = areaRaw as ChamadoAreaDestino;

  const chamado = await prisma.chamado.findUnique({ where: { id } });
  if (!chamado) {
    return NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 });
  }
  if (chamado.areaDestino === areaDestino) {
    return NextResponse.json(
      { error: "O chamado já está nesta área." },
      { status: 400 },
    );
  }

  const atorNome =
    session.user.name ??
    (session.user.role === "SUPER_ADMIN" ? "Admin" : "Atendente");

  const areaAnterior = chamado.areaDestino;

  await prisma.chamado.update({
    where: { id },
    data: {
      areaDestino,
      atendenteId: null,
      status: "ABERTO",
    },
  });

  await prisma.chamadoMensagem.create({
    data: {
      chamadoId: id,
      autorTipo: "SISTEMA",
      autorNome: "Sistema",
      conteudo: `Chamado encaminhado de ${AREA_CHAMADO_LABEL[areaAnterior] ?? areaAnterior} para ${AREA_CHAMADO_LABEL[areaDestino] ?? areaDestino} por ${atorNome}.`,
    },
  });

  try {
    const { notificarAreaChamado } = await import("@/lib/notificacoes-chamado");
    await notificarAreaChamado({
      areaDestino,
      chamadoId: id,
      titulo: chamado.titulo,
      origem: `Encaminhado por ${atorNome}`,
    });
  } catch (e) {
    console.error("[encaminhar] notificação falhou", e);
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (areaDestino === "ADMIN") {
    const admins = await prisma.user.findMany({
      where: { role: "SUPER_ADMIN" },
      select: { email: true, nome: true },
    });
    for (const admin of admins) {
      try {
        await enviarEmail({
          para: admin.email,
          assunto: `[Poeira Tecnologia] Chamado encaminhado para Admin`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto">
              <h2 style="color:#1F5C3F">Chamado para Admin</h2>
              <p>Olá ${admin.nome}, um chamado foi encaminhado para a administração.</p>
              <p><strong>${chamado.titulo}</strong></p>
              <a href="${baseUrl}/admin/chamados/${id}" style="display:inline-block;background:#1F5C3F;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:12px">
                Abrir chamado →
              </a>
            </div>
          `,
        });
      } catch (e) {
        console.error("[encaminhar] e-mail admin falhou", e);
      }
    }
  } else {
    const destino = await prisma.profissionalPlataforma.findMany({
      where: { ativo: true, cargo: areaDestino },
      select: { email: true, nome: true },
    });

    const link =
      areaDestino === "COMERCIAL"
        ? `${baseUrl}/comercial/suporte/${id}`
        : areaDestino === "SUPORTE"
          ? `${baseUrl}/atendimento/chamados/${id}`
          : `${baseUrl}/admin/chamados/${id}`;

    for (const p of destino) {
      try {
        await enviarEmail({
          para: p.email,
          assunto: `[Poeira Tecnologia] Chamado encaminhado para ${AREA_CHAMADO_LABEL[areaDestino]}`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:0 auto">
              <h2 style="color:#1F5C3F">Chamado encaminhado</h2>
              <p>Olá ${p.nome}, um chamado foi encaminhado para a equipe ${AREA_CHAMADO_LABEL[areaDestino]}.</p>
              <p><strong>${chamado.titulo}</strong></p>
              <a href="${link}" style="display:inline-block;background:#1F5C3F;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:12px">
                Abrir chamado →
              </a>
            </div>
          `,
        });
      } catch (e) {
        console.error("[encaminhar] e-mail falhou", e);
      }
    }
  }

  return NextResponse.json({ ok: true, areaDestino });
}
