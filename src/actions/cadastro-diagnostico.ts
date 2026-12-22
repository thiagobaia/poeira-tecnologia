"use server";

import { notificarAdmin } from "@/lib/admin-notificacoes";
import { auth } from "@/lib/auth";
import { respostasDiagnosticoSchema } from "@/lib/diagnostico-barbearia";
import {
  criarContaRapida,
  emailJaTemConta,
  limiteCadastroRapidoEstourado,
  seedOperacaoBase,
} from "@/lib/cadastro-rapido";
import { ipDaRequisicao } from "@/lib/legal";
import { modulosPadrao } from "@/lib/modulos-unidade";
import {
  cadastroPermitido,
  getPlatformConfig,
  nichoAceitaCadastro,
} from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export type CadastroDiagnosticoState = {
  success: boolean;
  message: string;
  /** Slug do subdomínio criado — o cliente redireciona para /app/{slug}/painel. */
  slug?: string;
  fieldErrors?: Partial<
    Record<"nome" | "email" | "senha" | "aceitouTermos", string>
  >;
};

const NOME_UNIDADE = "Minha Barbearia";

const entradaSchema = z.object({
  /** Nome do dono (1ª tela do diagnóstico): vira o nome do usuário e do profissional. */
  nome: z
    .string()
    .trim()
    .min(2, "Coloque seu nome.")
    .max(60, "Nome muito longo."),
  email: z.email("E-mail inválido"),
  senha: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres")
    .max(72, "Senha muito longa"),
  aceitouTermos: z.literal(true, {
    error: "Aceite os Termos de Uso e a Política de Privacidade.",
  }),
  respostas: respostasDiagnosticoSchema,
  /** Honeypot: campo invisível que só robô preenche. */
  site: z.string().max(0).optional(),
  /** Sessão do quiz no navegador — marca o quiz_response como convertido. */
  sessaoId: z.string().trim().max(64).optional(),
});

async function slugDisponivel(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const slug = `barbearia-${Math.random().toString(36).slice(2, 8)}`;
    const existe = await prisma.subdominio.findUnique({ where: { slug } });
    if (!existe) return slug;
  }
  throw new Error("Não foi possível gerar um subdomínio livre.");
}

export async function cadastrarPeloDiagnostico(
  entrada: unknown,
): Promise<CadastroDiagnosticoState> {
  const platformConfig = await getPlatformConfig();
  const gate = cadastroPermitido(platformConfig, "nichos");
  if (!gate.permitido || !nichoAceitaCadastro(platformConfig, "BARBEARIA")) {
    return {
      success: false,
      message: gate.mensagem ?? "Cadastros temporariamente fechados.",
    };
  }

  const session = await auth();
  if (session?.user) {
    return {
      success: false,
      message: "Você já está logado. Abra seu painel para continuar.",
    };
  }

  const parsed = entradaSchema.safeParse(entrada);
  if (!parsed.success) {
    const erros = parsed.error.flatten().fieldErrors;
    return {
      success: false,
      message: "Confira os campos.",
      fieldErrors: {
        nome: erros.nome?.[0],
        email: erros.email?.[0],
        senha: erros.senha?.[0],
        aceitouTermos: erros.aceitouTermos?.[0],
      },
    };
  }
  const { nome, email, senha, respostas, site, sessaoId } = parsed.data;
  if (site) {
    return { success: false, message: "Não foi possível criar a conta." };
  }

  const ip = await ipDaRequisicao();
  if (limiteCadastroRapidoEstourado(ip)) {
    return {
      success: false,
      message: "Muitas contas criadas daqui. Tente de novo mais tarde.",
    };
  }

  if (await emailJaTemConta(email)) {
    return {
      success: false,
      message: "Este e-mail já tem conta.",
      fieldErrors: { email: "Este e-mail já tem conta. Entre pelo login." },
    };
  }

  let slug: string;
  try {
    slug = await slugDisponivel();
    await criarContaRapida({
      nomeDono: nome,
      nomeNegocio: NOME_UNIDADE,
      email,
      senha,
      nicho: "BARBEARIA",
      slug,
      ip,
      trialDias: platformConfig.diasTrial,
      origem: "diagnostico",
      unidadeExtra: {
        // O diagnóstico já traz números, serviço e profissional: Financeiro,
        // Agenda e Atendimentos abrem direto, sem welcome nem tour.
        financeiroDesbloqueado: true,
        agendaIniciada: true,
        atendimentosIniciado: true,
        tourPainelVistoEm: new Date(),
        diagnosticoRespostas: respostas,
        // Hora marcada e ordem de chegada ligados (ver seedBarbeariaBase).
        modoOperacao: "AGENDAMENTO",
        modulosAtivos: modulosPadrao("AGENDAMENTO"),
      },
      semear: async (tx, { accountId, unidadeId }) => {
        await tx.servico.createMany({
          data: [
            {
              accountId,
              unidadeId,
              nome: "Corte de Cabelo",
              duracaoMinutos: 30,
              preco: respostas.precoCorte,
            },
            ...(respostas.fazBarba && respostas.precoBarba > 0
              ? [
                  {
                    accountId,
                    unidadeId,
                    nome: "Barba",
                    duracaoMinutos: 20,
                    preco: respostas.precoBarba,
                  },
                ]
              : []),
          ],
        });

        await seedOperacaoBase(tx, { accountId, unidadeId, nomeDono: nome, nicho: "BARBEARIA" });

        if (respostas.aluguel > 0) {
          await tx.contaRecorrente.create({
            data: {
              accountId,
              unidadeId,
              nome: "Aluguel",
              valor: respostas.aluguel,
              categoria: "Aluguel",
              diaVencimento: 5,
              ativo: true,
            },
          });
        }
      },
    });
  } catch (error) {
    console.error("[cadastro-diagnostico] Falha ao criar conta:", error);
    return {
      success: false,
      message: "Não foi possível criar a conta. Tente novamente.",
    };
  }

  // Boas-vindas sai depois da primeira entrada (actions/tenant/modulos): o
  // endereço aqui é sorteado e o dono troca no 2º passo — o link morreria.

  if (sessaoId) {
    try {
      const quiz = await prisma.quizResponse.findFirst({
        where: { sessaoId },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (quiz) {
        await prisma.quizResponse.update({
          where: { id: quiz.id },
          data: { converteu: true },
        });
      }
    } catch (error) {
      console.error("[cadastro-diagnostico] Falha ao marcar conversão:", error);
    }
  }

  await notificarAdmin({
    tipo: "NOVA_CONTA",
    titulo: `Nova conta: ${nome} (via diagnóstico)`,
    url: "/admin/contas",
  });

  return { success: true, message: "Conta criada.", slug };
}
