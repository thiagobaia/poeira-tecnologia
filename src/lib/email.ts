import {
  EMAIL_CATALOGO,
  preencherVariaveis,
  type EmailChave,
} from "@/lib/email-templates";
import { prisma } from "@/lib/prisma";
import { buildTenantOrigin } from "@/lib/tenant";
import { Resend } from "resend";

const resend = {
  get emails() {
    return new Resend(process.env.RESEND_API_KEY || "re_configure_aqui").emails;
  },
};

export function getBaseUrl(): string {
  if (process.env.AUTH_URL) return process.env.AUTH_URL;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export async function enviarEmail({
  para,
  assunto,
  html,
  de,
}: {
  para: string;
  assunto: string;
  html: string;
  de?: string;
}) {
  return resend.emails.send({
    from: de ?? "Poeira Tecnologia <no-reply@mail.poeira.tech>",
    to: para,
    subject: assunto,
    html,
  });
}

export function templateCodigoResetSenha(
  codigo: string,
  nomeBarbearia: string,
): string {
  const ano = new Date().getFullYear();

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
          <tr>
            <td style="padding-bottom:8px;text-align:center;">
              <span style="font-size:22px;font-weight:700;color:#0a0a0a;">${nomeBarbearia}</span>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:32px;text-align:center;">
              <span style="font-size:11px;font-weight:500;color:#9ca3af;letter-spacing:0.06em;text-transform:uppercase;">Powered by Poeira Tecnologia</span>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:12px;">
              <h1 style="margin:0;font-size:22px;font-weight:700;color:#0a0a0a;">Redefinir sua senha</h1>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:28px;">
              <p style="margin:0;font-size:15px;line-height:1.6;color:#444444;">
                Use o código abaixo para redefinir sua senha. Ele expira em 15 minutos.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:32px;text-align:center;">
              <div style="display:inline-block;padding:24px 32px;background-color:#F5F4F1;border-radius:12px;">
                <span style="font-size:48px;font-weight:700;letter-spacing:12px;color:#0a0a0a;">${codigo}</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #eeeeee;padding-top:24px;">
              <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#888888;">
                Se você não solicitou isso, ignore este e-mail.
              </p>
              <p style="margin:0;font-size:12px;color:#aaaaaa;text-align:center;">
                © ${ano} Poeira Tecnologia
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export function templateRecuperacaoSenha(link: string): string {
  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
          <tr>
            <td style="padding-bottom:32px;text-align:center;">
              <span style="font-size:24px;font-weight:bold;color:#0a0a0a;">Poeira Tecnologia</span>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:16px;">
              <h1 style="margin:0;font-size:22px;font-weight:bold;color:#0a0a0a;">Redefinir sua senha</h1>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:32px;">
              <p style="margin:0;font-size:15px;line-height:1.6;color:#444444;">
                Você solicitou a redefinição de senha. Clique no botão abaixo para criar uma nova senha.
                O link expira em 2 horas.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding-bottom:32px;text-align:center;">
              <a href="${link}" style="display:inline-block;padding:14px 32px;background-color:#1F5C3F;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;">
                Redefinir senha
              </a>
            </td>
          </tr>
          <tr>
            <td style="border-top:1px solid #eeeeee;padding-top:24px;">
              <p style="margin:0;font-size:13px;line-height:1.5;color:#888888;">
                Se você não solicitou isso, ignore este e-mail.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export async function enviarEmailBoasVindas({
  para,
  nome,
  negocio,
  subdominio,
  nomePlano,
  trialDias = 7,
}: {
  para: string;
  nome: string;
  /** Nome da barbearia/negócio (opcional). */
  negocio?: string;
  subdominio: string;
  nomePlano: string;
  trialDias?: number;
}) {
  // Tudo aponta pro endereço dele: o login do painel e o site público moram
  // no subdomínio — nada de mandar pra poeira.tech.
  const siteUrl = buildTenantOrigin(subdominio, getBaseUrl());
  const loginUrl = `${siteUrl}/login`;
  const endereco = siteUrl.replace(/^https?:\/\//, "");
  const nomeSeguro = escapeHtml(nome);

  const passos = [
    "Registre o primeiro atendimento — vira receita na hora",
    "Coloque suas fotos no Meu Site",
    "Crie uma meta pro mês",
    "Conecte o WhatsApp",
  ];

  const html = shellEmailPlataforma({
    titulo: `Bem-vindo, ${nomeSeguro}! 🎉`,
    corpoHtml: `
      <p style="${ESTILO_PARAGRAFO}">
        Sua conta foi criada. Você tem <strong style="color:#1a1c1e;">${trialDias} dias grátis</strong> para testar tudo, sem cartão de crédito.
      </p>

      <div style="background:#f8f7f4;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="margin:0 0 4px;color:#5a626b;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Seu endereço</p>
        <p style="margin:0 0 4px;color:#1a1c1e;font-size:18px;font-weight:700;">${escapeHtml(endereco)}</p>
        <p style="margin:0;color:#5a626b;font-size:14px;">Painel e site no mesmo lugar · Plano ${escapeHtml(nomePlano)}</p>
      </div>

      <div style="text-align:center;margin-bottom:16px;">
        <a href="${loginUrl}" style="${ESTILO_BOTAO}">Entrar no meu painel →</a>
      </div>
      <p style="text-align:center;margin:0 0 28px;">
        <a href="${siteUrl}" style="color:#1F5C3F;font-size:14px;text-decoration:none;">Ver meu site</a>
      </p>

      <div style="border-top:1px solid #e4e2dc;padding-top:24px;">
        <p style="margin:0 0 12px;color:#1a1c1e;font-size:15px;font-weight:600;">Para começar:</p>
        <table cellpadding="0" cellspacing="0" width="100%">
          ${passos
            .map(
              (passo, i) => `
          <tr>
            <td style="padding:6px 0;">
              <span style="display:inline-block;width:24px;height:24px;background:#1F5C3F;border-radius:50%;color:#fff;font-size:12px;font-weight:700;text-align:center;line-height:24px;margin-right:10px;">${i + 1}</span>
              <span style="color:#5a626b;font-size:14px;">${passo}</span>
            </td>
          </tr>`,
            )
            .join("")}
        </table>
      </div>
    `,
  });

  return enviarPersonalizado(
    "boas_vindas",
    para,
    {
      nome,
      negocio: negocio ?? "",
      endereco,
      plano: nomePlano,
      dias_trial: String(trialDias),
    },
    loginUrl,
    {
      assunto: `Bem-vindo à Poeira Tecnologia, ${nome}! Seu teste de ${trialDias} dias começou.`,
      html,
    },
  );
}

export function escapeHtml(valor: string): string {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rotuloMetodoPagamentoEmail(
  metodo?: "CARTAO" | "PIX" | "BOLETO" | string | null,
): string {
  if (metodo === "PIX") return "Pix";
  if (metodo === "BOLETO") return "Boleto";
  if (metodo === "CARTAO") return "Cartão de crédito";
  return "pagamento";
}

function formatarMoedaEmail(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarDataEmail(data?: Date | string | null): string | null {
  if (!data) return null;
  const d = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function shellEmailPlataforma(opts: {
  titulo: string;
  corpoHtml: string;
  /** Linha extra no rodapé (ex.: "não quero mais receber"). */
  rodapeHtml?: string;
}): string {
  const ano = new Date().getFullYear();
  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:40px 20px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr><td style="background:#1F5C3F;padding:28px 40px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;">Poeira Tecnologia</h1>
        </td></tr>
        <tr><td style="padding:36px 40px;">
          <h2 style="margin:0 0 16px;color:#1a1c1e;font-size:22px;font-weight:700;">${opts.titulo}</h2>
          ${opts.corpoHtml}
        </td></tr>
        <tr><td style="background:#f8f7f4;padding:20px 40px;text-align:center;border-top:1px solid #e4e2dc;">
          <p style="margin:0;color:#9ca3af;font-size:13px;">
            Dúvidas? <a href="mailto:thiagosb.py@gmail.com" style="color:#1F5C3F;text-decoration:none;">thiagosb.py@gmail.com</a>
          </p>
          <p style="margin:8px 0 0;color:#9ca3af;font-size:12px;">© ${ano} Poeira Tecnologia</p>
          ${opts.rodapeHtml ?? ""}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`.trim();
}

export const ESTILO_PARAGRAFO = "margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;";
export const ESTILO_BOTAO =
  "display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;";

type PersonalizacaoEmail = {
  ativo: boolean;
  assunto: string | null;
  titulo: string | null;
  mensagem: string | null;
  botaoTexto: string | null;
};

function aplicarPersonalizacao(
  chave: EmailChave,
  t: PersonalizacaoEmail,
  vars: Record<string, string>,
  link: string,
  padrao: { assunto: string; html: string },
): { assunto: string; html: string } {
  const base = EMAIL_CATALOGO[chave].padrao;
  const assunto = t.assunto?.trim()
    ? preencherVariaveis(t.assunto.trim(), vars)
    : padrao.assunto;
  if (!t.titulo?.trim() && !t.mensagem?.trim() && !t.botaoTexto?.trim()) {
    return { assunto, html: padrao.html };
  }

  const mensagem = t.mensagem?.trim() || base.mensagem;
  const paragrafos = preencherVariaveis(mensagem, vars, escapeHtml)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${ESTILO_PARAGRAFO}">${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
  const botao = escapeHtml(t.botaoTexto?.trim() || base.botaoTexto);
  const html = shellEmailPlataforma({
    titulo: preencherVariaveis(t.titulo?.trim() || base.titulo, vars, escapeHtml),
    corpoHtml: `${paragrafos}
      <div style="text-align:center;margin-top:24px;">
        <a href="${link}" style="${ESTILO_BOTAO}">${botao}</a>
      </div>`,
  });
  return { assunto, html };
}

/**
 * Aplica a personalização do admin (tabela email_templates) sobre o e-mail
 * padrão. null = e-mail desligado no admin. Sem personalização, devolve o
 * padrão intacto; se o banco falhar, também (e-mail nunca deixa de sair por isso).
 */
async function personalizarEmail(
  chave: EmailChave,
  vars: Record<string, string>,
  link: string,
  padrao: { assunto: string; html: string },
): Promise<{ assunto: string; html: string } | null> {
  const t = await prisma.emailTemplate
    .findUnique({ where: { chave } })
    .catch(() => null);
  if (!t) return padrao;
  if (!t.ativo) return null;
  return aplicarPersonalizacao(chave, t, vars, link, padrao);
}

/** Valores de exemplo da prévia no admin. */
const VARS_EXEMPLO: Record<string, string> = {
  nome: "João",
  negocio: "Barbearia do João",
  endereco: "barbeariadojoao.poeira.tech",
  plano: "Profissional",
  dias_trial: "7",
  valor: "R$ 89,90",
  metodo: "Pix",
  servico: "Tráfego pago",
};

/**
 * Prévia no admin: o rascunho (ainda não salvo) aplicado sobre o layout. Sem
 * nenhum texto personalizado, mostra o padrão do catálogo no layout Poeira Tecnologia.
 */
export function previaEmailPersonalizado(
  chave: EmailChave,
  rascunho: Omit<PersonalizacaoEmail, "ativo">,
): { assunto: string; html: string } {
  const base = EMAIL_CATALOGO[chave].padrao;
  const vazio = !rascunho.titulo?.trim() && !rascunho.mensagem?.trim() && !rascunho.botaoTexto?.trim();
  return aplicarPersonalizacao(
    chave,
    { ativo: true, ...rascunho, titulo: vazio ? base.titulo : rascunho.titulo },
    VARS_EXEMPLO,
    "#",
    { assunto: preencherVariaveis(base.assunto, VARS_EXEMPLO), html: "" },
  );
}

async function enviarPersonalizado(
  chave: EmailChave,
  para: string,
  vars: Record<string, string>,
  link: string,
  padrao: { assunto: string; html: string },
) {
  const final = await personalizarEmail(chave, vars, link, padrao);
  if (!final) return null;
  return enviarEmail({ para, assunto: final.assunto, html: final.html });
}

/** Pagamento confirmado (1ª ativação) — honesto com o método real. */
export async function enviarEmailPagamentoConfirmado(opts: {
  para: string;
  nome: string;
  nomePlano: string;
  valor: number;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | string | null;
  proximaCobranca?: Date | string | null;
}) {
  const metodo = rotuloMetodoPagamentoEmail(opts.metodoPagamento);
  const proxima = formatarDataEmail(opts.proximaCobranca);
  const ehPix = opts.metodoPagamento === "PIX" || opts.metodoPagamento === "BOLETO";
  const renovacao = ehPix
    ? proxima
      ? `Renovação manual — a próxima cobrança em ${proxima} será via ${metodo}.`
      : `Renovação manual — a próxima cobrança será via ${metodo}.`
    : proxima
      ? `Renovação automática no cartão. Próxima cobrança em ${proxima}.`
      : "Renovação automática no cartão cadastrado.";

  const html = shellEmailPlataforma({
    titulo: `Bem-vindo ao ${escapeHtml(opts.nomePlano)}!`,
    corpoHtml: `
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Olá, <strong style="color:#1a1c1e;">${escapeHtml(opts.nome)}</strong>!
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Confirmamos seu pagamento via <strong style="color:#1a1c1e;">${metodo}</strong>.
        Sua assinatura do <strong style="color:#1a1c1e;">Plano ${escapeHtml(opts.nomePlano)}</strong> está ativa.
      </p>
      <div style="background:#f8f7f4;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="margin:0 0 8px;color:#5a626b;font-size:13px;">Valor</p>
        <p style="margin:0 0 12px;color:#1a1c1e;font-size:28px;font-weight:800;">
          ${formatarMoedaEmail(opts.valor)}<span style="font-size:14px;font-weight:400;color:#666">/mês</span>
        </p>
        <p style="margin:0;color:#5a626b;font-size:14px;">${renovacao}</p>
      </div>
      <div style="text-align:center;">
        <a href="${getBaseUrl()}/dashboard" style="display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;">
          Acessar meu painel →
        </a>
      </div>
    `,
  });

  return enviarPersonalizado(
    "pagamento_confirmado",
    opts.para,
    {
      nome: opts.nome,
      plano: opts.nomePlano,
      valor: formatarMoedaEmail(opts.valor),
      metodo,
    },
    `${getBaseUrl()}/dashboard`,
    { assunto: `Bem-vindo ao ${opts.nomePlano}! — Poeira Tecnologia`, html },
  );
}

/** Renovação / mensalidade confirmada. */
export async function enviarEmailRenovacaoConfirmada(opts: {
  para: string;
  nome: string;
  nomePlano: string;
  valor: number;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | string | null;
  proximaCobranca?: Date | string | null;
}) {
  const metodo = rotuloMetodoPagamentoEmail(opts.metodoPagamento);
  const proxima = formatarDataEmail(opts.proximaCobranca);
  const html = shellEmailPlataforma({
    titulo: "Mensalidade paga ✓",
    corpoHtml: `
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Olá, <strong style="color:#1a1c1e;">${escapeHtml(opts.nome)}</strong>!
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Recebemos o pagamento via <strong style="color:#1a1c1e;">${metodo}</strong>
        do <strong style="color:#1a1c1e;">Plano ${escapeHtml(opts.nomePlano)}</strong>.
      </p>
      <div style="background:#f8f7f4;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="margin:0;color:#1a1c1e;font-size:28px;font-weight:800;">
          ${formatarMoedaEmail(opts.valor)}
        </p>
        ${proxima ? `<p style="margin:12px 0 0;color:#5a626b;font-size:14px;">Próxima cobrança em ${proxima}.</p>` : ""}
      </div>
      <div style="text-align:center;">
        <a href="${getBaseUrl()}/dashboard" style="display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;">
          Acessar meu painel →
        </a>
      </div>
    `,
  });

  return enviarPersonalizado(
    "renovacao_confirmada",
    opts.para,
    {
      nome: opts.nome,
      plano: opts.nomePlano,
      valor: formatarMoedaEmail(opts.valor),
      metodo,
    },
    `${getBaseUrl()}/dashboard`,
    { assunto: "Mensalidade paga — Poeira Tecnologia", html },
  );
}

/** Pagamento recusado. */
export async function enviarEmailPagamentoRecusado(opts: {
  para: string;
  nome: string;
  nomePlano?: string | null;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | string | null;
  motivo?: string | null;
}) {
  const metodo = rotuloMetodoPagamentoEmail(opts.metodoPagamento);
  const plano = opts.nomePlano ? ` do Plano ${escapeHtml(opts.nomePlano)}` : "";
  const html = shellEmailPlataforma({
    titulo: "Pagamento não confirmado",
    corpoHtml: `
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Olá, <strong style="color:#1a1c1e;">${escapeHtml(opts.nome)}</strong>!
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Não conseguimos confirmar seu pagamento via <strong style="color:#1a1c1e;">${metodo}</strong>${plano}.
      </p>
      ${
        opts.motivo
          ? `<p style="margin:0 0 16px;color:#5a626b;font-size:14px;line-height:1.6;">${escapeHtml(opts.motivo)}</p>`
          : ""
      }
      <p style="margin:0 0 24px;color:#5a626b;font-size:16px;line-height:1.6;">
        Você pode tentar de novo quando quiser.
      </p>
      <div style="text-align:center;">
        <a href="${getBaseUrl()}/precos" style="display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;">
          Refazer checkout →
        </a>
      </div>
    `,
  });

  return enviarPersonalizado(
    "pagamento_recusado",
    opts.para,
    { nome: opts.nome, plano: opts.nomePlano ?? "", metodo },
    `${getBaseUrl()}/precos`,
    { assunto: "Pagamento não confirmado — Poeira Tecnologia", html },
  );
}

/** Assinatura cancelada. */
export async function enviarEmailAssinaturaCancelada(opts: {
  para: string;
  nome: string;
  nomePlano: string;
  motivo?: string | null;
}) {
  const html = shellEmailPlataforma({
    titulo: "Assinatura cancelada",
    corpoHtml: `
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Olá, <strong style="color:#1a1c1e;">${escapeHtml(opts.nome)}</strong>!
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Sua assinatura do <strong style="color:#1a1c1e;">Plano ${escapeHtml(opts.nomePlano)}</strong> foi cancelada.
      </p>
      ${
        opts.motivo
          ? `<p style="margin:0 0 16px;color:#5a626b;font-size:14px;line-height:1.6;">${escapeHtml(opts.motivo)}</p>`
          : ""
      }
      <div style="text-align:center;margin-top:24px;">
        <a href="${getBaseUrl()}/precos" style="display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;">
          Escolher um plano →
        </a>
      </div>
    `,
  });

  return enviarPersonalizado(
    "assinatura_cancelada",
    opts.para,
    { nome: opts.nome, plano: opts.nomePlano },
    `${getBaseUrl()}/precos`,
    { assunto: "Assinatura cancelada — Poeira Tecnologia", html },
  );
}

/** Troca de método de pagamento (Pix ↔ cartão). */
export async function enviarEmailTrocaMetodoPagamento(opts: {
  to: string;
  nome: string | null;
  metodoNovo: "PIX" | "CARTAO";
  proximaCobranca?: Date | string | null;
}) {
  const nome = (opts.nome ?? "").trim() || "cliente";
  const metodoLabel = opts.metodoNovo === "PIX" ? "Pix" : "cartão de crédito";
  let dataRenovacao = "";
  if (opts.proximaCobranca) {
    const d =
      typeof opts.proximaCobranca === "string"
        ? new Date(opts.proximaCobranca)
        : opts.proximaCobranca;
    if (!Number.isNaN(d.getTime())) {
      dataRenovacao = d.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    }
  }

  const html = shellEmailPlataforma({
    titulo: "Método de pagamento atualizado",
    corpoHtml: `
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Olá, <strong style="color:#1a1c1e;">${escapeHtml(nome)}</strong>!
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Seu método de pagamento foi alterado para <strong style="color:#1a1c1e;">${escapeHtml(metodoLabel)}</strong>.
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        ${
          opts.metodoNovo === "PIX"
            ? dataRenovacao
              ? `Na renovação em ${escapeHtml(dataRenovacao)}, você receberá um QR Code Pix para pagar manualmente.`
              : "Na próxima renovação, você receberá um QR Code Pix para pagar manualmente."
            : dataRenovacao
              ? `A partir de ${escapeHtml(dataRenovacao)}, a renovação será cobrada automaticamente no cartão.`
              : "A próxima renovação será cobrada automaticamente no cartão."
        }
      </p>
      <div style="text-align:center;margin-top:24px;">
        <a href="${getBaseUrl()}/dashboard?aba=plano" style="display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;">
          Ver Meu Plano →
        </a>
      </div>
    `,
  });

  return enviarPersonalizado(
    "troca_metodo",
    opts.to,
    { nome, metodo: metodoLabel },
    `${getBaseUrl()}/dashboard?aba=plano`,
    { assunto: "Método de pagamento atualizado — Poeira Tecnologia", html },
  );
}

export async function enviarEmailCobrancaServico(opts: {
  para: string;
  nome: string;
  servicoNome: string;
  valor: number;
  tipo: "AVULSO" | "RECORRENTE";
  link: string;
}) {
  const tipoLabel = opts.tipo === "RECORRENTE" ? "recorrente (mensal)" : "pagamento único";
  const html = shellEmailPlataforma({
    titulo: `Cobrança — ${escapeHtml(opts.servicoNome)}`,
    corpoHtml: `
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Olá, <strong style="color:#1a1c1e;">${escapeHtml(opts.nome)}</strong>!
      </p>
      <p style="margin:0 0 16px;color:#5a626b;font-size:16px;line-height:1.6;">
        Geramos o link de pagamento ${escapeHtml(tipoLabel)} do serviço
        <strong style="color:#1a1c1e;">${escapeHtml(opts.servicoNome)}</strong>
        no valor de <strong style="color:#1a1c1e;">R$ ${opts.valor.toFixed(2).replace(".", ",")}</strong>.
      </p>
      <div style="text-align:center;margin-top:24px;">
        <a href="${opts.link}" style="display:inline-block;background:#1F5C3F;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-size:15px;font-weight:700;">
          Pagar agora →
        </a>
      </div>
    `,
  });

  return enviarPersonalizado(
    "cobranca_servico",
    opts.para,
    {
      nome: opts.nome,
      servico: opts.servicoNome,
      valor: formatarMoedaEmail(opts.valor),
    },
    opts.link,
    { assunto: `Pagamento do serviço ${opts.servicoNome} — Poeira Tecnologia`, html },
  );
}



/** Contato frio convertido: a página já estava pronta; aqui vai a chave. */
export async function enviarEmailContatoFrio(opts: {
  para: string;
  nome: string;
  negocio: string;
  subdominio: string;
  senhaTemporaria: string;
  trialAte: Date;
}) {
  const siteUrl = buildTenantOrigin(opts.subdominio, getBaseUrl());
  const loginUrl = `${siteUrl}/login`;
  const endereco = siteUrl.replace(/^https?:\/\//, "");
  const ate = opts.trialAte.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const passos = [
    "Entre e troque a senha temporária pela sua.",
    "Confira os serviços e os preços.",
    "Coloque o link na bio do Instagram e no seu perfil do Google.",
  ];
  const linha = (rotulo: string, valor: string) => `
    <p style="margin:0 0 4px;color:#5a626b;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">${rotulo}</p>
    <p style="margin:0 0 14px;color:#1a1c1e;font-size:17px;font-weight:700;">${escapeHtml(valor)}</p>`;

  const html = shellEmailPlataforma({
    titulo: `${escapeHtml(opts.nome)}, sua página está no ar`,
    corpoHtml: `
      <p style="${ESTILO_PARAGRAFO}">
        A página da <strong style="color:#1a1c1e;">${escapeHtml(opts.negocio)}</strong> já está pronta, com serviços, horários e agendamento online. Seus clientes já podem marcar sozinhos. Você tem teste grátis até <strong style="color:#1a1c1e;">${ate}</strong>, sem cartão.
      </p>
      <div style="background:#f8f7f4;border-radius:12px;padding:20px 20px 6px;margin-bottom:24px;">
        ${linha("Sua página", endereco)}
        ${linha("E-mail de acesso", opts.para)}
        ${linha("Senha temporária", opts.senhaTemporaria)}
      </div>
      <div style="text-align:center;margin-bottom:16px;">
        <a href="${loginUrl}" style="${ESTILO_BOTAO}">Entrar no meu painel →</a>
      </div>
      <p style="text-align:center;margin:0 0 28px;">
        <a href="${siteUrl}" style="color:#1F5C3F;font-size:14px;text-decoration:none;">Ver minha página</a>
      </p>
      <div style="border-top:1px solid #e4e2dc;padding-top:24px;">
        <p style="margin:0 0 12px;color:#1a1c1e;font-size:15px;font-weight:600;">Como começar:</p>
        ${passos
          .map(
            (p, i) =>
              `<p style="margin:0 0 8px;color:#5a626b;font-size:14px;"><strong style="color:#1a1c1e;">${i + 1}.</strong> ${p}</p>`,
          )
          .join("")}
      </div>`,
  });

  return enviarEmail({
    para: opts.para,
    assunto: "Sua página na Poeira Tecnologia está no ar",
    html,
  });
}

/** Aviso interno: alguém pediu pra gente montar o sistema. Vai pro dono da Poeira Tecnologia. */
export async function enviarEmailNovoLead(opts: {
  para: string;
  negocio: string;
  whatsapp: string;
  nicho: string;
  linkWhatsapp: string;
}) {
  const html = shellEmailPlataforma({
    titulo: `${escapeHtml(opts.negocio)} quer que você monte o sistema`,
    corpoHtml: `
      <p style="${ESTILO_PARAGRAFO}">
        Pediu pela landing (${escapeHtml(opts.nicho)}). Chame no WhatsApp, pegue os serviços e deixe tudo pronto.
      </p>
      <div style="background:#f8f7f4;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="margin:0 0 4px;color:#5a626b;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Negócio</p>
        <p style="margin:0 0 14px;color:#1a1c1e;font-size:17px;font-weight:700;">${escapeHtml(opts.negocio)}</p>
        <p style="margin:0 0 4px;color:#5a626b;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">WhatsApp</p>
        <p style="margin:0;color:#1a1c1e;font-size:17px;font-weight:700;">${escapeHtml(opts.whatsapp)}</p>
      </div>
      <div style="text-align:center;">
        <a href="${opts.linkWhatsapp}" style="${ESTILO_BOTAO}">Abrir WhatsApp →</a>
      </div>`,
  });

  return enviarEmail({
    para: opts.para,
    assunto: `Novo lead: ${opts.negocio} quer que monte o sistema`,
    html,
  });
}
