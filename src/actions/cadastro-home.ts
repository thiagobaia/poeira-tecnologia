"use server";

import { notificarAdmin } from "@/lib/admin-notificacoes";
import { auth } from "@/lib/auth";
import {
  criarContaRapida,
  emailJaTemConta,
  limiteCadastroRapidoEstourado,
  seedBarbeariaBase,
  seedOperacaoBase,
} from "@/lib/cadastro-rapido";
import { enviarEmailBoasVindas } from "@/lib/email";
import { seedDocumentosEstetica } from "@/lib/estetica-documentos";
import { criarReservaFundador, NICHOS_FUNDADOR } from "@/lib/fundador-lotes";
import { ipDaRequisicao } from "@/lib/legal";
import { isSubSegmentoEstetica, isSubSegmentoPetshop, NICHO_LABELS } from "@/lib/nicho";
import {
  cadastroPermitido,
  getPlatformConfig,
  nichoAceitaCadastro,
} from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { semearServicosPadrao } from "@/lib/servicos-padrao";
import {
  erroFormatoSlug,
  SLUG_MAX,
  sugerirSlug,
} from "@/lib/subdominio-slug";
import { z } from "zod";

export type CadastroHomeState = {
  success: boolean;
  message: string;
  /** Slug do subdomínio criado: o cliente vai pra /app/{slug}/painel. */
  slug?: string;
  fieldErrors?: Partial<
    Record<"nome" | "email" | "senha" | "nicho" | "subSegmento", string>
  >;
};

const entradaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Digite o nome do seu negócio.")
    .max(60, "Nome muito longo."),
  email: z.email("E-mail inválido"),
  senha: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres")
    .max(72, "Senha muito longa"),
  nicho: z.enum(NICHOS_FUNDADOR, { error: "Escolha o tipo do seu negócio." }),
  reservaId: z.string().trim().max(64).optional(),
  /** Página de onde veio: as de pet shop e estética já perguntam o subsegmento. */
  origem: z
    .enum(["home", "landing-petshop", "landing-estetica", "landing-barbearia"])
    .default("home"),
  subSegmento: z.string().trim().max(40).optional(),
  /** Honeypot: campo invisível que só robô preenche. */
  site: z.string().max(0).optional(),
});

/**
 * Subdomínio a partir do nome, como no cadastro comum ("Barbearia do Zé" →
 * barbearia-do-ze). Aqui não dá pra pedir outro endereço, então se já existe
 * tenta -2, -3... e por fim um final sorteado. O dono troca no painel.
 */
async function slugDoNome(nome: string): Promise<string> {
  let base = sugerirSlug(nome);
  if (erroFormatoSlug(base)) base = base.length >= 3 ? `${base}-site` : "meu-negocio";
  base = base.slice(0, SLUG_MAX - 5).replace(/-+$/g, "");
  const candidatos = [base];
  for (let i = 2; i <= 9; i++) candidatos.push(`${base}-${i}`);
  for (const slug of candidatos) {
    if (erroFormatoSlug(slug)) continue;
    const existe = await prisma.subdominio.findUnique({ where: { slug } });
    if (!existe) return slug;
  }
  for (let i = 0; i < 5; i++) {
    const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const existe = await prisma.subdominio.findUnique({ where: { slug } });
    if (!existe) return slug;
  }
  throw new Error("Não foi possível gerar um subdomínio livre.");
}

const ORIGEM_LABEL: Record<z.infer<typeof entradaSchema>["origem"], string> = {
  home: "home",
  "landing-petshop": "página de pet shop",
  "landing-estetica": "página de estética",
  "landing-barbearia": "página de barbearia",
};

const reservasPorIp = new Map<string, { count: number; resetAt: number }>();

/**
 * Primeira letra no campo do nome: segura o lote ativo de cada nicho por 30
 * min. Quem começou com vaga termina com vaga, mesmo se o lote esgotar.
 */
