"use client";

import "@/components/dashboard/conta-nova.css";
import { AbaConfiguracoes } from "@/components/dashboard/aba-configuracoes";
import {
  AbaFinanceiroConta,
  type NotaClienteItem,
  type PagamentoClienteItem,
} from "@/components/dashboard/aba-financeiro-conta";
import { AbaInicio } from "@/components/dashboard/aba-inicio";
import { AbaPlano } from "@/components/dashboard/aba-plano";
import {
  AbaPacotes,
  type CapacidadeDominioVitrine,
  type CapacidadeUnidadesVitrine,
  type MeuPacoteItem,
  type PacotesElegibilidadeUi,
  type PacoteVitrineItem,
  type TipoPacoteVitrine,
} from "@/components/dashboard/aba-pacotes";
import { AbaSuporte } from "@/components/dashboard/aba-suporte";
import { SuporteChat } from "@/components/dashboard/suporte-chat";
import { AbaDominio } from "@/components/dashboard/aba-dominio";
import {
  type EstadoCanonicoUi,
} from "@/components/dashboard/faixa-estado";
import { BoasVindasOverlay } from "@/components/dashboard/boas-vindas-overlay";
import { AvisoCheckoutBanner } from "@/components/dashboard/aviso-checkout-banner";
import { AbaNovidades } from "@/components/dashboard/aba-novidades";
import { AbaUnidades } from "@/components/dashboard/aba-unidades";
import { ComoFuncionaPainel } from "@/components/aprendizado/como-funciona-painel";
import { DashboardAccountMenu } from "@/components/dashboard/dashboard-account-menu";
import {
  DashboardMobileMenuButton,
  DashboardSidebar,
  type DashboardNavEntry,
} from "@/components/dashboard/dashboard-sidebar";
import type { ContaNavFlags } from "@/lib/conta-nav-flags";
import type { OutroPainel } from "@/lib/painel-da-pessoa";
import type { ApresentacaoBillingUi } from "@/lib/apresentacao-billing";
import type { ModoPlanoExibicao } from "@/lib/assinatura-acesso";
import type { SiteBrandLogos } from "@/lib/site-config";
import type { SnapshotTimelinePagamento } from "@/lib/timeline-pagamento";
import { formatUserDisplayName } from "@/lib/user-display";
import { PainelThemeToggle } from "@/components/layout/painel-theme-toggle";
import { useEffect, useState } from "react";

type PlanoData = {
  id: string;
  nome: string;
  maxUnidades: number;
  temDominioCustom: boolean;
  features: string;
};

type AssinaturaData = {
  precoPagoNoMomento: string;
  createdAt: string | null;
  proximaCobranca: string | null;
  renovaEm: string | null;
  cortesiaAte: string | null;
  plan: PlanoData;
  /** Downgrade agendado (proximoPlanoId). */
  mudancaAgendada?: {
    planoNovoNome: string;
    planoNovoPreco: number;
    vigenciaEm: string | null;
  } | null;
  /** Upgrade em processamento. */
  upgradeEmProcessamento?: {
    planoNovoNome: string;
  } | null;
} | null;

type AccountData = {
  id: string;
  nome: string;
  nomeConta: string;
  email: string;
  nicho: string;
  /** Slug do subdomínio principal (relação Subdominio, não campo do Account). */
  slugPrincipal: string;
};

type AccountStatus = "TRIAL" | "ATIVO" | "VENCIDO" | "CANCELADO";

type AbaId =
  | "inicio"
  | "plano"
  | "pacotes"
  | "unidades"
  | "dominio"
  | "configuracoes"
  | "suporte"
  | "novidades"
  | "financeiro"
  | "comofunciona";

type PerfilUsuarioData = {
  nome: string;
  sobrenome: string | null;
  email: string;
  telefone: string | null;
  fotoPerfil: string | null;
};

