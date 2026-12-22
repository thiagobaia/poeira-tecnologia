import { NextResponse } from "next/server";

import { AGRUPAMENTOS, afiliadoDaSessao, desempenhoPorGrupo, periodoDaUrl, type Agrupamento } from "@/lib/afiliados/painel";

/** Campo de CSV: aspas duplicadas e proteção contra fórmula no Excel/Sheets. */
function campo(v: string | number) {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function pct(parte: number, todo: number) {
  return todo > 0 ? ((parte / todo) * 100).toFixed(1).replace(".", ",") : "";
}

/** Exporta a tabela de Campanhas do período (separador ;, decimal com vírgula). */
export async function GET(request: Request) {
  const dados = await afiliadoDaSessao();
  if (!dados) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const sp = new URL(request.url).searchParams;
  const periodo = periodoDaUrl({ p: sp.get("p") ?? undefined, de: sp.get("de") ?? undefined, ate: sp.get("ate") ?? undefined });
  const porBruto = sp.get("por");
  const por: Agrupamento = AGRUPAMENTOS.some((a) => a.id === porBruto) ? (porBruto as Agrupamento) : "sub";
  const coluna = AGRUPAMENTOS.find((a) => a.id === por)!.coluna;
  const linhas = await desempenhoPorGrupo(dados.afiliado.id, periodo.de, periodo.ate, por);

  const cabecalho = [coluna, "Cliques", "Cadastros", "Em teste", "Teste vencido", "Pagantes", "Cancelados", "Clique→cadastro (%)", "Cadastro→pagante (%)", "Comissão gerada (R$)"];
  const corpo = linhas.map((l) => [
    l.chave ?? "(sem)",
    l.cliques,
    l.cadastros,
    l.emTeste,
    l.vencidos,
    l.pagantes,
    l.cancelados,
    pct(l.cadastros, l.cliques),
    pct(l.pagantes, l.cadastros),
    l.comissao.toFixed(2).replace(".", ","),
  ]);
  const csv = "﻿" + [cabecalho, ...corpo].map((r) => r.map(campo).join(";")).join("\r\n");
  const nome = `plataforma-campanhas-${por}-${periodo.deYmd}-a-${periodo.ateYmd}.csv`;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "no-store",
    },
  });
}
