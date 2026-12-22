import { prisma } from "@/lib/prisma";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  buildScopeWhere,
  resolveQueryScope,
} from "@/lib/unidade-scope";

export type PainelPassoId =
  | "horario"
  | "equipe"
  | "servicos"
  | "pagina"
  | "publicar";

export type PainelPasso = {
  id: PainelPassoId;
  numero: number;
  titulo: string;
  descricao: string;
  /** Frase curta que aparece quando o passo ainda está trancado. */
  bloqueadoPor: string;
  cta: string;
  href: string;
  /** Abre em nova aba (página pública). */
  externo?: boolean;
  concluido: boolean;
  bloqueado: boolean;
};

export type PainelOnboardingGuiado = {
  passos: PainelPasso[];
  concluidos: number;
  total: number;
  /** Falso quando o negócio já rodou todos os passos — o painel some. */
  pendente: boolean;
};

type ProgressoGuiado = {
  horarioConfigurado: boolean;
  profissionalCount: number;
  servicoCount: number;
  servicosAtivosCount: number;
  paginaPersonalizada: boolean;
  unidadeAtiva: boolean;
  mostrarServicos: boolean;
};

function temTexto(valor: string | null | undefined): boolean {
  return Boolean(valor?.trim());
}

export async function getPainelOnboardingProgresso(
  accountId: string,
): Promise<ProgressoGuiado> {
  const { scopeId, scopeType, unidadeId } = await resolveQueryScope(accountId);
  const scopeWhere = buildScopeWhere(scopeId, scopeType);

  const [
    horarioCount,
    profissionalCount,
    servicoCount,
    servicosAtivosCount,
    siteConfig,
    unidade,
  ] = await Promise.all([
    prisma.horarioFuncionamento.count({ where: scopeWhere }),
    prisma.profissional.count({ where: scopeWhere }),
    // Serviço padrão nasce sem preço: só conta o que já tem preço.
    prisma.servico.count({ where: { ...scopeWhere, preco: { gt: 0 } } }),
    prisma.servico.count({ where: { ...scopeWhere, ativo: true } }),
    unidadeId
      ? prisma.tenantSiteConfig.findUnique({
          where: { unidadeId },
          select: {
            logo: true,
            fotoCapa: true,
            fotosHero: true,
            fraseManifesto: true,
            sobre: true,
            mostrarServicos: true,
          },
        })
      : Promise.resolve(null),
    unidadeId
      ? prisma.unidade.findFirst({
          where: { id: unidadeId, accountId },
          select: { ativa: true },
        })
      : Promise.resolve(null),
  ]);

  return {
    horarioConfigurado: horarioCount >= 1,
    profissionalCount,
    servicoCount,
    servicosAtivosCount,
    paginaPersonalizada: Boolean(
      siteConfig &&
        (temTexto(siteConfig.logo) ||
          temTexto(siteConfig.fotoCapa) ||
          (siteConfig.fotosHero?.length ?? 0) > 0 ||
          temTexto(siteConfig.fraseManifesto) ||
          temTexto(siteConfig.sobre)),
    ),
    unidadeAtiva: unidade?.ativa ?? true,
    mostrarServicos: siteConfig?.mostrarServicos ?? true,
  };
}

export function resolvePainelOnboardingGuiado(
  progresso: ProgressoGuiado,
  basePath: string,
  nicho?: string | null,
  subSegmento?: string | null,
): PainelOnboardingGuiado {
  const v = vocabDe(nicho, subSegmento);
  const servicos = v.servicos.toLowerCase();
  const clientes = v.clientes.toLowerCase();

  const horarioOk = progresso.horarioConfigurado;
  const equipeOk = progresso.profissionalCount >= 1;
  const servicosOk = progresso.servicoCount >= 1;
  const paginaOk = progresso.paginaPersonalizada;
  const publicadoOk =
    progresso.unidadeAtiva &&
    progresso.mostrarServicos &&
    progresso.servicosAtivosCount >= 1;

  const definicoes: Array<Omit<PainelPasso, "numero" | "bloqueado">> = [
    {
      id: "horario",
      titulo: `Configure o horário ${v.negocioPrep}`,
      descricao: `Em que dias e horas você atende? É isso que libera a agenda e diz aos seus ${clientes} quando você está aberto.`,
      bloqueadoPor: "",
      cta: "Configurar horário",
      href: resolveTenantHref(basePath, "/configuracoes?aba=horario"),
      concluido: horarioOk,
    },
    {
      id: "equipe",
      titulo: `Cadastre seus ${v.profissionais.toLowerCase()}`,
      descricao:
        "Quem vai atender? Cadastre a equipe — se você trabalha sozinho, cadastre você mesmo.",
      bloqueadoPor: "Conclua o horário primeiro",
      cta: `Cadastrar ${v.profissional.toLowerCase()}`,
      href: resolveTenantHref(basePath, "/profissionais/novo"),
      concluido: equipeOk,
    },
    {
      id: "servicos",
      titulo: `Cadastre seus ${servicos}`,
      descricao: `O que você oferece, com duração e preço. Cada ${v.servico.toLowerCase()} vira uma opção de agendamento.`,
      bloqueadoPor: "Cadastre a equipe primeiro",
      cta: `Cadastrar ${v.servico.toLowerCase()}`,
      href: resolveTenantHref(basePath, "/catalogo/servicos/novo"),
      concluido: servicosOk,
    },
    {
      id: "pagina",
      titulo: "Personalize sua página",
      descricao:
        "Logo, foto de capa e um texto sobre você. É a primeira coisa que quem chega vai ver.",
      bloqueadoPor: `Cadastre seus ${servicos} primeiro`,
      cta: "Personalizar página",
      href: resolveTenantHref(basePath, "/configuracoes?aba=negocio"),
      concluido: paginaOk,
    },
    {
      id: "publicar",
      titulo: "Publique e comece a agendar!",
      descricao: publicadoOk
        ? `Tudo pronto: sua página está no ar e seus ${clientes} já podem agendar.`
        : `Ligue a vitrine de ${servicos} na sua página pública para receber agendamentos.`,
      bloqueadoPor: "Personalize sua página primeiro",
      cta: publicadoOk ? "Ver minha página" : "Abrir visibilidade",
      href: publicadoOk
        ? resolveTenantHref(basePath, "/")
        : resolveTenantHref(basePath, "/configuracoes?aba=negocio"),
      externo: publicadoOk,
      concluido: publicadoOk,
    },
  ];

  let anteriorConcluido = true;
  const passos = definicoes.map((definicao, index) => {
    const bloqueado = !anteriorConcluido && !definicao.concluido;
    anteriorConcluido = anteriorConcluido && definicao.concluido;
    return { ...definicao, numero: index + 1, bloqueado };
  });

  const concluidos = passos.filter((passo) => passo.concluido).length;

  return {
    passos,
    concluidos,
    total: passos.length,
    pendente: concluidos < passos.length,
  };
}
