/**
 * Mensagens que saem sozinhas: lembrete na véspera e pedido de avaliação.
 *
 * - Só saem se o negócio ligou em Configurações e o WhatsApp está conectado.
 * - Aparecem na conversa do cliente, como qualquer outra mensagem.
 * - Cada horário é marcado ANTES do envio: reiniciar o servidor não repete.
 * - Horário comercial e uma pausa entre envios, para o número não ser tratado
 *   como disparo em massa.
 */
import "server-only";

import { formatarHora, startOfDayBR, endOfDayBR, toDateKeyBR } from "@/lib/agenda-date";
import { linkAvaliacao } from "@/lib/avaliacao-link";
import { AVALIACAO_PADRAO, LEMBRETE_PADRAO, preencher, primeiroNome } from "@/lib/conversas/automaticas-texto";
import { prisma } from "@/lib/prisma";
import { normalizeBrazilWhatsappNumber } from "@/lib/whatsapp";

export const AUTOR_LEMBRETE = "Lembrete";
const AUTOR_AVALIACAO = "Pedido de avaliação";
const HORA_MS = 60 * 60 * 1000;
const POR_CICLO = 30;

const previa = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 140);
const horaBR = (d: Date) => Number(d.toLocaleString("en-US", { hour: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo" }));

export type Envio = "ok" | "desconectado" | "falhou";

async function conectada(unidadeId: string) {
  const { oficialAtivo } = await import("@/lib/whatsapp-oficial");
  if (await oficialAtivo(unidadeId)) return true;
  const { getEstado } = await import("@/lib/baileys-sessions");
  return getEstado(unidadeId) === "CONECTADO";
}

/** Manda para um cliente da agenda e guarda na conversa dele (abre a conversa se não existir). */
export async function mandarAutomatica(o: { unidadeId: string; accountId: string; cliente: { id: string; nome: string; telefone: string }; texto: string; autorNome: string }): Promise<Envio> {
  let semNove: string;
  try {
    semNove = normalizeBrazilWhatsappNumber(o.cliente.telefone);
  } catch {
    return "falhou";
  }
  if (!(await conectada(o.unidadeId))) return "desconectado";
  const salvo = o.cliente.telefone.replace(/\D/g, "").replace(/^0+/, "").replace(/^55(?=\d{10,11}$)/, "");
  const comNove = salvo.length === 11 ? `55${salvo}` : /^55\d{2}[6-9]/.test(semNove) ? `${semNove.slice(0, 4)}9${semNove.slice(4)}` : semNove;

  let conversa = await prisma.conversaWa.findFirst({ where: { unidadeId: o.unidadeId, telefone: { in: [semNove, comNove] } }, orderBy: { ultimaMensagemEm: "desc" } });
  let telefone = conversa?.telefone ?? comNove;
  let jid = conversa?.jid ?? null;
  if (!jid) {
    const { oficialAtivo } = await import("@/lib/whatsapp-oficial");
    if (!(await oficialAtivo(o.unidadeId))) {
      // Pergunta ao WhatsApp qual é o número certo (com ou sem o nono dígito).
      const { acharNoWhatsapp } = await import("@/lib/baileys-sessions");
      jid = await acharNoWhatsapp(o.unidadeId, [comNove, semNove]);
      if (!jid) return "falhou";
      if (!conversa) telefone = jid.split("@")[0].split(":")[0];
    } else jid = `${telefone}@s.whatsapp.net`;
  }

  const { enviarPeloWhats } = await import("@/lib/conversas/conversas");
  const waId = await enviarPeloWhats(o.unidadeId, telefone, jid, o.texto).catch(() => null);
  if (!waId) return "falhou";

  const agora = new Date();
  conversa ??= await prisma.conversaWa.upsert({
    where: { unidadeId_telefone: { unidadeId: o.unidadeId, telefone } },
    create: { accountId: o.accountId, unidadeId: o.unidadeId, telefone, jid, nome: o.cliente.nome, clienteId: o.cliente.id, etapa: "CLIENTE", naoLidas: 0, ultimaMensagemEm: agora, ultimaPrevia: previa(o.texto) },
    update: {},
  });
  await prisma.$transaction([
    prisma.mensagemWa.create({ data: { conversaId: conversa.id, direcao: "SAIDA", autor: "EQUIPE", autorNome: o.autorNome, texto: o.texto, waId } }),
    prisma.conversaWa.update({ where: { id: conversa.id }, data: { ultimaMensagemEm: agora, ultimaPrevia: previa(o.texto), jid, clienteId: conversa.clienteId ?? o.cliente.id } }),
  ]);
  return "ok";
}

const pausa = () => new Promise((r) => setTimeout(r, process.env.NODE_ENV === "test" ? 0 : 4000 + Math.random() * 5000));

const comServicos = {
  cliente: { select: { id: true, nome: true, telefone: true } },
  servico: { select: { nome: true } },
  itens: { select: { servico: { select: { nome: true } } } },
} as const;
const juntar = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

/** Quem tem horário amanhã. Vários horários da mesma pessoa viram uma mensagem só. */
async function lembretes(unidadeId: string, texto: string, agora: Date) {
  const h = horaBR(agora);
  if (h < 10 || h >= 20) return 0;
  const amanha = toDateKeyBR(new Date(agora.getTime() + 24 * HORA_MS));
  const ags = await prisma.agendamento.findMany({
    where: {
      unidadeId,
      status: { in: ["AGUARDANDO", "CONFIRMADO"] },
      dataHoraInicio: { gte: startOfDayBR(amanha), lte: endOfDayBR(amanha) },
      // Marcou há pouco: a pessoa ainda lembra.
      OR: [{ criadoEm: null }, { criadoEm: { lte: new Date(agora.getTime() - 6 * HORA_MS) } }],
    },
    orderBy: { dataHoraInicio: "asc" },
    include: comServicos,
  });
  const porTelefone = new Map<string, typeof ags>();
  for (const a of ags) {
    if (a.lembretePara?.getTime() === a.dataHoraInicio.getTime()) continue;
    const tel = a.cliente.telefone.replace(/\D/g, "").slice(-8);
    if (tel) porTelefone.set(tel, [...(porTelefone.get(tel) ?? []), a]);
  }
  let enviados = 0;
  for (const grupo of [...porTelefone.values()].slice(0, POR_CICLO)) {
    const meus: typeof ags = [];
    for (const a of grupo) {
      const { count } = await prisma.agendamento.updateMany({
        where: { id: a.id, dataHoraInicio: a.dataHoraInicio, status: { in: ["AGUARDANDO", "CONFIRMADO"] }, OR: [{ lembretePara: null }, { lembretePara: { not: a.dataHoraInicio } }] },
        data: { lembretePara: a.dataHoraInicio },
      });
      if (count) meus.push(a);
    }
    if (!meus.length) continue;
    const primeiro = meus[0];
    const r = await mandarAutomatica({
      unidadeId,
      accountId: primeiro.accountId,
      cliente: primeiro.cliente,
      autorNome: AUTOR_LEMBRETE,
      texto: preencher(texto, {
        nome: primeiroNome(primeiro.cliente.nome),
        data: primeiro.dataHoraInicio.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }),
        hora: juntar([...new Set(meus.map((a) => formatarHora(a.dataHoraInicio)))]),
        servico: juntar([...new Set(meus.flatMap((a) => (a.itens.length ? a.itens.map((i) => i.servico.nome) : [a.servico?.nome ?? "atendimento"])))]),
      }),
    });
    if (r === "desconectado") {
      // Não saiu nada: solta para tentar de novo quando reconectar.
      await prisma.agendamento.updateMany({ where: { id: { in: meus.map((a) => a.id) } }, data: { lembretePara: null } });
      return enviados;
    }
    if (r === "ok") enviados++;
    await pausa();
  }
  return enviados;
}

/** Atendimentos que acabaram há 2 h ou mais (até um dia). Uma vez por mês por cliente, no máximo. */
async function avaliacoes(unidadeId: string, texto: string, agora: Date) {
  const h = horaBR(agora);
  if (h < 9 || h >= 20) return 0;
  const ags = await prisma.agendamento.findMany({
    where: { unidadeId, status: "COMPARECEU", pedidoAvaliacaoEm: null, dataHoraFim: { gte: new Date(agora.getTime() - 26 * HORA_MS), lte: new Date(agora.getTime() - 2 * HORA_MS) } },
    orderBy: { dataHoraFim: "asc" },
    include: { cliente: comServicos.cliente },
    take: POR_CICLO,
  });
  const mes = new Date(agora.getTime() - 30 * 24 * HORA_MS);
  let enviados = 0;
  for (const a of ags) {
    const jaPediu = await prisma.agendamento.findFirst({ where: { unidadeId, cliente: { telefone: a.cliente.telefone }, pedidoAvaliacaoEm: { gte: mes } }, select: { id: true } });
    const jaAvaliou = await prisma.avaliacao.findFirst({ where: { unidadeId, clienteId: a.clienteId, criadaEm: { gte: mes } }, select: { id: true } });
    if (jaPediu || jaAvaliou) continue;
    const link = await linkAvaliacao(unidadeId, a.id);
    if (!link) return enviados;
    const { count } = await prisma.agendamento.updateMany({ where: { id: a.id, pedidoAvaliacaoEm: null }, data: { pedidoAvaliacaoEm: agora } });
    if (!count) continue;
    const base = preencher(texto, { nome: primeiroNome(a.cliente.nome), link });
    const r = await mandarAutomatica({ unidadeId, accountId: a.accountId, cliente: a.cliente, autorNome: AUTOR_AVALIACAO, texto: base.includes(link) ? base : `${base}\n${link}` });
    if (r === "desconectado") {
      await prisma.agendamento.update({ where: { id: a.id }, data: { pedidoAvaliacaoEm: null } });
      return enviados;
    }
    if (r === "ok") enviados++;
    await pausa();
  }
  return enviados;
}

/** Uma volta por todas as unidades que ligaram alguma mensagem automática. */
export async function rodarAutomaticas(agora = new Date()) {
  const configs = await prisma.tenantSiteConfig.findMany({
    where: { OR: [{ lembreteLigado: true }, { avaliacaoLigada: true }] },
    select: { unidadeId: true, lembreteLigado: true, lembreteTexto: true, avaliacaoLigada: true, avaliacaoTexto: true },
  });
  let enviados = 0;
  await Promise.all(
    configs.map(async (c) => {
      if (!(await conectada(c.unidadeId))) return;
      try {
        if (c.lembreteLigado) enviados += await lembretes(c.unidadeId, c.lembreteTexto?.trim() || LEMBRETE_PADRAO, agora);
        if (c.avaliacaoLigada) enviados += await avaliacoes(c.unidadeId, c.avaliacaoTexto?.trim() || AVALIACAO_PADRAO, agora);
      } catch (e) {
        console.error("[automaticas]", c.unidadeId, e instanceof Error ? e.message : e);
      }
    }),
  );
  return { unidades: configs.length, enviados };
}

const SIM = /^(1|s|ss|sim+|ok|okay|confirmo|confirmado|confirmada|confirmar|pode confirmar|sim confirmo|sim confirmado|sim pode confirmar|sim estarei ai|estarei ai|vou sim|sim vou|com certeza|isso|fechado|combinado|blz|beleza|👍|✅|👌|🙏)$/u;
/** "Sim!!", "Confirmo, obrigado 👍" → é um sim claro? Na dúvida, não. */
export function ehSim(texto: string) {
  const t = texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u{1F3FB}-\u{1F3FF}\ufe0f]/gu, "")
    .replace(/[.,!;:]+/g, " ")
    .replace(/\b(obrigad[oa]|obg|valeu|vlw|por favor|pfv|bom dia|boa tarde|boa noite|oi|ola)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (SIM.test(t)) return true;
  const semEmoji = t.replace(/[\p{Extended_Pictographic}]/gu, "").replace(/\s+/g, " ").trim();
  return semEmoji !== t && SIM.test(semEmoji);
}

