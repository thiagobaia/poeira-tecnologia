import { previaEmailTrial, processarEmailsTrial, type ChaveEmailTrial } from "@/lib/emails-trial";
import { NextResponse } from "next/server";

export const maxDuration = 300;

/**
 * Acompanhamento do teste grátis.
 * - Diário: GET ?secret=…            → um e-mail por conta, se fizer sentido hoje
 * - Campanha: GET ?secret=…&campanha=novidades
 * - Ver antes: &simular=1 (lista quem receberia, não envia)
 * - Testar visual: &teste=seu@email.com (manda todos os modelos só pra você)
 * - Ver no navegador: &previa=novidades-2026-10-19 (ou d1-link, d3-parou…)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("secret") !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const previa = searchParams.get("previa");
  if (previa) {
    const html = await previaEmailTrial(previa as ChaveEmailTrial);
    return new Response(html ?? "Nenhuma conta em teste para montar a prévia.", {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  const limite = Number(searchParams.get("limite")) || undefined;
  const resultados = await processarEmailsTrial({
    campanha: searchParams.get("campanha") === "novidades",
    simular: searchParams.get("simular") === "1",
    teste: searchParams.get("teste") ?? undefined,
    limite,
  });
  return NextResponse.json({
    total: resultados.length,
    enviados: resultados.filter((r) => r.enviado).length,
    resultados,
  });
}
