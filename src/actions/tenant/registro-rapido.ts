"use server";

import { atualizarStatusAgendamento } from "@/actions/tenant/agenda";
import { addMinutes, combineDateAndTimeBR, toDateKeyBR } from "@/lib/agenda-date";
import { buscarPlanoAtivoCliente, criarAgendamentoMultiServico } from "@/lib/agendamento-criacao";
import { requireTenantUserAction } from "@/lib/auth-guards";
import { formatarMoeda } from "@/lib/format";
import { getMetaAtiva } from "@/lib/metas-caixinha";
import { prisma } from "@/lib/prisma";
import { resolverPessoaGlobal } from "@/lib/resolver-pessoa-global";
import { getTenantAppPath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { revalidatePath } from "next/cache";
import { z } from "zod";

/**
 * Registro rápido do painel: cliente + serviço → atendimento já concluído
 * (COMPARECEU) e receita lançada na hora. Sem fila, sem "chamar".
 * A conclusão reusa atualizarStatusAgendamento, então plano, pacote e
 * comissão seguem as mesmas regras do módulo Atendimentos.
 */

const FORMAS = ["PIX", "DINHEIRO", "CARTAO"] as const;

const entradaSchema = z
  .object({
    clienteId: z.string().min(1).optional(),
    clienteNome: z.string().trim().max(80).optional(),
    clienteTelefone: z.string().trim().max(20).optional(),
    servicoId: z.string().min(1, "Escolha o serviço."),
    formaPagamento: z.enum(FORMAS).optional(),
    observacao: z.string().trim().max(300).optional(),
    /** Atendimento de ontem que ficou sem registro. */
    ontem: z.boolean().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.clienteId) return;
    if (!d.clienteNome || d.clienteNome.length < 2) {
      ctx.addIssue({ code: "custom", message: "Coloque o nome do cliente.", path: ["clienteNome"] });
    }
    if ((d.clienteTelefone ?? "").replace(/\D/g, "").length < 8) {
      ctx.addIssue({ code: "custom", message: "Telefone inválido.", path: ["clienteTelefone"] });
    }
  });

export type RegistroRapidoEntrada = z.input<typeof entradaSchema>;

export type RegistroRapidoResultado = {
  success: boolean;
  message: string;
  fieldErrors?: Partial<Record<"clienteNome" | "clienteTelefone" | "servicoId", string>>;
  /** Meta batida com este registro: o painel mostra a celebração. */
  metaConquistada?: { nome: string; dias: number } | null;
};

const ROTULO_FORMA: Record<(typeof FORMAS)[number], string> = {
  PIX: "Pix",
  DINHEIRO: "Dinheiro",
  CARTAO: "Cartão",
};