type DashboardShellProps = {
  /** Segundo painel da pessoa (ex.: afiliado) — link discreto no menu do perfil. */
  outroPainel?: OutroPainel | null;
  account: AccountData;
  accountStatus: AccountStatus;
  nomeUsuario: string;
  perfilUsuario: PerfilUsuarioData;
  modoPlano: ModoPlanoExibicao;
  nomePlanoExibicao: string;
  acessoAte: string | null;
  acessoProvisorioAte?: string | null;
  mensagemAcessoProvisorio?: string | null;
  /** CTA canônico do estado (ex.: "refazer checkout" após recusa no trial). */
  ctaPlano?: "refazer checkout" | "renovar" | "atualizar cartão" | "reativar" | null;
  /** Estado canônico serializado — gates de acesso (não pinta Meu Plano). */
  estadoCanonico: EstadoCanonicoUi;
  /** Apresentação por última ação do cliente — pinta Meu Plano e hero. */
  apresentacao: ApresentacaoBillingUi;
  /** Método de pagamento da assinatura vigente (ou última acreditada). */
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
  /** Gate das unidades — mesma base do proxy (`acessoPagoAindaPermitido`). */
  acessoUnidadePermitido: boolean;
  mensagemBloqueioUnidade: string | null;
  assinatura: AssinaturaData;
  plano: PlanoData | null;
  limiteUnidades: number;
  temDominioProprio: boolean;
  /** DECISÃO 4: mensagem ao bloquear domínio no PROVISORIO. */
  mensagemDominioBloqueado?: string | null;
  valorMensal: number;
  diasAteRenovar: number | null;
  dataRenovacao: string | null;
  trialAtivo: boolean;
  trialVencido: boolean;
  diasRestantes: number;
  trialExpiraEm: string | null;
  tenantUrl: string;
  logos: SiteBrandLogos;
  dadosPessoais: {
    cpf: string | null;
    telefone: string | null;
    cep: string | null;
    logradouro: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    estado: string | null;
  };
  historicoCobranças: Array<
    | {
        kind: "assinatura";
        id: string;
        planNome: string;
        valor: string;
        status: string;
        mpStatus: string | null;
        criadaEm: string;
        mpPaymentId: string | null;
        metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
        cardLastFour: string | null;
        cardBrand: string | null;
      }
    | {
        kind: "upgrade";
        id: string;
        titulo: string;
        valor: string;
        status: string;
        mpStatus: string | null;
        criadaEm: string;
        mpPaymentId: string | null;
        metodoPagamento: "CARTAO" | "PIX" | "BOLETO" | null;
        cardLastFour: string | null;
        cardBrand: string | null;
      }
    | {
        kind: "evento";
        id: string;
        tipo: "DOWNGRADE_AGENDADO" | "DOWNGRADE_CANCELADO" | "CORTESIA_APLICADA";
        titulo: string;
        criadaEm: string;
      }
  >;
  formaPagamento: {
    mpPublicKey: string;
    metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
    cardLastFour: string | null;
    cardBrand: string | null;
    temCartaoSalvo: boolean;
    temRecorrencia: boolean;
    proximaCobranca: string | null;
    alertaCobranca?: "retry" | "recusado" | null;
    /** Troca agendada para a renovação (CARTAO↔PIX). */
    trocaMetodoAgendadaPara?: "CARTAO" | "PIX" | "BOLETO" | null;
  } | null;
  /**
   * Snapshot do acompanhamento (estado canônico + confirmação).
   * O componente deriva o que renderizar — sem flag de visibilidade.
   */
  timelinePagamento: SnapshotTimelinePagamento | null;
  /** Aviso quando o usuário tentou /checkout sem poder. */
  avisoCheckoutBanner?: string | null;
  /** Overlay de boas-vindas (1ª ativação; flag one-shot). */
  mostrarBoasVindas?: boolean;
  pacotesVitrine: PacoteVitrineItem[];
  meusPacotes: MeuPacoteItem[];
  nomePlanoCobranca: string;
  precoPlanoCobranca: number;
  capacidadeDominio: CapacidadeDominioVitrine;
  capacidadeUnidades: CapacidadeUnidadesVitrine;
  pacotesElegibilidade: PacotesElegibilidadeUi;
  /** Nomes dos planos ativos com domínio próprio (ordem da vitrine). */
  planosComDominio: string[];
  /**
   * Cadeados da sidebar — calculados no server (page.tsx) a partir do estado
   * de acesso. Não recalcular no client (Date.now / janela provisória).
   */
  abasBloqueadas: {
    dominio: boolean;
    pacotes: boolean;
  };
  abaInicial?: AbaId;
  filtroPacoteInicial?: TipoPacoteVitrine | null;
  navFlags?: ContaNavFlags;
  financeiroCliente?: {
    proximaCobranca: string | null;
    valorProxima: string | null;
    pagamentos: PagamentoClienteItem[];
    notas: NotaClienteItem[];
  };
};

