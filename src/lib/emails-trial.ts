import "server-only";

import { AccountStatus } from "@/generated/prisma/client";
import { obterAtivacaoEmLote } from "@/lib/admin/ativacao-conta";
import { ETAPA_ATIVACAO_LABEL, type EtapaAtivacao } from "@/lib/admin/ativacao-etapas";
import {
  enviarEmail,
  escapeHtml,
  ESTILO_BOTAO,
  ESTILO_PARAGRAFO,
  getBaseUrl,
  shellEmailPlataforma,
} from "@/lib/email";
import { obterPlanoFundadorDaConta, ofertaFundadorValida } from "@/lib/plano-fundador";
import { prisma } from "@/lib/prisma";
import { buildTenantOrigin } from "@/lib/tenant";
import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Acompanhamento do teste grátis: um e-mail por vez, só quando faz sentido
 * (parou, não configurou, nunca recebeu agendamento, teste acabando), sempre
 * com "não quero mais receber". Mais a campanha avulsa de novidades.
 */

const DIA_MS = 86_400_000;

export const CAMPANHA_NOVIDADES = "novidades-2026-10-19";

export type ChaveEmailTrial =
  | "d1-link"
  | "d3-parou"
  | "d6-primeiro-agendamento"
  | "fundador-acabando"
  | "ultimo-dia"
  | typeof CAMPANHA_NOVIDADES;

type ContextoConta = {
  accountId: string;
  para: string;
  primeiroNome: string;
  negocio: string;
  siteUrl: string;
  loginUrl: string;
  etapa: EtapaAtivacao;
  agendamentos: number;
  diasDesdeCriacao: number;
  diasRestantes: number | null;
  semAcessoHaDias: number | null;
  fundadorPreco: number | null;
  descadastroUrl: string;
};

/* ---------------- descadastro ---------------- */

function segredo() {
  return process.env.AUTH_SECRET ?? process.env.CRON_SECRET ?? "plataforma";
}

export function tokenDescadastro(accountId: string) {
  return createHmac("sha256", segredo()).update(`descadastro:${accountId}`).digest("hex").slice(0, 32);
}

