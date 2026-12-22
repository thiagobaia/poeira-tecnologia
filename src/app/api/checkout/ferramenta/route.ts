import { respostaBloqueioAcessoAdmin } from "@/lib/acesso-admin";
import { auth } from "@/lib/auth";
import { ensureClienteAccount } from "@/lib/ensure-account";
import { vincularAfiliadoDaContaLogada } from "@/lib/afiliado-cookie-sessao";
import {
  criarOuReutilizarCompraPendente,
  processarPagamentoFerramenta,
} from "@/lib/ferramentas-pagamento";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

function soDigitos(valor: unknown): string {
  return typeof valor === "string" ? valor.replace(/\D/g, "") : "";
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  const bloqueioAdmin = respostaBloqueioAcessoAdmin(session);
  if (bloqueioAdmin) return bloqueioAdmin;
  const accountId =
    session.user.accountId ?? (await ensureClienteAccount(session.user.id));
  if (!accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  await vincularAfiliadoDaContaLogada(accountId);

  const body = (await request.json()) as {
    slug?: string;
    metodo?: "PIX" | "CARTAO";
    cpf?: string;
    formData?: Record<string, unknown>;
    deviceSessionId?: string;
  };

  const slug = body.slug?.trim() ?? "";
  const metodo = body.metodo;
  if (!slug || (metodo !== "PIX" && metodo !== "CARTAO")) {
    return NextResponse.json({ error: "Dados incompletos." }, { status: 400 });
  }

  const [ferramenta, account] = await Promise.all([
    prisma.ferramenta.findUnique({
      where: { slug, ativa: true },
    }),
    prisma.account.findUnique({
      where: { id: accountId },
      select: {
        email: true,
        nome: true,
        cpf: true,
        telefone: true,
        cep: true,
        logradouro: true,
        numero: true,
        createdAt: true,
      },
    }),
  ]);

  if (!ferramenta || !account) {
    return NextResponse.json({ error: "Ferramenta não encontrada." }, { status: 404 });
  }

  const cpfForm = soDigitos(body.cpf);
  if (metodo === "PIX" && cpfForm.length === 11 && soDigitos(account.cpf).length !== 11) {
    await prisma.account.update({
      where: { id: accountId },
      data: { cpf: cpfForm },
    });
    account.cpf = cpfForm;
  }

  const cpfEfetivo = soDigitos(account.cpf) || cpfForm;
  if (metodo === "PIX" && cpfEfetivo.length !== 11) {
    return NextResponse.json(
      { error: "Informe um CPF válido para gerar o Pix." },
      { status: 400 },
    );
  }

  const compra = await criarOuReutilizarCompraPendente({
    accountId,
    ferramentaId: ferramenta.id,
    valor: ferramenta.preco,
    metodo,
  });

  if (compra.jaPaga) {
    return NextResponse.json({ status: "PAGO", compraId: compra.compraId });
  }

  const formData: Record<string, unknown> = {
    ...(body.formData && typeof body.formData === "object" ? body.formData : {}),
  };
  if (metodo === "PIX") {
    formData.payment_method_id = "pix";
    formData.payer = {
      email: account.email,
      identification: { type: "CPF", number: cpfEfetivo },
    };
  }

  try {
    const result = await processarPagamentoFerramenta({
      accountId,
      compraId: compra.compraId,
      ferramentaNome: ferramenta.nome,
      valor: Number(ferramenta.preco),
      conta: account,
      metodo,
      formData,
      deviceSessionId: body.deviceSessionId,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[checkout:ferramenta]", err);
    const message = err instanceof Error ? err.message : "Erro ao processar pagamento.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
