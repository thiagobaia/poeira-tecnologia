import { NomePrimeiraEntrada } from "@/components/tenant/nome-primeira-entrada";
import { BoasVindas, type BoasVindasProps } from "@/components/tenant/boas-vindas";
import { NegocioProntoCard } from "@/components/tenant/negocio-pronto-card";
import { ClientesSumidosCard } from "@/components/tenant/clientes-sumidos-card";
import { contarClientesSumidos, clientesSumidosRecentes } from "@/lib/clientes-listagem";
import { getNegocioPronto } from "@/lib/negocio-pronto";
import { ContaVariavelAviso } from "@/components/tenant/contas-fixas-editor";
import { contasVariaveisPendentes } from "@/lib/contas-fixas";
import { DivulgarSite } from "@/components/tenant/divulgar-site";
import { PainelDashboard } from "@/components/tenant/painel-dashboard";
import { getPlatformConfig } from "@/lib/platform-config";
import { coresPreviaDaUnidade } from "@/lib/previa-site";
import { textosPrimeiraEntrada } from "@/lib/primeira-entrada";
import { buildTenantOrigin } from "@/lib/tenant";
import { dateToTimeString } from "@/lib/validations/profissional";
import { PainelDinheiro } from "@/components/tenant/painel-dinheiro";
import { PainelProjecaoDiagnostico } from "@/components/tenant/painel-projecao-diagnostico";
import { PainelPet } from "@/components/tenant/painel-pet";
import { requireTenantUser } from "@/lib/auth-guards";
import { respostasDiagnosticoSchema } from "@/lib/diagnostico-barbearia";
import { MODULOS_ESTETICA, modulosEfetivos, type ModuloId } from "@/lib/modulos-unidade";
import { getPainelEstetica } from "@/lib/painel-estetica";
import { isNichoEstetica, isNichoPetshop } from "@/lib/nicho";
import { getPainelClima } from "@/lib/painel-clima";
import { getPainelDashboardData } from "@/lib/painel-data";
import {
  getPainelDinheiro,
  lucroRealDoMes,
  pendenciasDashboard,
  servicosPorUso,
} from "@/lib/painel-dinheiro";
import { getPainelEspelho } from "@/lib/painel-espelho";
import { getPainelPet, type KpisDoModulo } from "@/lib/painel-pet";
import { kpisHospedagem } from "@/lib/hospedagem";
import { kpisPasseios } from "@/lib/passeios-grupo";
import { getMissaoDashboard } from "@/lib/missao-dashboard";
import { montarPainelTour } from "@/lib/painel-tour";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { getPainelQuote } from "@/lib/painel-quote";
import { getTenantOnboardingStatus } from "@/lib/tenant-onboarding";
import {
  getPainelOnboardingProgresso,
  resolvePainelOnboardingGuiado,
} from "@/lib/painel-onboarding-guiado";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantSiteConfig } from "@/lib/tenant-site-config";
import { prisma } from "@/lib/prisma";
import { usaPainelNovo } from "@/lib/unidade-diagnostico";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { headers } from "next/headers";

/** Dados da tela de boas-vindas (primeira entrada, qualquer nicho). */
const DIAS_QUIZ = ["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"] as const;

async function montarBoasVindas(
  tenant: string,
  account: { status: string },
  unidade: {
    id: string;
    nome: string;
    nicho: string | null;
    subSegmento: string | null;
    vagasHospedagem: number;
  },
  host: string | null,
  /** Dias por semana respondidos no quiz (5, 6 ou 7): já vêm marcados. */
  diasQuiz: number | null,
): Promise<BoasVindasProps> {
  const [servicos, horarios, platformConfig, cores] = await Promise.all([
    prisma.servico.findMany({
      // Pet e estética nascem com serviços "preço a definir" (inativos, R$ 0).
      where: { unidadeId: unidade.id, OR: [{ ativo: true }, { preco: 0 }] },
      orderBy: { id: "asc" }, // cuid: ordem de criação
      select: { id: true, nome: true, preco: true },
    }),
    prisma.horarioFuncionamento.findMany({
      where: { unidadeId: unidade.id },
      select: { diaSemana: true, horaInicio: true, horaFim: true },
    }),
    getPlatformConfig(),
    coresPreviaDaUnidade(unidade.id),
  ]);
  const primeiro = horarios[0];
  return {
    tenantSlug: tenant,
    textos: textosPrimeiraEntrada(unidade.nicho, unidade.subSegmento),
    nomeNegocio: unidade.nome,
    siteUrl: buildTenantOrigin(tenant, host),
    servicos: servicos.map((sv) => ({ ...sv, preco: Number(sv.preco) })),
    horario: {
      // Sem horário salvo: os dias do quiz; sem quiz, segunda a sábado.
      dias:
        horarios.length > 0
          ? horarios.map((h) => h.diaSemana)
          : DIAS_QUIZ.slice(0, diasQuiz ?? 6),
      inicio: primeiro ? dateToTimeString(primeiro.horaInicio) : "09:00",
      fim: primeiro ? dateToTimeString(primeiro.horaFim) : "19:00",
    },
    vagas: unidade.subSegmento === "HOTEL_CRECHE" ? unidade.vagasHospedagem : null,
    trialDias: account.status === "TRIAL" ? platformConfig.diasTrial : null,
    cores,
  };
}