export function tokenDescadastroValido(accountId: string, token: string) {
  const esperado = Buffer.from(tokenDescadastro(accountId));
  const recebido = Buffer.from(token);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

function urlDescadastro(accountId: string) {
  const base = getBaseUrl().replace(/\/$/, "");
  return `${base}/api/email/descadastrar?c=${encodeURIComponent(accountId)}&t=${tokenDescadastro(accountId)}`;
}

/* ---------------- conteúdo ---------------- */

function whatsappPlataforma(texto: string) {
  const numero = (process.env.NEXT_PUBLIC_WHATSAPP_PLATAFORMA ?? "").replace(/\D/g, "");
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}

const ESTILO_SECUNDARIO =
  "display:inline-block;color:#1F5C3F;text-decoration:none;font-size:15px;font-weight:600;";

function blocoLink(ctx: ContextoConta) {
  const host = ctx.siteUrl.replace(/^https?:\/\//, "");
  return `
    <div style="background:#f8f7f4;border-radius:12px;padding:18px 20px;margin:0 0 20px;">
      <p style="margin:0 0 4px;color:#5a626b;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;">Seu link de agendamento</p>
      <p style="margin:0;color:#1a1c1e;font-size:18px;font-weight:700;">${escapeHtml(host)}</p>
    </div>`;
}

function blocoConfiguramos(ctx: ContextoConta) {
  const wa = whatsappPlataforma(
    `Oi! Sou da ${ctx.negocio} e quero que a Poeira Tecnologia configure minha conta.`,
  );
  if (!wa) return "";
  return `
    <div style="border:1px solid #e4e2dc;border-radius:12px;padding:18px 20px;margin:24px 0 0;">
      <p style="margin:0 0 6px;color:#1a1c1e;font-size:15px;font-weight:700;">Sem tempo? A gente configura pra você, sem custo.</p>
      <p style="margin:0 0 12px;color:#5a626b;font-size:14px;line-height:1.5;">Manda seus serviços, preços e horários no WhatsApp e a nossa equipe deixa tudo pronto. Gente de verdade do outro lado.</p>
      <a href="${wa}" style="${ESTILO_SECUNDARIO}">Chamar a Poeira Tecnologia no WhatsApp →</a>
    </div>`;
}

function lista(itens: string[]) {
  return `<ul style="margin:0 0 20px;padding-left:20px;color:#5a626b;font-size:15px;line-height:1.7;">${itens
    .map((i) => `<li>${i}</li>`)
    .join("")}</ul>`;
}

function botao(href: string, texto: string) {
  return `<div style="text-align:center;margin:8px 0 4px;"><a href="${href}" style="${ESTILO_BOTAO}">${texto}</a></div>`;
}

const PITCH_LINK =
  "Seu cliente não precisa depender de ninguém respondendo no WhatsApp. Coloque o link na bio do Instagram, direcione seus clientes pra lá e pronto: é tudo automático. Você se concentra em dar o melhor do seu serviço.";

export function montarEmail(chave: ChaveEmailTrial, ctx: ContextoConta) {
  const nome = escapeHtml(ctx.primeiroNome || "tudo bem");
  const negocio = escapeHtml(ctx.negocio);
  let assunto = "";
  let titulo = "";
  let corpo = "";

  switch (chave) {
    case "d1-link":
      assunto = `${ctx.primeiroNome ? `${ctx.primeiroNome}, s` : "S"}eus clientes já podem marcar sozinhos`;
      titulo = `A ${negocio} já recebe agendamentos 🎉`;
      corpo = `
        <p style="${ESTILO_PARAGRAFO}">Oi, ${nome}! Seu site de agendamento já está no ar. Falta só uma coisa pra ele trabalhar por você:</p>
        ${blocoLink(ctx)}
        <p style="${ESTILO_PARAGRAFO}">${PITCH_LINK}</p>
        ${lista([
          "No Instagram, toque em <strong>Editar perfil → Links</strong>.",
          "Cole o seu link e salve.",
          "Mande o link uma vez pros clientes no WhatsApp. Pronto.",
        ])}
        ${botao(ctx.loginUrl, "Abrir meu painel →")}
        ${blocoConfiguramos(ctx)}`;
      break;
    case "d3-parou":
      assunto = `Você parou em "${ETAPA_ATIVACAO_LABEL[ctx.etapa]}". Leva 2 minutos.`;
      titulo = "Falta pouco pra sua agenda andar sozinha";
      corpo = `
        <p style="${ESTILO_PARAGRAFO}">Oi, ${nome}! Vi que a configuração da ${negocio} parou em <strong>${escapeHtml(ETAPA_ATIVACAO_LABEL[ctx.etapa])}</strong>.</p>
        <p style="${ESTILO_PARAGRAFO}">A conta já vem com serviços de exemplo e horário pronto. É só conferir os preços e colocar seu link na bio. Em 2 minutos seus clientes já marcam sozinhos.</p>
        ${botao(ctx.loginUrl, "Terminar em 2 minutos →")}
        ${blocoConfiguramos(ctx)}`;
      break;
    case "d6-primeiro-agendamento":
      assunto = "Já viu um agendamento chegando sozinho?";
      titulo = "Faça o teste: marque um horário no seu próprio site";
      corpo = `
        <p style="${ESTILO_PARAGRAFO}">Oi, ${nome}! A melhor forma de confiar no sistema é ver ele funcionando.</p>
        ${lista([
          "Abra seu site no celular, como se fosse um cliente.",
          "Escolha o serviço, o profissional e um horário.",
          "Confirme com seu nome e WhatsApp — e veja o horário aparecer na sua agenda.",
        ])}
        ${blocoLink(ctx)}
        ${botao(ctx.siteUrl, "Abrir meu site →")}
        <p style="${ESTILO_PARAGRAFO};margin-top:20px;">${PITCH_LINK}</p>
        ${blocoConfiguramos(ctx)}`;
      break;
    case "fundador-acabando":
      assunto = `Seu preço de fundador acaba em ${ctx.diasRestantes ?? "poucos"} dias`;
      titulo = "Trave o plano mais completo pelo preço de fundador";
      corpo = `
        <p style="${ESTILO_PARAGRAFO}">Oi, ${nome}! Como fundador, a ${negocio} pode ficar com tudo do plano Elite por <strong>${ctx.fundadorPreco ? `R$ ${ctx.fundadorPreco.toFixed(2).replace(".", ",")}` : "preço de fundador"}/mês, para sempre</strong> — mesmo quando o preço subir.</p>
        ${lista([
          "Sem fidelidade: cancela quando quiser.",
          "Seus dados e clientes continuam seus.",
          "Suporte de gente de verdade no WhatsApp.",
        ])}
        ${botao(ctx.loginUrl, "Garantir meu preço de fundador →")}
        ${blocoConfiguramos(ctx)}`;
      break;
    case "ultimo-dia":
      assunto = "Seu teste grátis acaba amanhã";
      titulo = "Não perca o que você já configurou";
      corpo = `
        <p style="${ESTILO_PARAGRAFO}">Oi, ${nome}! O teste da ${negocio} acaba amanhã. Seu site, sua agenda e seus clientes continuam aqui — é só ativar um plano pra seguir recebendo agendamentos.</p>
        ${botao(ctx.loginUrl, "Ver planos e continuar →")}
        ${blocoConfiguramos(ctx)}`;
      break;
    case CAMPANHA_NOVIDADES:
      assunto = "A Poeira Tecnologia mudou: agora é mais fácil (e a gente configura pra você)";
      titulo = "Atualizamos a Poeira Tecnologia pra você começar em 2 minutos";
      corpo = `
        <p style="${ESTILO_PARAGRAFO}">Oi, ${nome}! Ouvimos quem está testando e mudamos o que travava. Olha o que tem de novo na ${negocio}:</p>
        ${lista([
          "<strong>Site de agendamento novo</strong>: o cliente escolhe o profissional, os serviços e o horário sozinho.",
          "<strong>Painel que já vem pronto</strong>: tudo ligado, sem telas pra desbloquear.",
          "<strong>Passo a passo do link na bio</strong>: em 1 minuto seu Instagram vira agenda.",
          "<strong>A gente configura pra você</strong>, sem custo, se preferir.",
        ])}
        <p style="${ESTILO_PARAGRAFO}">${PITCH_LINK}</p>
        ${ctx.etapa !== "primeiro_agendamento" && ctx.etapa !== "pagou" ? `<p style="${ESTILO_PARAGRAFO}">Você tinha parado em <strong>${escapeHtml(ETAPA_ATIVACAO_LABEL[ctx.etapa])}</strong>. Volta hoje e termina em 2 minutos.</p>` : ""}
        ${blocoLink(ctx)}
        ${botao(ctx.loginUrl, "Ver as novidades no meu painel →")}
        ${blocoConfiguramos(ctx)}`;
      break;
  }

  const html = shellEmailPlataforma({
    titulo,
    corpoHtml: corpo,
    rodapeHtml: `<p style="margin:10px 0 0;font-size:12px;"><a href="${ctx.descadastroUrl}" style="color:#9ca3af;">Não quero mais receber estes e-mails</a></p>`,
  });
  return { assunto, html };
}

/* ---------------- quem recebe o quê ---------------- */

/** Ordem da sequência: depois de mandar uma, as anteriores não saem mais. */
const ORDEM: ChaveEmailTrial[] = [
  "d1-link",
  "d3-parou",
  "d6-primeiro-agendamento",
  "fundador-acabando",
  "ultimo-dia",
];

/** A chave que faz sentido agora (uma por vez), ou null. */
function proximaChave(ctx: ContextoConta, enviadas: Set<string>): ChaveEmailTrial | null {
  const ultima = Math.max(-1, ...[...enviadas].map((c) => ORDEM.indexOf(c as ChaveEmailTrial)));
  const pode = (c: ChaveEmailTrial) => !enviadas.has(c) && ORDEM.indexOf(c) > ultima;
  if (ctx.diasRestantes === 1 && pode("ultimo-dia")) return "ultimo-dia";
  if (ctx.fundadorPreco && ctx.diasRestantes !== null && ctx.diasRestantes <= 3 && pode("fundador-acabando")) {
    return "fundador-acabando";
  }
  const parado = ctx.semAcessoHaDias === null || ctx.semAcessoHaDias >= 2;
  const semConfigurar = ["cadastrou", "servicos", "profissionais", "horarios"].includes(ctx.etapa);
  if (ctx.diasDesdeCriacao >= 6 && ctx.agendamentos === 0 && pode("d6-primeiro-agendamento")) {
    return "d6-primeiro-agendamento";
  }
  if (ctx.diasDesdeCriacao >= 3 && (semConfigurar || parado) && ctx.agendamentos === 0 && pode("d3-parou")) {
    return "d3-parou";
  }
  if (ctx.diasDesdeCriacao >= 1 && ctx.agendamentos === 0 && pode("d1-link")) return "d1-link";
  return null;
}

async function contextos(accountIds?: string[]) {
  const contas = await prisma.account.findMany({
    where: {
      isDemo: false,
      status: AccountStatus.TRIAL,
      // O texto fala do site e do painel da barbearia; outros nichos ficam de fora.
      nicho: "BARBEARIA",
      emailsTrialDesativadosEm: null,
      // Só teste ainda valendo (o vencido é do cron verificar-trials).
      OR: [{ trialExpiraEm: null }, { trialExpiraEm: { gt: new Date() } }],
      ...(accountIds ? { id: { in: accountIds } } : {}),
    },
    select: {
      id: true,
      email: true,
      nome: true,
      createdAt: true,
      trialExpiraEm: true,
      elegivelFundador: true,
      fundadorExpiraEm: true,
      fundadorPlanoId: true,
      trialEmails: { select: { chave: true, enviadoEm: true } },
      users: {
        where: { role: "CLIENT_ADMIN" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { nome: true, email: true },
      },
      unidades: {
        where: { ativa: true },
        orderBy: [{ principal: "desc" }, { createdAt: "asc" }],
        take: 1,
        select: { nome: true, subdominio: { select: { slug: true } } },
      },
    },
  });
  const ativacao = await obterAtivacaoEmLote(contas.map((c) => c.id));
  const agora = Date.now();
  const base = getBaseUrl();

  const resultado: Array<{ ctx: ContextoConta; enviadas: Set<string>; recente: boolean }> = [];
  for (const conta of contas) {
    const slug = conta.unidades[0]?.subdominio?.slug;
    const at = ativacao.get(conta.id);
    if (!slug || !at) continue;
    const dono = conta.users[0];
    const siteUrl = buildTenantOrigin(slug, base);
    let fundadorPreco: number | null = null;
    if (ofertaFundadorValida(conta)) {
      const plano = await obterPlanoFundadorDaConta(conta).catch(() => null);
      fundadorPreco = plano ? Number(plano.preco) : null;
    }
    resultado.push({
      enviadas: new Set(conta.trialEmails.map((e) => e.chave)),
      // Nunca dois e-mails em menos de 2 dias (inclui a campanha).
      recente: conta.trialEmails.some((e) => agora - e.enviadoEm.getTime() < 2 * DIA_MS),
      ctx: {
        accountId: conta.id,
        para: dono?.email ?? conta.email,
        primeiroNome: dono?.nome?.trim().split(/\s+/)[0] ?? "",
        negocio: conta.unidades[0]?.nome ?? conta.nome,
        siteUrl,
        loginUrl: `${siteUrl}/login`,
        etapa: at.etapa,
        agendamentos: at.agendamentos,
        diasDesdeCriacao: Math.floor((agora - conta.createdAt.getTime()) / DIA_MS),
        diasRestantes: conta.trialExpiraEm
          ? Math.max(0, Math.ceil((conta.trialExpiraEm.getTime() - agora) / DIA_MS))
          : null,
        semAcessoHaDias: at.ultimoAcessoEm
          ? Math.floor((agora - new Date(at.ultimoAcessoEm).getTime()) / DIA_MS)
          : null,
        fundadorPreco,
        descadastroUrl: urlDescadastro(conta.id),
      },
    });
  }
  return resultado;
}

/** HTML de um modelo, montado com a primeira conta em teste (só pra conferir). */
export async function previaEmailTrial(chave: ChaveEmailTrial) {
  const exemplo = (await contextos())[0]?.ctx;
  return exemplo ? montarEmail(chave, exemplo).html : null;
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type ResultadoEnvio = { para: string; chave: string; enviado: boolean; erro?: string };

/**
 * Roda a sequência (ou a campanha, com `campanha`). `simular` só lista quem
 * receberia; `teste` manda tudo para um endereço só, sem registrar.
 */
export async function processarEmailsTrial(opts: {
  campanha?: boolean;
  simular?: boolean;
  teste?: string;
  limite?: number;
}): Promise<ResultadoEnvio[]> {
  const lista = await contextos();
  const resultados: ResultadoEnvio[] = [];

  if (opts.teste) {
    const exemplo = lista[0]?.ctx;
    if (!exemplo) return [];
    const chaves: ChaveEmailTrial[] = [
      CAMPANHA_NOVIDADES,
      "d1-link",
      "d3-parou",
      "d6-primeiro-agendamento",
      "fundador-acabando",
      "ultimo-dia",
    ];
    for (const chave of chaves) {
      const { assunto, html } = montarEmail(chave, { ...exemplo, para: opts.teste });
      const r = await enviarEmail({ para: opts.teste, assunto: `[teste] ${assunto}`, html }).catch(
        (e: unknown) => ({ error: e }),
      );
      resultados.push({ para: opts.teste, chave, enviado: !("error" in r && r.error) });
      await pausa(600);
    }
    return resultados;
  }

  for (const { ctx, enviadas, recente } of lista) {
    if (opts.limite && resultados.length >= opts.limite) break;
    const chave = opts.campanha
      ? enviadas.has(CAMPANHA_NOVIDADES)
        ? null
        : CAMPANHA_NOVIDADES
      : recente
        ? null
        : proximaChave(ctx, enviadas);
    if (!chave) continue;
    if (opts.simular) {
      resultados.push({ para: ctx.para, chave, enviado: false });
      continue;
    }
    // Registra antes de enviar: se o envio falhar, não manda duplicado depois.
    const registro = await prisma.trialEmailEnviado
      .create({ data: { accountId: ctx.accountId, chave } })
      .catch(() => null);
    if (!registro) continue;
    const { assunto, html } = montarEmail(chave, ctx);
    const r = await enviarEmail({ para: ctx.para, assunto, html }).catch((e: unknown) => ({ error: e }));
    const erro = "error" in r && r.error ? String((r.error as { message?: string }).message ?? r.error) : undefined;
    if (erro) await prisma.trialEmailEnviado.delete({ where: { id: registro.id } }).catch(() => null);
    resultados.push({ para: ctx.para, chave, enviado: !erro, erro });
    await pausa(600);
  }
  return resultados;
}
