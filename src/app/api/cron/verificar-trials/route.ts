import { AccountStatus } from "@/generated/prisma/client";
import { sincronizarNotificacoesTrialVencendo } from "@/lib/admin-notificacoes";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");

  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const agora = new Date();

  const resultado = await prisma.account.updateMany({
    where: {
      status: AccountStatus.TRIAL,
      trialExpiraEm: { lt: agora },
    },
    data: {
      status: AccountStatus.VENCIDO,
    },
  });

  const notificacoesTrial = await sincronizarNotificacoesTrialVencendo(agora).catch(
    (err) => {
      console.error("[cron:verificar-trials] notificações", err);
      return 0;
    },
  );

  return NextResponse.json({
    atualizados: resultado.count,
    notificacoesTrial,
    timestamp: agora.toISOString(),
  });
}
