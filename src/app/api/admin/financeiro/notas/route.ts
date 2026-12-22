import { requireSuperAdminAction } from "@/lib/auth-guards";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile } from "@/lib/uploads";
import { NextResponse } from "next/server";

const TIPOS = new Set(["SUBSCRIPTION", "FERRAMENTA", "SERVICO"]);

async function transacaoPertenceAConta(
  tipo: string,
  transacaoId: string,
  accountId: string,
): Promise<boolean> {
  if (tipo === "SUBSCRIPTION") {
    const row = await prisma.paymentAttempt.findUnique({
      where: { id: transacaoId },
      select: { subscription: { select: { accountId: true } } },
    });
    return row?.subscription.accountId === accountId;
  }
  if (tipo === "FERRAMENTA") {
    const row = await prisma.compraFerramenta.findUnique({
      where: { id: transacaoId },
      select: { accountId: true },
    });
    return row?.accountId === accountId;
  }
  const row = await prisma.contratoServico.findUnique({
    where: { id: transacaoId },
    select: { accountId: true },
  });
  return row?.accountId === accountId;
}

export async function POST(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const form = await request.formData();
  const transacaoTipo = String(form.get("transacaoTipo") ?? "").trim();
  const transacaoId = String(form.get("transacaoId") ?? "").trim();
  const accountId = String(form.get("accountId") ?? "").trim();
  const numeroRaw = String(form.get("numero") ?? "").trim();
  const arquivo = form.get("arquivo");

  if (!TIPOS.has(transacaoTipo) || !transacaoId || !accountId) {
    return NextResponse.json({ error: "Dados incompletos." }, { status: 400 });
  }
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return NextResponse.json({ error: "Envie o PDF da nota." }, { status: 400 });
  }
  if (arquivo.type && arquivo.type !== "application/pdf") {
    return NextResponse.json({ error: "A nota deve ser um PDF." }, { status: 400 });
  }

  const conta = await prisma.account.findUnique({
    where: { id: accountId },
    select: { id: true },
  });
  if (!conta) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  const ok = await transacaoPertenceAConta(transacaoTipo, transacaoId, accountId);
  if (!ok) {
    return NextResponse.json(
      { error: "Transação não encontrada para esta conta." },
      { status: 400 },
    );
  }

  let url: string;
  try {
    url = await saveUploadedFile(arquivo, "notas-fiscais", "nf");
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha no upload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const nota = await prisma.notaFiscal.upsert({
    where: {
      transacaoTipo_transacaoId: { transacaoTipo, transacaoId },
    },
    create: {
      transacaoTipo,
      transacaoId,
      accountId,
      arquivo: url,
      numero: numeroRaw.length > 0 ? numeroRaw.slice(0, 80) : null,
    },
    update: {
      arquivo: url,
      numero: numeroRaw.length > 0 ? numeroRaw.slice(0, 80) : null,
    },
  });

  return NextResponse.json({ id: nota.id, arquivo: nota.arquivo });
}
