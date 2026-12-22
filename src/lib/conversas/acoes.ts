/**
 * O que a IA do WhatsApp pode fazer pelo cliente, com as mesmas regras do site:
 * ver serviços e horários, agendar, ver, remarcar e cancelar os PRÓPRIOS
 * horários, reservar produto e pedir o clube.
 *
 * Segurança: tudo fica preso à unidade da conversa e ao telefone de quem está
 * falando. A IA nunca vê nem mexe no horário de outra pessoa, mesmo que o
 * cliente peça ou que um áudio/foto tente mandar.
 */
import "server-only";

import { addMinutes, combineDateAndTimeBR, formatarHora, toDateKeyBR } from "@/lib/agenda-date";
import { estornarMovimentosFinanceirosDoAgendamento } from "@/lib/agendamento-financeiro";
import { restaurarPacotesSessoesDoAgendamento } from "@/lib/pacotes-sessoes-server";
import { travarAgenda } from "@/lib/agenda-trava";
import { linkAvaliacao } from "@/lib/avaliacao-link";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import { pixCopiaECola } from "@/lib/pix";
import { prisma } from "@/lib/prisma";
import { idsClientesPorTelefone } from "@/lib/telefone-busca";
import { criarReserva, reservadoPorProduto } from "@/lib/reservas-produto";
import { criarAgendamentoStore, listarSlotsStore } from "@/lib/store-agendamento";

export type Contexto = {
  conversaId: string;
  accountId: string;
  unidadeId: string;
  nicho: string;
  /** Telefone da conversa, só dígitos com 55. */
  telefone: string;
  nome: string | null;
  linkSite: string | null;
  /** Mensagens que o sistema manda logo depois da resposta da IA (ex.: o Pix). */
  depois: string[];
};

export type Resultado = { ok: boolean; [k: string]: unknown };

/** Marca o pedido feito na conversa: ao aprovar, o cliente é avisado por lá. */
export const PEDIDO_WHATSAPP = "Pedido pelo WhatsApp";

const MAX_AGENDAMENTOS_DIA = 3;
const MAX_RESERVAS_DIA = 5;
const ATIVOS = ["AGUARDANDO", "CONFIRMADO"] as const;
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const reais = (v: unknown) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const local = (tel: string) => (tel.startsWith("55") ? tel.slice(2) : tel);
const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 6) : []);

function dataBonita(d: Date) {
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
}

/** Clientes da agenda com este telefone (com e sem o nono dígito). */
async function clientesDoTelefone(c: Contexto): Promise<string[]> {
  return idsClientesPorTelefone({ accountId: c.accountId }, c.telefone);
}

async function nota(c: Contexto, texto: string) {
  await prisma.mensagemWa.create({ data: { conversaId: c.conversaId, direcao: "NOTA", autor: "IA", texto } });
}

const escopo = (c: Contexto) => ({ unidadeId: c.unidadeId });

// ---------------------------------------------------------------------------