export async function reservarVagaFundador(): Promise<{ reservaId: string | null }> {
  const ip = await ipDaRequisicao();
  if (ip) {
    const agora = Date.now();
    const atual = reservasPorIp.get(ip);
    if (atual && agora < atual.resetAt) {
      if (atual.count >= 20) return { reservaId: null };
      atual.count++;
    } else {
      reservasPorIp.set(ip, { count: 1, resetAt: agora + 60 * 60 * 1000 });
    }
    if (reservasPorIp.size > 1000) {
      for (const [k, v] of reservasPorIp) if (agora > v.resetAt) reservasPorIp.delete(k);
    }
  }
  try {
    return { reservaId: await criarReservaFundador() };
  } catch (error) {
    console.error("[cadastro-home] Falha ao reservar vaga:", error);
    return { reservaId: null };
  }
}

export async function cadastrarPelaHome(entrada: unknown): Promise<CadastroHomeState> {
  const platformConfig = await getPlatformConfig();
  const gate = cadastroPermitido(platformConfig, "nichos");
  if (!gate.permitido) {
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
        nicho: erros.nicho?.[0],
      },
    };
  }
  const { nome, email, senha, nicho, reservaId, site, origem } = parsed.data;
  if (site) {
    return { success: false, message: "Não foi possível criar a conta." };
  }
  // Pet shop e estética: o tipo vem do cadastro (home ou landing), nunca do painel.
  const subRaw = parsed.data.subSegmento;
  const subSegmento =
    nicho === "PETSHOP" && isSubSegmentoPetshop(subRaw)
      ? subRaw
      : nicho === "ESTETICA" && isSubSegmentoEstetica(subRaw)
        ? subRaw
        : null;
  if ((nicho === "PETSHOP" || nicho === "ESTETICA") && !subSegmento) {
    return {
      success: false,
      message: "Toque no que você faz.",
      fieldErrors: { subSegmento: "Toque no que você faz." },
    };
  }
  if (!nichoAceitaCadastro(platformConfig, nicho)) {
    return {
      success: false,
      message: "Este tipo de negócio está indisponível para cadastro.",
      fieldErrors: { nicho: "Indisponível no momento." },
    };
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

  let criada;
  try {
    const slug = await slugDoNome(nome);
    // Subsegmento (pet shop e estética) não é perguntado na home: a unidade
    // nasce sem ele e o dono escolhe no primeiro acesso ao painel
    // (EscolherSubsegmento), que aplica serviços e documentos padrão. As
    // páginas de pet shop e estética já perguntam: nasce com ele e com os padrões.
    criada = await criarContaRapida({
      nomeDono: nome,
      nomeNegocio: nome,
      email,
      senha,
      nicho,
      subSegmento,
      slug,
      ip,
      trialDias: platformConfig.diasTrial,
      origem,
      reservaFundadorId: reservaId || null,
      semear: async (tx, { accountId, unidadeId }) => {
        // Documentos da estética; sem subsegmento, só os gerais (o resto vem na escolha).
        await seedDocumentosEstetica(tx, accountId, nicho, subSegmento);
        if (nicho === "BARBEARIA") {
          await seedBarbeariaBase(tx, accountId, unidadeId, nome);
        } else {
          await seedOperacaoBase(tx, { accountId, unidadeId, nomeDono: nome, nicho, subSegmento });
        }
        if (subSegmento) {
          await semearServicosPadrao(tx, { accountId, unidadeId, nicho, subSegmento });
        }
      },
    });
  } catch (error) {
    console.error("[cadastro-home] Falha ao criar conta:", error);
    return {
      success: false,
      message: "Não foi possível criar a conta. Tente novamente.",
    };
  }

  try {
    await enviarEmailBoasVindas({
      para: email.toLowerCase(),
      nome,
      negocio: nome,
      subdominio: criada.slug,
      nomePlano: criada.nomePlano,
      trialDias: criada.trialDias,
    });
  } catch (error) {
    console.error("[cadastro-home] Falha ao enviar boas-vindas:", error);
  }

  await notificarAdmin({
    tipo: "NOVA_CONTA",
    titulo: `Nova conta: ${nome} (${NICHO_LABELS[nicho]}, via ${ORIGEM_LABEL[origem]})`,
    url: "/admin/contas",
  });

  return { success: true, message: "Conta criada.", slug: criada.slug };
}
