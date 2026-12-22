import { tokenDescadastroValido } from "@/lib/emails-trial";
import { prisma } from "@/lib/prisma";

function pagina(titulo: string, texto: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f5f5f5;display:grid;place-items:center;min-height:100vh;padding:20px;">
<div style="max-width:420px;background:#fff;border-radius:16px;padding:32px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,.08)">
<h1 style="margin:0 0 12px;font-size:22px;color:#1a1c1e">${titulo}</h1><p style="margin:0;color:#5a626b;line-height:1.6">${texto}</p></div></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

/** "Não quero mais receber estes e-mails" (acompanhamento do teste grátis). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const conta = searchParams.get("c") ?? "";
  const token = searchParams.get("t") ?? "";
  if (!conta || !token || !tokenDescadastroValido(conta, token)) {
    return pagina("Link inválido", "Esse link de descadastro não é válido.", 400);
  }
  await prisma.account
    .update({ where: { id: conta }, data: { emailsTrialDesativadosEm: new Date() } })
    .catch(() => null);
  return pagina(
    "Pronto, você não vai mais receber",
    "Não vamos mais mandar os e-mails de acompanhamento do teste. Sua conta continua funcionando normalmente.",
  );
}