/**
 * Nome da saudação do painel. Cadastro pela home grava o nome do negócio
 * como nome do dono: "Bom dia, Pet" não — aí fica só "Bom dia".
 */
function nomeSaudacao(nomeUsuario: string | null | undefined, nomeNegocio: string): string {
  const primeiro = nomeUsuario?.trim().split(/\s+/)[0] ?? "";
  if (!primeiro || nomeNegocio.toLowerCase().startsWith(primeiro.toLowerCase())) return "";
  return primeiro;
}

type TenantPainelPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ passo?: string }>;
};

const TEXTOS_ESTETICA = {
  semHorario: "Cliente chegou sem horário? Registrar atendimento",
  vazioHoje: "Nenhuma cliente na agenda de hoje.",
};

/** KPIs dos módulos novos do pet (passeios em grupo, hospedagem). */
const KPIS_POR_MODULO_PET: Partial<Record<ModuloId, KpisDoModulo>> = {
  passeios: kpisPasseios,
  hospedagem: kpisHospedagem,
};

/** Nome que o cadastro pelo diagnóstico põe antes do dono dizer o dele. */
const NOME_PADRAO_DIAGNOSTICO = "Minha Barbearia";

export default async function TenantPainelPage({
  params,
  searchParams,
}: TenantPainelPageProps) {
  const { tenant } = await params;
  const { passo } = await searchParams;
  const { account, session } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));

  const onboarding = await getTenantOnboardingStatus(account.id);
  const { unidadeId } = await resolveQueryScope(account.id);
  const unidadeAtiva = unidadeId
    ? await prisma.unidade.findFirst({
        where: { id: unidadeId, accountId: account.id, ativa: true },
        select: {
          id: true,
          nome: true,
          nicho: true,
          subSegmento: true,
          tourPainelVistoEm: true,
          diagnosticoRespostas: true,
          modoOperacao: true,
          primeiraEntradaEm: true,
          modulosAtivos: true,
          vagasHospedagem: true,
          createdAt: true,
        },
      })
    : null;
  const nicho = unidadeAtiva?.nicho ?? account.nicho;
  const subSegmento = unidadeAtiva?.subSegmento ?? null;

  const diagnostico = respostasDiagnosticoSchema.safeParse(
    unidadeAtiva?.diagnosticoRespostas,
  );

  // Primeira entrada (barbearia, pet shop e estética): os mesmos 3 passos
  // (serviços, horário, site no ar). Home e landings já trazem nome e
  // endereço; só a conta do quiz pede o nome antes.
  if (
    unidadeAtiva &&
    (usaPainelNovo(unidadeAtiva) || isNichoPetshop(nicho) || isNichoEstetica(nicho))
  ) {
    const nomePadrao =
      unidadeAtiva.nome.trim() === "" || unidadeAtiva.nome === NOME_PADRAO_DIAGNOSTICO;
    if (!unidadeAtiva.primeiraEntradaEm && nomePadrao) {
      return (
        <NomePrimeiraEntrada
          tenantSlug={tenant}
          textos={textosPrimeiraEntrada(nicho, subSegmento)}
        />
      );
    }
    // Primeira vez, "Configurar em 2 minutos" do card do painel, ou a volta
    // da troca de endereço no passo 3 ("?passo=pronto").
    // "?passo=painel": saída do passo 3, vai pro painel mesmo se a marca falhou.
    if (
      (!unidadeAtiva.primeiraEntradaEm && passo !== "painel") ||
      passo === "configurar" ||
      passo === "pronto"
    ) {
      const props = await montarBoasVindas(
        tenant,
        account,
        unidadeAtiva,
        headersList.get("host"),
        diagnostico.success ? diagnostico.data.diasSemana : null,
      );
      return (
        <BoasVindas
          {...props}
          modo={unidadeAtiva.primeiraEntradaEm ? "configurar" : "primeira"}
          passoInicial={passo === "pronto" ? "pronto" : "servicos"}
        />
      );
    }
  }

  // Enquanto a página não recebe agendamento: checklist no topo do painel.
  const siteUrl = buildTenantOrigin(tenant, headersList.get("host"));
  // "Seu negócio está X% pronto": o próprio sistema diz o que falta, já com
  // o padrão do nicho preenchido (some com 100%).
  const negocioPronto = unidadeAtiva ? await getNegocioPronto(unidadeAtiva.id) : null;
  // Conta variável (água, luz) vencida: o Dashboard pergunta o valor do mês.
  const [contasVariaveis, sumidos] = await Promise.all([
    unidadeAtiva ? contasVariaveisPendentes(unidadeAtiva.id) : [],
    contarClientesSumidos(account.id),
  ]);
  const pessoasSumidas = sumidos.total > 0 ? await clientesSumidosRecentes(account.id, sumidos.dias) : [];
  const totalSumidos = sumidos.total;
  const cardSumidos =
    totalSumidos > 0 ? (
      <ClientesSumidosCard
        total={sumidos.total}
        dias={sumidos.dias}
        href={resolveTenantHref(basePath, "/clientes?aba=sumidos")}
        nicho={nicho}
        rotuloClientes={vocabDe(nicho, subSegmento).clientes}
      />
    ) : null;
  const resumoSumidos = {
    total: sumidos.total,
    dias: sumidos.dias,
    href: resolveTenantHref(basePath, "/clientes?aba=sumidos"),
    rotulo: vocabDe(nicho, subSegmento).clientes,
    pessoas: pessoasSumidas,
  };
  const avisos =
    contasVariaveis.length > 0 ? (
      <ContaVariavelAviso key="contas" tenantSlug={tenant} contas={contasVariaveis} />
    ) : null;
  const configuracao =
    unidadeAtiva && negocioPronto ? (
      <NegocioProntoCard key="falta" tenantSlug={tenant} dados={negocioPronto} siteUrl={siteUrl} />
    ) : null;
  const pendentes = negocioPronto ? negocioPronto.itens.filter((i) => !i.feito) : [];
  const cardSite = (
    <DivulgarSite
      key="link"
      siteUrl={siteUrl}
      divulgarHref={resolveTenantHref(basePath, "/divulgar")}
      tenantSlug={tenant}
    />
  );

  // Barbearia (quiz ou cadastro tradicional): painel "dinheiro primeiro".
  if (unidadeAtiva && usaPainelNovo(unidadeAtiva)) {
    const [dinheiro, servicos, siteConfig, missao, lucroReal, pendencias] =
      await Promise.all([
        getPainelDinheiro(unidadeAtiva.id, unidadeAtiva.diagnosticoRespostas),
        servicosPorUso(unidadeAtiva.id),
        getTenantSiteConfig(account.id),
        getMissaoDashboard(unidadeAtiva.id),
        lucroRealDoMes(unidadeAtiva.id, unidadeAtiva.createdAt),
        pendenciasDashboard(unidadeAtiva.id, unidadeAtiva.modulosAtivos),
      ]);
    const clima = await getPainelClima({
      latitude: siteConfig.latitude,
      longitude: siteConfig.longitude,
      endereco: siteConfig.endereco,
      enderecoFormatado: siteConfig.enderecoFormatado,
      cidade: account.cidade,
      estado: account.estado,
      logradouro: account.logradouro,
      bairro: account.bairro,
    });
    const primeiroNome = nomeSaudacao(session.user?.name, unidadeAtiva.nome);
    return (
      <PainelDinheiro
        basePath={basePath}
        tenantSlug={tenant}
        modo={unidadeAtiva.modoOperacao ?? "AGENDAMENTO"}
        data={dinheiro}
        servicos={servicos}
        modulosAtivos={unidadeAtiva.modulosAtivos}
        nome={primeiroNome}
        clima={clima}
        missao={missao}
        pendencias={pendencias}
        configuracao={configuracao}
        avisos={avisos}
        sumidos={resumoSumidos}
        lateral={cardSite}
        projecao={
          diagnostico.success ? (
            <PainelProjecaoDiagnostico
              key="projecao"
              respostas={diagnostico.data}
              compacto
              lucroReal={lucroReal}
            />
          ) : undefined
        }
      />
    );
  }

  // Pet shop: o mesmo painel da barbearia, com os KPIs e módulos de pet.
  if (unidadeAtiva && isNichoPetshop(unidadeAtiva.nicho)) {
    const modulos = modulosEfetivos(unidadeAtiva) ?? [];
    const [dataPet, siteConfig] = await Promise.all([
      getPainelPet(unidadeAtiva, modulos, KPIS_POR_MODULO_PET),
      getTenantSiteConfig(account.id),
    ]);
    const clima = await getPainelClima({
      latitude: siteConfig.latitude,
      longitude: siteConfig.longitude,
      endereco: siteConfig.endereco,
      enderecoFormatado: siteConfig.enderecoFormatado,
      cidade: account.cidade,
      estado: account.estado,
      logradouro: account.logradouro,
      bairro: account.bairro,
    });
    const primeiroNome = nomeSaudacao(session.user?.name, unidadeAtiva.nome);
    return (
      <PainelPet
        basePath={basePath}
        tenantSlug={tenant}
        nome={primeiroNome}
        clima={clima}
        data={dataPet}
        modulosAtivos={modulos}
        proximoPasso={null}
        configuracao={configuracao}
        avisos={avisos}
        sumidos={resumoSumidos}
        lateral={cardSite}
        textoNegocio={vocabDe(nicho, subSegmento).negocioPossessivo}
        hotel={subSegmento === "HOTEL_CRECHE"}
        subSegmento={subSegmento}
        tour={
          unidadeAtiva.tourPainelVistoEm
            ? undefined
            : {
                unidadeId: unidadeAtiva.id,
                ...montarPainelTour({
                  nicho,
                  subSegmento,
                }),
              }
        }
      />
    );
  }

  // Estética: o mesmo painel do pet shop, com os módulos e avisos dela.
  if (unidadeAtiva && isNichoEstetica(unidadeAtiva.nicho)) {
    const modulos = modulosEfetivos(unidadeAtiva) ?? [];
    const [dataEstetica, siteConfig] = await Promise.all([
      getPainelEstetica(unidadeAtiva, modulos),
      getTenantSiteConfig(account.id),
    ]);
    const clima = await getPainelClima({
      latitude: siteConfig.latitude,
      longitude: siteConfig.longitude,
      endereco: siteConfig.endereco,
      enderecoFormatado: siteConfig.enderecoFormatado,
      cidade: account.cidade,
      estado: account.estado,
      logradouro: account.logradouro,
      bairro: account.bairro,
    });
    const primeiroNome = nomeSaudacao(session.user?.name, unidadeAtiva.nome);
    return (
      <PainelPet
        basePath={basePath}
        tenantSlug={tenant}
        nome={primeiroNome}
        clima={clima}
        data={dataEstetica}
        modulosAtivos={modulos}
        proximoPasso={null}
        configuracao={configuracao}
        avisos={avisos}
        sumidos={resumoSumidos}
        lateral={cardSite}
        textoNegocio={vocabDe(nicho, subSegmento).negocioPossessivo}
        catalogo={MODULOS_ESTETICA}
        subSegmento={subSegmento}
        textos={TEXTOS_ESTETICA}
        tour={
          unidadeAtiva.tourPainelVistoEm
            ? undefined
            : {
                unidadeId: unidadeAtiva.id,
                ...montarPainelTour({
                  nicho,
                  subSegmento,
                }),
              }
        }
      />
    );
  }

  const displayNome = unidadeAtiva?.nome ?? account.nome;

  const vocab = vocabDe(nicho, subSegmento);
  const [data, espelho, siteConfig, quote, guiadoProgresso] = await Promise.all([
    getPainelDashboardData(account.id),
    getPainelEspelho(account.id, {
      cliente: vocab.cliente.toLowerCase(),
      clientes: vocab.clientes.toLowerCase(),
    }),
    getTenantSiteConfig(account.id),
    getPainelQuote(),
    getPainelOnboardingProgresso(account.id),
  ]);

  const clima = await getPainelClima({
    latitude: siteConfig.latitude,
    longitude: siteConfig.longitude,
    endereco: siteConfig.endereco,
    enderecoFormatado: siteConfig.enderecoFormatado,
    cidade: account.cidade,
    estado: account.estado,
    logradouro: account.logradouro,
    bairro: account.bairro,
  });

  const onboardingResolvido = guiadoProgresso
    ? resolvePainelOnboardingGuiado(guiadoProgresso, basePath, nicho, subSegmento)
    : undefined;
  const tour =
    unidadeAtiva && !unidadeAtiva.tourPainelVistoEm
      ? {
          unidadeId: unidadeAtiva.id,
          ...montarPainelTour({
            nicho,
            subSegmento,
          }),
        }
      : undefined;

  return (
    <>
    <div className="mb-6 space-y-4">
      {cardSumidos}
    </div>
    <PainelDashboard
      basePath={basePath}
      tenantSlug={tenant}
      accountNome={displayNome}
      quote={quote}
      data={data}
      espelho={espelho}
      clima={clima}
      nicho={nicho}
      subSegmento={subSegmento}
      onboardingGuiado={onboardingResolvido}
      tour={tour}
      diagnostico={diagnostico.success ? diagnostico.data : null}
      whatsappTemplates={{
        confirmar: siteConfig.whatsappConfirmarTemplate,
        cancelar: siteConfig.whatsappCancelarTemplate,
        remarcar: siteConfig.whatsappRemarcarTemplate,
      }}
    />
    </>
  );
}