/**
 * Resposta ao lembrete: "sim" confirma na agenda, sem gastar IA. Só vale se a
 * última coisa que mandamos foi o lembrete. Devolve true se resolveu.
 */
export async function confirmarPeloLembrete(conversa: { id: string; unidadeId: string; telefone: string; jid: string | null }, texto: string) {
  if (!ehSim(texto)) return false;
  const ultima = await prisma.mensagemWa.findFirst({ where: { conversaId: conversa.id, direcao: "SAIDA" }, orderBy: { criadoEm: "desc" }, select: { autorNome: true, criadoEm: true } });
  if (ultima?.autorNome !== AUTOR_LEMBRETE || ultima.criadoEm.getTime() < Date.now() - 48 * HORA_MS) return false;

  const final = conversa.telefone.slice(-8);
  const ags = (
    await prisma.agendamento.findMany({
      where: { unidadeId: conversa.unidadeId, status: { in: ["AGUARDANDO", "CONFIRMADO"] }, dataHoraInicio: { gte: new Date() }, lembretePara: { not: null } },
      select: { id: true, dataHoraInicio: true, lembretePara: true, cliente: { select: { telefone: true } } },
      orderBy: { dataHoraInicio: "asc" },
    })
  ).filter((a) => a.lembretePara?.getTime() === a.dataHoraInicio.getTime() && a.cliente.telefone.replace(/\D/g, "").endsWith(final));
  if (!ags.length) return false;
  await prisma.agendamento.updateMany({ where: { id: { in: ags.map((a) => a.id) }, status: "AGUARDANDO" }, data: { status: "CONFIRMADO" } });

  const quando = `${toDateKeyBR(ags[0].dataHoraInicio) === toDateKeyBR(new Date()) ? "hoje" : ags[0].dataHoraInicio.toLocaleDateString("pt-BR", { weekday: "long", timeZone: "America/Sao_Paulo" })} às ${juntar([...new Set(ags.map((a) => formatarHora(a.dataHoraInicio)))])}`;
  const resposta = `Confirmado! Te esperamos ${quando}.`;
  const { enviarPeloWhats } = await import("@/lib/conversas/conversas");
  const waId = await enviarPeloWhats(conversa.unidadeId, conversa.telefone, conversa.jid ?? `${conversa.telefone}@s.whatsapp.net`, resposta).catch(() => null);
  await prisma.$transaction([
    prisma.mensagemWa.create({ data: { conversaId: conversa.id, direcao: "NOTA", autor: "EQUIPE", autorNome: "Agenda", texto: `Cliente confirmou o horário de ${quando}.` } }),
    prisma.mensagemWa.create({ data: { conversaId: conversa.id, direcao: "SAIDA", autor: "EQUIPE", autorNome: "Agenda", texto: resposta, waId, enviada: Boolean(waId) } }),
    prisma.conversaWa.update({ where: { id: conversa.id }, data: { naoLidas: 0, ultimaMensagemEm: new Date(), ultimaPrevia: resposta } }),
  ]);
  return true;
}