export function DashboardShell({
  outroPainel = null,
  account,
  accountStatus,
  nomeUsuario,
  perfilUsuario,
  modoPlano,
  nomePlanoExibicao,
  acessoAte: _acessoAte,
  acessoProvisorioAte: _acessoProvisorioAte,
  mensagemAcessoProvisorio: _mensagemAcessoProvisorio,
  ctaPlano: _ctaPlano = null,
  estadoCanonico: _estadoCanonico,
  apresentacao,
  metodoPagamento = null,
  acessoUnidadePermitido,
  mensagemBloqueioUnidade,
  assinatura,
  plano,
  limiteUnidades,
  temDominioProprio,
  mensagemDominioBloqueado,
  valorMensal,
  diasAteRenovar,
  dataRenovacao,
  trialAtivo,
  trialVencido,
  diasRestantes,
  trialExpiraEm,
  tenantUrl,
  logos,
  dadosPessoais,
  historicoCobranças,
  formaPagamento,
  timelinePagamento,
  avisoCheckoutBanner = null,
  mostrarBoasVindas = false,
  pacotesVitrine,
  meusPacotes,
  nomePlanoCobranca,
  precoPlanoCobranca,
  capacidadeDominio,
  capacidadeUnidades,
  pacotesElegibilidade,
  planosComDominio,
  abasBloqueadas,
  abaInicial = "inicio",
  filtroPacoteInicial = null,
  navFlags = { temNicho: true, temFerramentas: false, temContratos: false },
  financeiroCliente = {
    proximaCobranca: null,
    valorProxima: null,
    pagamentos: [],
    notas: [],
  },
}: DashboardShellProps) {
  const [abaAtiva, setAbaAtiva] = useState<AbaId>(abaInicial);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [filtroPacote, setFiltroPacote] = useState<TipoPacoteVitrine | null>(
    filtroPacoteInicial,
  );
  const [configTabInicial, setConfigTabInicial] = useState<
    "conta" | "faturamento" | "seguranca" | "perigo"
  >("conta");
  const [fotoPerfil, setFotoPerfil] = useState(perfilUsuario.fotoPerfil);

  useEffect(() => {
    setFotoPerfil(perfilUsuario.fotoPerfil);
  }, [perfilUsuario.fotoPerfil]);

  const trialExpiraEmDate = trialExpiraEm ? new Date(trialExpiraEm) : null;
  const acessoProvisorio = modoPlano === "acesso_provisorio";
  const chatBloqueado =
    !acessoProvisorio &&
    (trialAtivo ||
      trialVencido ||
      accountStatus === "VENCIDO" ||
      (accountStatus === "CANCELADO" &&
        modoPlano !== "cancelado_com_acesso") ||
      modoPlano === "nenhum_plano" ||
      modoPlano === "cancelado" ||
      modoPlano === "vencido" ||
      modoPlano === "aguardando_pix" ||
      modoPlano === "aguardando_confirmacao" ||
      modoPlano === "recusado");

  function irParaConfiguracoes(
    tab: "conta" | "faturamento" | "seguranca" | "perigo" = "conta",
  ) {
    setConfigTabInicial(tab);
    setAbaAtiva("configuracoes");
  }

  function irParaPacotes(tipo?: TipoPacoteVitrine) {
    setFiltroPacote(tipo ?? null);
    setAbaAtiva("pacotes");
  }

  // Lista fixa (mesma ordem/tamanho no SSR e no client). bloqueada vem do
  // server — não derivar com Date.now / janela provisória aqui.
  // Dashboard sempre primeiro, Configurações sempre último; o restante A→Z.
  const navEntries: DashboardNavEntry[] = [
    { kind: "tab", id: "inicio", label: "Início", icone: "⚡", bloqueada: false },
    {
      kind: "tab",
      id: "comofunciona",
      label: "Como funciona",
      icone: "🎓",
      bloqueada: false,
    },
    {
      kind: "tab",
      id: "dominio",
      label: "Domínio próprio",
      icone: "🌐",
      bloqueada: abasBloqueadas.dominio,
    },
    { kind: "tab", id: "plano", label: "Meu Plano", icone: "📋", bloqueada: false },
    {
      kind: "tab",
      id: "pacotes",
      label: "Pacotes",
      icone: "📦",
      bloqueada: abasBloqueadas.pacotes,
    },
    {
      kind: "tab",
      id: "financeiro",
      label: "Pagamentos",
      icone: "💳",
      bloqueada: false,
    },
    { kind: "tab", id: "suporte", label: "Suporte", icone: "💬", bloqueada: false },
    { kind: "tab", id: "unidades", label: "Unidades", icone: "🏢", bloqueada: false },
    {
      kind: "tab",
      id: "configuracoes",
      label: "Configurações",
      icone: "⚙️",
      bloqueada: false,
    },
  ];

  const abaLabel =
    navEntries.find((e) => e.kind === "tab" && e.id === abaAtiva)?.label ??
    (abaAtiva === "novidades" ? "Novidades" : "Início");

  // Abas trocam no client: mantém o título da aba do navegador em sincronia.
  useEffect(() => {
    document.title = `Poeira Tecnologia — ${abaLabel}`;
  }, [abaLabel]);

  function renderAba() {
    const statusInicio =
      modoPlano === "acesso_provisorio"
        ? accountStatus
        : modoPlano === "aguardando_pix" ||
            modoPlano === "aguardando_confirmacao" ||
            modoPlano === "recusado"
          ? accountStatus
          : accountStatus === "TRIAL" && trialVencido
            ? "VENCIDO"
            : modoPlano === "cancelado_com_acesso"
              ? "ATIVO"
              : modoPlano === "nenhum_plano" ||
                  modoPlano === "cancelado" ||
                  modoPlano === "vencido"
                ? "CANCELADO"
                : accountStatus;

    switch (abaAtiva) {
      case "inicio":
        return (
          <AbaInicio
            accountStatus={statusInicio}
            nomeUsuario={nomeUsuario}
            dataRenovacao={dataRenovacao}
            valorMensal={valorMensal}
            account={account}
            tenantUrl={tenantUrl}
            cidade={dadosPessoais.cidade}
            estado={dadosPessoais.estado}
            apresentacao={apresentacao}
            nomePlanoExibicao={nomePlanoExibicao}
            metodoPagamento={metodoPagamento}
            acessoUnidadePermitido={acessoUnidadePermitido}
            mensagemBloqueioUnidade={mensagemBloqueioUnidade}
            navFlags={navFlags}
            onIrParaUnidades={() => setAbaAtiva("unidades")}
            onIrParaPlano={() => setAbaAtiva("plano")}
            onIrParaDadosPessoais={() => irParaConfiguracoes("faturamento")}
          />
        );
      case "plano":
        return (
          <AbaPlano
            apresentacao={apresentacao}
            account={account}
            assinatura={assinatura}
            plano={plano}
            limiteUnidades={limiteUnidades}
            valorMensal={valorMensal}
            historicoCobranças={historicoCobranças}
            formaPagamento={formaPagamento}
            timelinePagamento={timelinePagamento}
            metodoPagamento={metodoPagamento}
            pacotesElegivel={pacotesElegibilidade.elegivel}
            onIrParaPacotes={() => irParaPacotes()}
            onIrParaInicio={() => setAbaAtiva("inicio")}
          />
        );
      case "pacotes":
        return (
          <AbaPacotes
            key={filtroPacote ?? "todos"}
            pacotes={pacotesVitrine}
            meusPacotes={meusPacotes}
            nomePlano={nomePlanoCobranca}
            precoPlano={precoPlanoCobranca}
            valorMensalAtual={valorMensal}
            dataRenovacao={dataRenovacao}
            capacidadeDominio={capacidadeDominio}
            capacidadeUnidades={capacidadeUnidades}
            filtroInicial={filtroPacote}
            elegibilidade={pacotesElegibilidade}
            onIrParaSuporte={() => setAbaAtiva("suporte")}
            onIrParaPlano={() => setAbaAtiva("plano")}
          />
        );
      case "unidades":
        return (
          <AbaUnidades
            account={account}
            plano={
              plano
                ? { maxUnidades: limiteUnidades, nome: plano.nome }
                : {
                    maxUnidades: limiteUnidades,
                    nome: nomePlanoExibicao,
                  }
            }
            tenantUrl={tenantUrl}
            acessoUnidadePermitido={acessoUnidadePermitido}
            mensagemBloqueioUnidade={mensagemBloqueioUnidade}
            onAdicionarPacote={() => irParaPacotes("UNIDADES")}
            onIrParaPlano={() => setAbaAtiva("plano")}
          />
        );
      case "dominio":
        return (
          <AbaDominio
            temDominioProprio={temDominioProprio}
            mensagemDominioBloqueado={mensagemDominioBloqueado ?? null}
            planosComDominio={planosComDominio}
            capacidadeDominio={capacidadeDominio}
            onAdicionarPacote={() => irParaPacotes("DOMINIO")}
          />
        );
      case "configuracoes":
        return (
          <AbaConfiguracoes
            perfilUsuario={{ ...perfilUsuario, fotoPerfil }}
            dadosPessoais={dadosPessoais}
            initialTab={configTabInicial}
            onFotoPerfilChange={setFotoPerfil}
          />
        );
      case "comofunciona":
        return <ComoFuncionaPainel painel="DASHBOARD" />;
      case "suporte":
        return <AbaSuporte accountNome={account.nome} />;
      case "financeiro":
        return (
          <AbaFinanceiroConta
            proximaCobranca={financeiroCliente.proximaCobranca}
            valorProxima={financeiroCliente.valorProxima}
            pagamentos={financeiroCliente.pagamentos}
            notas={financeiroCliente.notas}
          />
        );
      case "novidades":
        return <AbaNovidades />;
      default:
        return null;
    }
  }

  function selecionarAba(id: string) {
    if (id === "configuracoes") {
      setConfigTabInicial("conta");
    }
    setAbaAtiva(id as AbaId);
  }

  const nomeExibicao = formatUserDisplayName({
    nome: perfilUsuario.nome,
    sobrenome: perfilUsuario.sobrenome,
    email: perfilUsuario.email,
  });

  return (
    <div className="conta-nova flex min-h-svh flex-col bg-background">
      <div className="flex min-h-0 flex-1">
        <DashboardSidebar
          logos={logos}
          entries={navEntries}
          abaAtiva={abaAtiva}
          mobileOpen={mobileNavOpen}
          onMobileOpenChange={setMobileNavOpen}
          onSelectAba={selecionarAba}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-[55] flex h-14 items-center gap-3 bg-background/90 px-4 backdrop-blur-sm sm:px-6 lg:h-16">
            <DashboardMobileMenuButton
              open={mobileNavOpen}
              onOpenChange={setMobileNavOpen}
            />
            <div className="flex-1" />
            <div className="flex items-center gap-1 sm:gap-2">
              <PainelThemeToggle />
              <DashboardAccountMenu
                nome={nomeExibicao || nomeUsuario}
                email={perfilUsuario.email}
                fotoPerfil={fotoPerfil}
                onMinhaConta={() => irParaConfiguracoes("conta")}
                onConfiguracoes={() => irParaConfiguracoes("conta")}
                outroPainel={outroPainel}
              />
            </div>
          </header>

          <main className="container-tenant w-full flex-1 pb-16 pt-4 sm:pt-6">
            {avisoCheckoutBanner ? (
              <AvisoCheckoutBanner mensagem={avisoCheckoutBanner} />
            ) : null}
            {renderAba()}
          </main>
        </div>

        <SuporteChat bloqueado={chatBloqueado} nomeNegocio={account.nome} />
        {mostrarBoasVindas ? <BoasVindasOverlay planoNome={nomePlanoExibicao} /> : null}
      </div>
    </div>
  );
}