async function servicos(c: Contexto): Promise<Resultado> {
  const [s, p] = await Promise.all([
    prisma.servico.findMany({
      where: { ...escopo(c), ativo: true },
      select: { id: true, nome: true, preco: true, duracaoMinutos: true },
      orderBy: { nome: "asc" },
      take: 60,
    }),
    prisma.profissional.findMany({ where: { ...escopo(c), ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" }, take: 30 }),
  ]);
  return {
    ok: true,
    servicos: s.map((x) => ({ id: x.id, nome: x.nome, preco: reais(x.preco), minutos: x.duracaoMinutos })),
    profissionais: p,
  };
}

async function horarios(c: Contexto, a: Record<string, unknown>): Promise<Resultado> {
  const data = str(a.data);
  const servicoIds = lista(a.servicoIds);
  const profissionalId = str(a.profissionalId) || null;
  if (!DATA.test(data)) return { ok: false, erro: "Use a data no formato AAAA-MM-DD." };
  if (!servicoIds.length) return { ok: false, erro: "Diga os servicoIds (veja em servicos)." };
  const r = await listarSlotsStore({ accountId: c.accountId, scopeWhere: escopo(c), unidadeId: c.unidadeId, profissionalId, dateKey: data, servicoIds });
  const livres = r.slots.filter((s) => s.disponivel).map((s) => s.hora);
  return { ok: true, data, livres: livres.slice(0, 24), total: livres.length };
}

async function agendar(c: Contexto, a: Record<string, unknown>): Promise<Resultado> {
  const data = str(a.data);
  const hora = str(a.hora);
  const servicoIds = lista(a.servicoIds);
  const profissionalId = str(a.profissionalId) || null;
  const nome = str(a.nome, 80) || c.nome || "";
  if (!DATA.test(data) || !HORA.test(hora)) return { ok: false, erro: "Data AAAA-MM-DD e hora HH:MM." };
  if (!servicoIds.length) return { ok: false, erro: "Diga os servicoIds." };
  if (nome.length < 2) return { ok: false, erro: "Pergunte o nome da pessoa antes de agendar." };

  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const feitosHoje = await prisma.mensagemWa.count({ where: { conversaId: c.conversaId, autor: "IA", direcao: "NOTA", texto: { startsWith: "IA agendou" }, criadoEm: { gte: desde } } });
  if (feitosHoje >= MAX_AGENDAMENTOS_DIA) return { ok: false, erro: "Limite de agendamentos por conversa hoje. Passe para a equipe." };

  let profissionalResolvidoId: string | null = null;
  if (!profissionalId) {
    const { slotProfissionais } = await listarSlotsStore({ accountId: c.accountId, scopeWhere: escopo(c), unidadeId: c.unidadeId, profissionalId: null, dateKey: data, servicoIds });
    profissionalResolvidoId = slotProfissionais?.[hora] ?? null;
    if (!profissionalResolvidoId) return { ok: false, erro: "Esse horário não está livre. Consulte horarios de novo." };
  }

  const pet = c.nicho === "PETSHOP" ? { petNome: str(a.petNome, 80) || undefined, petRaca: str(a.petRaca, 80) || undefined, petPorte: str(a.petPorte, 20) || undefined } : {};
  if (c.nicho === "PETSHOP" && !pet.petNome) return { ok: false, erro: "Pergunte o nome do pet (e porte: PEQUENO, MEDIO, GRANDE ou GIGANTE)." };

  const r = await criarAgendamentoStore({
    accountId: c.accountId,
    scopeWhere: escopo(c),
    unidadeId: c.unidadeId,
    nicho: c.nicho,
    profissionalResolvidoId,
    input: {
      servicoIds,
      profissionalId,
      dateKey: data,
      horaInicio: hora,
      clienteNome: nome,
      clienteTelefone: local(c.telefone),
      ...(pet as Record<string, never>),
    },
  });
  if (!r.ok) return { ok: false, erro: r.error };

  const ag = await prisma.agendamento.findUnique({ where: { id: r.agendamentoId }, select: { clienteId: true } });
  await prisma.conversaWa.update({ where: { id: c.conversaId }, data: { etapa: "AGENDOU", clienteId: ag?.clienteId, nome: c.nome ?? nome } });
  const quando = `${dataBonita(new Date(r.dataHoraInicio))} às ${hora}`;
  await nota(c, `IA agendou ${r.servicosNomes.join(" + ")} ${quando} com ${r.profissionalNome}.`);
  return { ok: true, agendamentoId: r.agendamentoId, quando, profissional: r.profissionalNome, servicos: r.servicosNomes, valor: reais(r.valorTotal) };
}

async function meusAgendamentos(c: Contexto): Promise<Resultado> {
  const ids = await clientesDoTelefone(c);
  if (!ids.length) return { ok: true, agendamentos: [] };
  const ags = await prisma.agendamento.findMany({
    where: { clienteId: { in: ids }, ...escopo(c), status: { in: [...ATIVOS] }, dataHoraInicio: { gte: new Date() } },
    orderBy: { dataHoraInicio: "asc" },
    take: 10,
    select: { id: true, dataHoraInicio: true, profissional: { select: { nome: true } }, servico: { select: { nome: true } }, itens: { select: { servico: { select: { nome: true } } } } },
  });
  return {
    ok: true,
    agendamentos: ags.map((g) => ({
      id: g.id,
      quando: `${dataBonita(g.dataHoraInicio)} às ${formatarHora(g.dataHoraInicio)}`,
      profissional: g.profissional.nome,
      servicos: g.itens.length ? g.itens.map((i) => i.servico.nome) : [g.servico?.nome].filter(Boolean),
    })),
  };
}

/** O agendamento tem que ser desta pessoa, desta unidade e ainda estar de pé. */
async function agendamentoDoCliente(c: Contexto, id: string) {
  const ids = await clientesDoTelefone(c);
  if (!id || !ids.length) return null;
  return prisma.agendamento.findFirst({
    where: { id, clienteId: { in: ids }, ...escopo(c), status: { in: [...ATIVOS] }, dataHoraInicio: { gte: new Date() } },
    include: { itens: true, servico: true, profissional: { select: { nome: true } } },
  });
}

async function remarcar(c: Contexto, a: Record<string, unknown>): Promise<Resultado> {
  const data = str(a.data);
  const hora = str(a.hora);
  if (!DATA.test(data) || !HORA.test(hora)) return { ok: false, erro: "Data AAAA-MM-DD e hora HH:MM." };
  const ag = await agendamentoDoCliente(c, str(a.agendamentoId));
  if (!ag) return { ok: false, erro: "Agendamento não encontrado para este cliente. Use meus_agendamentos." };

  const servicoIds = ag.itens.length ? ag.itens.map((i) => i.servicoId) : ag.servicoId ? [ag.servicoId] : [];
  const buscarSlots = () =>
    listarSlotsStore({
      accountId: c.accountId,
      scopeWhere: escopo(c),
      unidadeId: c.unidadeId,
      profissionalId: ag.profissionalId,
      dateKey: data,
      servicoIds,
      excluirAgendamentoId: ag.id,
    });
  const { slots } = await buscarSlots();
  if (!slots.some((s) => s.hora === hora && s.disponivel)) {
    return { ok: false, erro: `Com ${ag.profissional.nome} esse horário não está livre. Livres: ${slots.filter((s) => s.disponivel).map((s) => s.hora).slice(0, 12).join(", ") || "nenhum nesse dia"}.` };
  }
  const duracao = Math.round((ag.dataHoraFim.getTime() - ag.dataHoraInicio.getTime()) / 60000);
  const inicio = combineDateAndTimeBR(data, hora);
  const antes = `${dataBonita(ag.dataHoraInicio)} às ${formatarHora(ag.dataHoraInicio)}`;
  const remarcou = await prisma.$transaction(async (tx) => {
    await travarAgenda(tx, ag.profissionalId);
    const agora = await buscarSlots();
    if (!agora.slots.some((s) => s.hora === hora && s.disponivel)) return false;
    await tx.agendamento.update({ where: { id: ag.id }, data: { dataHoraInicio: inicio, dataHoraFim: addMinutes(inicio, duracao) } });
    await estornarMovimentosFinanceirosDoAgendamento(tx, { accountId: c.accountId, agendamentoId: ag.id });
    return true;
  });
  if (!remarcou) return { ok: false, erro: "Esse horário acabou de ser preenchido. Consulte horarios de novo." };
  const quando = `${dataBonita(inicio)} às ${hora}`;
  await nota(c, `IA remarcou de ${antes} para ${quando} com ${ag.profissional.nome}.`);
  return { ok: true, quando, profissional: ag.profissional.nome };
}

async function cancelar(c: Contexto, a: Record<string, unknown>): Promise<Resultado> {
  const ag = await agendamentoDoCliente(c, str(a.agendamentoId));
  if (!ag) return { ok: false, erro: "Agendamento não encontrado para este cliente. Use meus_agendamentos." };
  await prisma.$transaction(async (tx) => {
    await restaurarPacotesSessoesDoAgendamento(tx, ag.itens ?? []);
    await estornarMovimentosFinanceirosDoAgendamento(tx, { accountId: c.accountId, agendamentoId: ag.id });
    await tx.agendamento.update({ where: { id: ag.id }, data: { status: "CANCELADO", comissaoLancada: false, comissaoValor: null, percentualComissaoAplicado: null } });
  });
  const quando = `${dataBonita(ag.dataHoraInicio)} às ${formatarHora(ag.dataHoraInicio)}`;
  await nota(c, `IA cancelou o horário de ${quando} com ${ag.profissional.nome}, a pedido do cliente.`);
  return { ok: true, cancelado: quando };
}

async function produtos(c: Contexto): Promise<Resultado> {
  const agora = new Date();
  const ps = await prisma.produto.findMany({
    where: { ...escopo(c), ativo: true },
    select: { id: true, nome: true, precoVenda: true, precoPromo: true, promoInicio: true, promoFim: true, estoque: true },
    orderBy: [{ destaque: "desc" }, { nome: "asc" }],
    take: 40,
  });
  const reservado = await reservadoPorProduto(prisma, ps.map((p) => p.id));
  return {
    ok: true,
    produtos: ps.map((p) => {
      const promo = p.precoPromo && (!p.promoInicio || p.promoInicio <= agora) && (!p.promoFim || p.promoFim >= agora);
      return { id: p.id, nome: p.nome, preco: reais(promo ? p.precoPromo : p.precoVenda), temEstoque: p.estoque - (reservado.get(p.id) ?? 0) > 0 };
    }),
  };
}

async function reservarProduto(c: Contexto, a: Record<string, unknown>): Promise<Resultado> {
  const produto = await prisma.produto.findFirst({ where: { id: str(a.produtoId), ...escopo(c), ativo: true } });
  if (!produto) return { ok: false, erro: "Produto não encontrado. Use produtos." };
  const quantidade = Math.min(10, Math.max(1, Math.floor(Number(a.quantidade) || 1)));
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const hoje = await prisma.reservaProduto.count({ where: { accountId: c.accountId, clienteTelefone: local(c.telefone), criadoEm: { gte: desde } } });
  if (hoje >= MAX_RESERVAS_DIA) return { ok: false, erro: "Limite de reservas hoje. Passe para a equipe." };
  const [clienteId] = await clientesDoTelefone(c);
  const r = await criarReserva({
    accountId: c.accountId,
    produtoId: produto.id,
    clienteId: clienteId ?? null,
    clienteNome: c.nome,
    clienteTelefone: local(c.telefone),
    quantidade,
    observacao: "Reservado pelo WhatsApp (IA)",
  });
  if (!r.ok) return { ok: false, erro: r.erro };
  await nota(c, `IA reservou ${quantidade}x ${produto.nome} para retirar na loja.`);
  return { ok: true, reservado: `${quantidade}x ${produto.nome}`, comoPaga: "Retira e paga na loja." };
}

async function clube(c: Contexto): Promise<Resultado> {
  const planos = await prisma.plano.findMany({
    where: { accountId: c.accountId, ativo: true, OR: [{ unidadeId: c.unidadeId }, { unidadeId: null }] },
    select: { id: true, nome: true, descricao: true, preco: true, duracaoDias: true, limiteUsos: true },
    take: 10,
  });
  return {
    ok: true,
    planos: planos.map((p) => ({ id: p.id, nome: p.nome, descricao: p.descricao, preco: reais(p.preco), dias: p.duracaoDias, usos: p.limiteUsos ?? "ilimitado" })),
  };
}

async function quererClube(c: Contexto, a: Record<string, unknown>): Promise<Resultado> {
  const plano = await prisma.plano.findFirst({
    where: { id: str(a.planoId), accountId: c.accountId, ativo: true, OR: [{ unidadeId: c.unidadeId }, { unidadeId: null }] },
    select: { id: true, nome: true, preco: true },
  });
  if (!plano) return { ok: false, erro: "Plano não encontrado. Use clube." };

  const ids = await clientesDoTelefone(c);
  if (ids.length) {
    const ativa = await prisma.planoAssinatura.findFirst({ where: { clienteId: { in: ids }, ...escopo(c), status: "ATIVA", OR: [{ fimEm: null }, { fimEm: { gte: new Date() } }] }, select: { plano: { select: { nome: true } } } });
    if (ativa) return { ok: false, erro: `Esta pessoa já tem o plano ${ativa.plano.nome} ativo. Para trocar, passe para a equipe.` };
  }
  let [clienteId] = ids;
  if (!clienteId) {
    const nome = str(a.nome, 80) || c.nome || "";
    if (nome.length < 2) return { ok: false, erro: "Pergunte o nome da pessoa antes." };
    const telefone = local(c.telefone);
    const novo = await prisma.cliente.create({ data: { accountId: c.accountId, unidadeId: c.unidadeId, nome, telefone, pessoaGlobalId: await resolverPessoaGlobal(null, telefone), criadoPor: "APP" } });
    clienteId = novo.id;
  }

  // Pediu de novo (ou mudou de plano) antes de pagar: é o mesmo pedido.
  const aberto = await prisma.planoAssinatura.findFirst({ where: { clienteId, ...escopo(c), status: "PENDENTE", origem: "APP" }, select: { id: true } });
  const pedido = aberto
    ? await prisma.planoAssinatura.update({ where: { id: aberto.id }, data: { planoId: plano.id }, select: { id: true } })
    : await prisma.planoAssinatura.create({ data: { accountId: c.accountId, unidadeId: c.unidadeId, planoId: plano.id, clienteId, status: "PENDENTE", origem: "APP", observacao: PEDIDO_WHATSAPP }, select: { id: true } });
  await prisma.conversaWa.update({ where: { id: c.conversaId }, data: { clienteId, nome: c.nome ?? (str(a.nome, 80) || undefined) } });

  const cfg = await prisma.tenantSiteConfig.findUnique({ where: { unidadeId: c.unidadeId }, select: { pixChave: true, pixNome: true, unidade: { select: { nome: true, cidade: true } } } });
  const valor = Number(plano.preco);
  if (!cfg?.pixChave || !(valor > 0)) {
    await nota(c, `Pedido do plano ${plano.nome}. Combine o pagamento com o cliente e aprove em Clube.`);
    return { ok: true, aviso: "Pedido registrado. A equipe vai combinar o pagamento e ativar. Passe para a equipe." };
  }
  c.depois.push(pixCopiaECola({ chave: cfg.pixChave, nome: cfg.pixNome || cfg.unidade?.nome || "", cidade: cfg.unidade?.cidade, valor, id: pedido.id.slice(-10) }));
  await nota(c, `Pedido do plano ${plano.nome}, Pix de ${reais(valor)} enviado. Quando o dinheiro cair, aprove em Clube.`);
  return {
    ok: true,
    valor: reais(valor),
    aviso: "O sistema vai mandar o Pix copia e cola logo depois da sua mensagem. Diga que é só copiar o código que vem em seguida, pagar no app do banco e mandar o comprovante aqui. A equipe confere e ativa.",
  };
}

async function linkParaAvaliar(c: Contexto): Promise<Resultado> {
  const ids = await clientesDoTelefone(c);
  const ag = ids.length
    ? await prisma.agendamento.findFirst({ where: { clienteId: { in: ids }, ...escopo(c), status: "COMPARECEU", dataHoraInicio: { gte: new Date(Date.now() - 60 * 86_400_000), lte: new Date() } }, orderBy: { dataHoraInicio: "desc" }, select: { id: true } })
    : null;
  if (!ag) return { ok: false, erro: "Não achei atendimento recente desta pessoa para avaliar." };
  if (await prisma.avaliacao.findUnique({ where: { agendamentoId: ag.id }, select: { id: true } })) return { ok: false, erro: "Ela já avaliou o último atendimento. Agradeça." };
  const link = await linkAvaliacao(c.unidadeId, ag.id);
  return link ? { ok: true, link } : { ok: false, erro: "O negócio ainda não tem site." };
}

export const ACOES: Record<string, { descricao: string; args: string; rodar: (c: Contexto, a: Record<string, unknown>) => Promise<Resultado> }> = {
  servicos: { descricao: "Lista serviços (id, preço, minutos) e profissionais (id, nome).", args: "{}", rodar: (c) => servicos(c) },
  horarios: { descricao: "Horários livres num dia.", args: '{"data":"AAAA-MM-DD","servicoIds":["..."],"profissionalId":"opcional"}', rodar: horarios },
  agendar: {
    descricao: "Marca o horário. Só depois que a pessoa confirmou serviço, dia, hora e nome.",
    args: '{"data":"AAAA-MM-DD","hora":"HH:MM","servicoIds":["..."],"profissionalId":"opcional","nome":"nome da pessoa","petNome":"só pet shop","petPorte":"PEQUENO|MEDIO|GRANDE|GIGANTE"}',
    rodar: agendar,
  },
  meus_agendamentos: { descricao: "Próximos horários desta pessoa (id para remarcar ou cancelar).", args: "{}", rodar: (c) => meusAgendamentos(c) },
  remarcar: { descricao: "Muda dia/hora de um horário desta pessoa (mesmo profissional).", args: '{"agendamentoId":"...","data":"AAAA-MM-DD","hora":"HH:MM"}', rodar: remarcar },
  cancelar: { descricao: "Cancela um horário desta pessoa. Confirme antes com ela.", args: '{"agendamentoId":"..."}', rodar: cancelar },
  produtos: { descricao: "Produtos à venda, preço e se tem estoque.", args: "{}", rodar: (c) => produtos(c) },
  reservar_produto: { descricao: "Reserva para retirar e pagar na loja.", args: '{"produtoId":"...","quantidade":1}', rodar: reservarProduto },
  clube: { descricao: "Planos do clube de assinatura.", args: "{}", rodar: (c) => clube(c) },
  quero_clube: { descricao: "Registra o pedido de assinatura. O sistema manda o Pix e a equipe ativa quando o dinheiro cair. Confirme o plano e o preço antes.", args: '{"planoId":"...","nome":"nome da pessoa"}', rodar: quererClube },
  link_avaliacao: { descricao: "Link para a pessoa avaliar o último atendimento dela.", args: "{}", rodar: (c) => linkParaAvaliar(c) },
};

/** O que o dono liga e desliga em "Atendente com IA". Ver serviços e horários é sempre liberado. */
export const PERMISSOES = [
  { id: "agendar", rotulo: "Marcar horário", acoes: ["agendar"] },
  { id: "remarcar", rotulo: "Remarcar horário", acoes: ["remarcar"] },
  { id: "cancelar", rotulo: "Desmarcar horário", acoes: ["cancelar"] },
  { id: "vender", rotulo: "Vender e reservar produtos", acoes: ["produtos", "reservar_produto"] },
  { id: "clube", rotulo: "Oferecer o clube de assinatura", acoes: ["clube", "quero_clube"] },
] as const;
export type Permissao = (typeof PERMISSOES)[number]["id"];
export const ehPermissao = (v: unknown): v is Permissao => PERMISSOES.some((p) => p.id === v);

/** Ações que a IA pode usar, tirando o que o dono desligou. */
export function acoesLiberadas(desligadas: string[]): string[] {
  const bloqueadas = new Set<string>(PERMISSOES.filter((p) => desligadas.includes(p.id)).flatMap((p) => [...p.acoes]));
  if (desligadas.includes("remarcar") && desligadas.includes("cancelar")) bloqueadas.add("meus_agendamentos");
  return Object.keys(ACOES).filter((a) => !bloqueadas.has(a));
}

export async function rodarAcao(c: Contexto, nome: string, args: unknown, liberadas: string[] = Object.keys(ACOES)): Promise<Resultado> {
  const acao = ACOES[nome];
  if (!acao) return { ok: false, erro: `Ação desconhecida: ${nome}.` };
  if (!liberadas.includes(nome)) return { ok: false, erro: "O dono não liberou isso para a IA. Passe para a equipe." };
  try {
    return await acao.rodar(c, args && typeof args === "object" ? (args as Record<string, unknown>) : {});
  } catch (e) {
    console.error("[conversas] ação", nome, e instanceof Error ? e.message : e);
    return { ok: false, erro: "Deu erro no sistema. Passe para a equipe." };
  }
}

export const hojeEmSaoPaulo = () => {
  const d = new Date();
  return { chave: toDateKeyBR(d), texto: d.toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }) };
};