export async function registrarAtendimentoRapido(
  tenantSlug: string,
  entrada: RegistroRapidoEntrada,
): Promise<RegistroRapidoResultado> {
  const { account, session } = await requireTenantUserAction(tenantSlug);
  const parsed = entradaSchema.safeParse(entrada);
  if (!parsed.success) {
    const e = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Confira os campos.",
      fieldErrors: {
        clienteNome: e.clienteNome?.[0],
        clienteTelefone: e.clienteTelefone?.[0],
        servicoId: e.servicoId?.[0],
      },
    };
  }
  const d = parsed.data;

  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) return { success: false, message: "Unidade não encontrada." };
  const scopeWhere = { unidadeId };

  const [servico, profissionalExistente, unidade] = await Promise.all([
    prisma.servico.findFirst({ where: { id: d.servicoId, ...scopeWhere, ativo: true } }),
    prisma.profissional.findFirst({
      where: { ...scopeWhere, ativo: true },
      orderBy: { id: "asc" },
    }),
    prisma.unidade.findUnique({
      where: { id: unidadeId },
      select: { diagnosticoRespostas: true },
    }),
  ]);
  if (!servico) return { success: false, message: "Serviço não encontrado." };
  // Conta antiga sem equipe: o dono é quem atende.
  const profissional =
    profissionalExistente ??
    (await prisma.profissional.create({
      data: {
        accountId: account.id,
        unidadeId,
        nome: session.user?.name?.trim() || account.nome,
        especialidade: "Barbeiro",
      },
    }));

  const metaAntes = await prisma.metaCaixinha.findFirst({
    where: { unidadeId, ativa: true, conquistadaEm: null },
    select: { id: true },
  });

  let clienteId = d.clienteId;
  let clienteNome: string;
  if (clienteId) {
    const cliente = await prisma.cliente.findFirst({ where: { id: clienteId, ...scopeWhere } });
    if (!cliente) return { success: false, message: "Cliente não encontrado." };
    clienteNome = cliente.nome;
  } else {
    const pessoaGlobalId = await resolverPessoaGlobal(null, d.clienteTelefone!);
    const cliente = await prisma.cliente.create({
      data: {
        accountId: account.id,
        unidadeId,
        nome: d.clienteNome!,
        telefone: d.clienteTelefone!,
        pessoaGlobalId,
        criadoPor: "RECEPCAO",
      },
    });
    clienteId = cliente.id;
    clienteNome = cliente.nome;
  }

  const agora = new Date();
  const inicio = d.ontem
    ? combineDateAndTimeBR(toDateKeyBR(new Date(agora.getTime() - 86_400_000)), "12:00")
    : agora;

  let agendamentoId: string;
  try {
    const plano = await buscarPlanoAtivoCliente(account.id, clienteId, scopeWhere);
    const criado = await prisma.$transaction((tx) =>
      criarAgendamentoMultiServico(tx, {
        accountId: account.id,
        unidadeId,
        clienteId: clienteId!,
        clienteNome,
        profissionalId: profissional.id,
        servicoIds: [servico.id],
        servicos: [servico],
        dataHoraInicio: inicio,
        dataHoraFim: addMinutes(inicio, servico.duracaoMinutos),
        status: "AGUARDANDO",
        origemCriacao: "RECEPCAO",
        tipoEntrada: "PRESENCIAL",
        chamadoEm: inicio,
        plano,
      }),
    );
    agendamentoId = criado.agendamento.id;
  } catch {
    return { success: false, message: "Não foi possível registrar. Tente de novo." };
  }

  const concluido = await atualizarStatusAgendamento(tenantSlug, agendamentoId, "COMPARECEU");
  if (!concluido.success) {
    // Sem receita, o registro não faz sentido: desfaz pra não sobrar pendente.
    await prisma.agendamento.delete({ where: { id: agendamentoId } }).catch(() => {});
    return { success: false, message: "Não foi possível registrar. Tente de novo." };
  }

  // Receita na data do atendimento (ontem, quando for o caso) + detalhes opcionais.
  await prisma.movimentoFinanceiro.updateMany({
    where: { agendamentoId, tipo: "RECEITA" },
    data: {
      data: inicio,
      formaPagamento: d.formaPagamento ? ROTULO_FORMA[d.formaPagamento] : undefined,
      observacao: d.observacao || undefined,
    },
  });
  if (d.ontem) {
    await prisma.movimentoFinanceiro.updateMany({
      where: { agendamentoId, tipo: "DESPESA" },
      data: { data: inicio },
    });
  }

  let metaConquistada: RegistroRapidoResultado["metaConquistada"] = null;
  if (metaAntes) {
    const meta = await getMetaAtiva(unidadeId, unidade?.diagnosticoRespostas);
    if (meta?.id === metaAntes.id && meta.conquistadaEm) {
      const dias = Math.max(
        1,
        Math.ceil((Date.parse(meta.conquistadaEm) - Date.parse(meta.criadaEm)) / 86_400_000),
      );
      metaConquistada = { nome: meta.nome, dias };
    }
  }

  for (const rota of ["/painel", "/atendimentos", "/financeiro", "/metas", "/clientes"]) {
    revalidatePath(getTenantAppPath(tenantSlug, rota));
  }

  return {
    success: true,
    message: `+ ${formatarMoeda(Number(servico.preco))} — ${clienteNome}`,
    metaConquistada,
  };
}
