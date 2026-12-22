import { auth } from "@/lib/auth";
import { payment } from "@/lib/mercadopago";
import { aplicarStatusCompraFerramentaPorPayment } from "@/lib/ferramentas-pagamento";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const compraId = searchParams.get("compraId")?.trim() ?? "";
  if (!compraId) {
    return NextResponse.json({ error: "compraId obrigatório." }, { status: 400 });
  }

  const compra = await prisma.compraFerramenta.findFirst({
    where: { id: compraId, accountId: session.user.accountId },
  });
  if (!compra) {
    return NextResponse.json({ error: "Compra não encontrada." }, { status: 404 });
  }

  if (compra.status === "PENDENTE" && compra.mpPaymentId) {
    try {
      const mp = await payment.get({ id: compra.mpPaymentId });
      await aplicarStatusCompraFerramentaPorPayment({
        paymentId: String(mp.id ?? compra.mpPaymentId),
        status: mp.status,
        statusDetail: mp.status_detail,
        externalReference:
          typeof mp.external_reference === "string" ? mp.external_reference : null,
      });
    } catch {
      /* segue com status local */
    }
  }

  const atual = await prisma.compraFerramenta.findUnique({
    where: { id: compra.id },
    select: { status: true },
  });

  return NextResponse.json({ status: atual?.status ?? compra.status });
}
