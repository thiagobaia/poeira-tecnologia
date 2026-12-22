import { auth } from "@/lib/auth";
import { escapeHtml } from "@/lib/html-escape";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ subscriptionId: string }> },
) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { subscriptionId } = await params;

  const subscription = await prisma.subscription.findFirst({
    where: { id: subscriptionId, accountId: session.user.accountId },
    include: { plan: true, account: true },
  });

  if (!subscription) {
    return NextResponse.json({ error: "Cobrança não encontrada" }, { status: 404 });
  }

  const account = await prisma.account.findUnique({
    where: { id: session.user.accountId },
    select: { nome: true, email: true, cpf: true, cidade: true, estado: true },
  });

  const data = new Date(subscription.criadaEm).toLocaleDateString("pt-BR");
  const valor = Number(subscription.precoPagoNoMomento).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Comprovante Poeira Tecnologia</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 600px; margin: 40px auto; color: #111; }
    .header { border-bottom: 2px solid #1F5C3F; padding-bottom: 20px; margin-bottom: 30px; }
    .logo { font-size: 28px; font-weight: 900; color: #1F5C3F; letter-spacing: -1px; }
    .badge { display: inline-block; background: #1F5C3F; color: white; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; margin-top: 8px; }
    .section { margin-bottom: 24px; }
    .label { font-size: 12px; color: #666; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .value { font-size: 16px; font-weight: 600; color: #111; }
    .total { font-size: 28px; font-weight: 900; color: #1F5C3F; }
    .footer { border-top: 1px solid #eee; padding-top: 20px; margin-top: 40px; font-size: 12px; color: #999; }
    .aviso { background: #fff8e1; border: 1px solid #ffd54f; border-radius: 8px; padding: 12px 16px; font-size: 13px; color: #795548; margin-top: 24px; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 8px 0; }
    td:last-child { text-align: right; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">Poeira Tecnologia</div>
    <div class="badge">Comprovante de pagamento</div>
  </div>

  <div class="section">
    <table>
      <tr>
        <td><div class="label">Data</div><div class="value">${data}</div></td>
        <td><div class="label">Referência</div><div class="value">#${subscription.id.slice(-8).toUpperCase()}</div></td>
      </tr>
    </table>
  </div>

  <div class="section">
    <div class="label">Cliente</div>
    <div class="value">${escapeHtml(account?.nome ?? "—")}</div>
    <div style="color:#666; font-size:14px">${escapeHtml(account?.email ?? "—")}</div>
    ${account?.cpf ? `<div style="color:#666; font-size:14px">CPF: ${escapeHtml(account.cpf)}</div>` : ""}
  </div>

  <div class="section">
    <div class="label">Serviço</div>
    <div class="value">Poeira Tecnologia — Plano ${escapeHtml(subscription.plan.nome)}</div>
    <div style="color:#666; font-size:14px">Assinatura mensal SaaS</div>
  </div>

  <div class="section">
    <div class="label">Valor pago</div>
    <div class="total">${valor}</div>
  </div>

  <div class="aviso">
    ⚠️ Este documento é um comprovante de pagamento interno. A nota fiscal oficial será emitida após regularização do CNPJ da Poeira Tecnologia.
  </div>

  <div class="footer">
    Poeira Tecnologia Tecnologia · thiagosb.py@gmail.com · poeira.tech<br>
    Documento gerado em ${new Date().toLocaleDateString("pt-BR")} às ${new Date().toLocaleTimeString("pt-BR")}
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `inline; filename="comprovante-plataforma-${subscription.id.slice(-8)}.html"`,
    },
  });
}
