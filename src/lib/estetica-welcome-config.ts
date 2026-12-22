import {
  ClipboardList,
  Clock,
  Globe,
  Images,
  Sparkles,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { mostraFichaClinicaEstetica } from "@/lib/estetica";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { prisma } from "@/lib/prisma";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  buildScopeWhere,
  resolveQueryScope,
} from "@/lib/unidade-scope";

export type EsteticaWelcomeStepId =
  | "negocio"
  | "servicos"
  | "equipe"
  | "horarios"
  | "pagina"
  | "anamnese"
  | "portfolio";

export type EsteticaWelcomeStep = {
  id: EsteticaWelcomeStepId;
  titulo: string;
  descricao: string;
  href: string;
  icon: LucideIcon;
  concluido: boolean;
};

export type EsteticaWelcomeProgress = {
  nomePreenchido: boolean;
  enderecoPreenchido: boolean;
  logoPreenchido: boolean;
  servicoCount: number;
  profissionalCount: number;
  horarioConfigurado: boolean;
  paginaConfigurada: boolean;
  anamnesePreenchida: boolean;
  portfolioCount: number;
};

export function shouldShowEsteticaWelcome(
  steps: EsteticaWelcomeStep[],
): boolean {
  return steps.some((step) => !step.concluido);
}

export function resolveEsteticaWelcomeSteps(
  progress: EsteticaWelcomeProgress,
  basePath: string,
  nicho?: string | null,
  subSegmento?: string | null,
): EsteticaWelcomeStep[] {
  const v = vocabDe(nicho, subSegmento);
  const cadastroOk =
    progress.nomePreenchido &&
    progress.enderecoPreenchido &&
    progress.logoPreenchido;

  const steps: EsteticaWelcomeStep[] = [
    {
      id: "negocio",
      titulo: `Completar cadastro ${v.negocioPrep}`,
      descricao: `Nome, endereço e logo — a base da sua página e do painel ${v.negocioPrep}.`,
      href: resolveTenantHref(basePath, "/configuracoes?aba=negocio"),
      icon: Store,
      concluido: cadastroOk,
    },
    {
      id: "servicos",
      titulo: `Cadastrar ${v.servicos.toLowerCase()}`,
      descricao:
        "Defina o que você oferece, com duração e preço — aparece na agenda e no site.",
      href: resolveTenantHref(basePath, "/catalogo?tab=servicos"),
      icon: Sparkles,
      concluido: progress.servicoCount >= 1,
    },
    {
      id: "equipe",
      titulo: "Cadastrar equipe",
      descricao:
        progress.profissionalCount >= 1
          ? "Profissional cadastrada. Você pode incluir mais gente quando crescer."
          : "Quem atende? Comece pela profissional — mesmo que seja só você.",
      href: resolveTenantHref(basePath, "/profissionais/novo"),
      icon: Users,
      concluido: progress.profissionalCount >= 1,
    },
    {
      id: "horarios",
      titulo: "Configurar horários de atendimento",
      descricao: `Suas clientes precisam saber quando o ${v.negocio} está aberto.`,
      href: resolveTenantHref(basePath, "/configuracoes?aba=horario"),
      icon: Clock,
      concluido: progress.horarioConfigurado,
    },
    {
      id: "pagina",
      titulo: `Ativar a página ${v.negocioPrep}`,
      descricao:
        "Personalize tema, subtítulo e seções da one-page para suas clientes te encontrarem.",
      href: resolveTenantHref(basePath, "/configuracoes?aba=negocio"),
      icon: Globe,
      concluido: progress.paginaConfigurada,
    },
  ];

  if (mostraFichaClinicaEstetica(subSegmento)) {
    steps.push({
      id: "anamnese",
      titulo: "Preencher a primeira anamnese",
      descricao:
        "A ficha de saúde protege o atendimento e ajuda a profissional a personalizar o cuidado.",
      href: resolveTenantHref(basePath, "/clientes"),
      icon: ClipboardList,
      concluido: progress.anamnesePreenchida,
    });
  }

  steps.push({
    id: "portfolio",
    titulo: "Adicionar o primeiro trabalho ao portfolio",
    descricao:
      "Antes e depois dos seus melhores resultados — isso atrai novas clientes no site.",
    href: resolveTenantHref(basePath, "/catalogo?tab=portfolio"),
    icon: Images,
    concluido: progress.portfolioCount >= 1,
  });

  return steps;
}

function temTexto(valor: string | null | undefined): boolean {
  return Boolean(valor?.trim());
}

export async function getEsteticaWelcomeProgress(
  accountId: string,
): Promise<EsteticaWelcomeProgress> {
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);
  const fichaWhere = unidadeId
    ? { unidadeId }
    : { unidade: { accountId } };

  const [unidade, account, siteConfig, counts] = await Promise.all([
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId },
          select: { nome: true, endereco: true, cidade: true },
        })
      : Promise.resolve(null),
    prisma.account.findFirst({
      where: { id: accountId },
      select: { nome: true, logradouro: true, cidade: true },
    }),
    unidadeId
      ? prisma.tenantSiteConfig.findUnique({
          where: { unidadeId },
          select: {
            logo: true,
            endereco: true,
            logradouro: true,
            cidade: true,
            enderecoFormatado: true,
            fraseManifesto: true,
            fotoCapa: true,
            sobre: true,
          },
        })
      : Promise.resolve(null),
    Promise.all([
      prisma.servico.count({ where: scopeWhere }),
      prisma.profissional.count({ where: scopeWhere }),
      prisma.horarioFuncionamento.count({ where: scopeWhere }),
      prisma.anamneseResposta.count({ where: fichaWhere }),
      prisma.portfolioItem.count({ where: scopeWhere }),
    ]),
  ]);

  const [servicoCount, profissionalCount, horarioCount, anamneseCount, portfolioCount] =
    counts;

  const nomePreenchido = temTexto(unidade?.nome ?? account?.nome);
  const enderecoPreenchido =
    temTexto(siteConfig?.enderecoFormatado) ||
    temTexto(siteConfig?.endereco) ||
    temTexto(siteConfig?.logradouro) ||
    temTexto(siteConfig?.cidade) ||
    temTexto(unidade?.endereco) ||
    temTexto(unidade?.cidade) ||
    temTexto(account?.logradouro) ||
    temTexto(account?.cidade);
  const logoPreenchido = temTexto(siteConfig?.logo);
  const paginaConfigurada = Boolean(
    siteConfig &&
      (logoPreenchido ||
        temTexto(siteConfig.fraseManifesto) ||
        temTexto(siteConfig.fotoCapa) ||
        temTexto(siteConfig.sobre)),
  );

  return {
    nomePreenchido,
    enderecoPreenchido,
    logoPreenchido,
    servicoCount,
    profissionalCount,
    horarioConfigurado: horarioCount >= 1,
    paginaConfigurada,
    anamnesePreenchida: anamneseCount >= 1,
    portfolioCount,
  };
}
