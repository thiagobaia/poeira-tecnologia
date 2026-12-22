import {
  isTransacaoStatusUi,
  isTransacaoTipo,
  listarTransacoesAdmin,
} from "@/lib/admin-financeiro";
import { requireSuperAdminAction } from "@/lib/auth-guards";
import { getMesAtualRange, resolveFiltroPeriodo } from "@/lib/financeiro-periodo";
import { NextResponse } from "next/server";

function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function GET(request: Request) {
  try {
    await requireSuperAdminAction();
  } catch {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const url = new URL(request.url);
  const mes = getMesAtualRange();
  const inicioStr = url.searchParams.get("inicio") ?? ymd(mes.inicio);
  const fimStr = url.searchParams.get("fim") ?? ymd(mes.fim);
  const range = resolveFiltroPeriodo({
    tipo: "custom",
    inicio: inicioStr,
    fim: fimStr,
  });
  const tipoRaw = url.searchParams.get("tipo") ?? undefined;
  const statusRaw = url.searchParams.get("status") ?? undefined;
  const metodoRaw = url.searchParams.get("metodo");

  const { itens } = await listarTransacoesAdmin({
    inicio: range.inicio,
    fim: range.fim,
    tipo: isTransacaoTipo(tipoRaw) ? tipoRaw : undefined,
    status: isTransacaoStatusUi(statusRaw) ? statusRaw : undefined,
    metodo: metodoRaw === "PIX" || metodoRaw === "CARTAO" ? metodoRaw : undefined,
    page: 1,
    pageSize: 10_000,
  });

  if (url.searchParams.get("format") === "csv") {
    const header = [
      "data",
      "cliente",
      "email",
      "tipo",
      "descricao",
      "valor",
      "metodo",
      "status",
      "mpId",
    ];
    const lines = [
      header.join(";"),
      ...itens.map((i) =>
        [
          i.data,
          i.clienteNome.replaceAll(";", ","),
          i.clienteEmail,
          i.tipo,
          i.descricao.replaceAll(";", ","),
          i.valor,
          i.metodo,
          i.status,
          i.mpId ?? "",
        ].join(";"),
      ),
    ];
    return new NextResponse(`\uFEFF${lines.join("\n")}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment; filename=transacoes-plataforma.csv",
      },
    });
  }

  return NextResponse.json({ itens });
}
