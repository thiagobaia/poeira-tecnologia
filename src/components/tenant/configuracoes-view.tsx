"use client";

import { PageHeader } from "@/components/ui/page-header";
import { ConfiguracoesContaPanel } from "@/components/tenant/configuracoes-conta-panel";
import { ConfiguracoesFaqForm } from "@/components/tenant/configuracoes-faq-form";
import { ConfiguracoesVagasForm } from "@/components/tenant/configuracoes-vagas-form";
import { ConfiguracoesModulosPanel } from "@/components/tenant/configuracoes-modulos-panel";
import { ConfiguracoesHorarioForm } from "@/components/tenant/configuracoes-horario-form";
import { ConfiguracoesNegocioForm } from "@/components/tenant/configuracoes-negocio-form";
import { ConfiguracoesPlanoPanel } from "@/components/tenant/configuracoes-plano-panel";
import {
  CONFIGURACOES_FIELD_GROUP_STYLE,
  ConfiguracoesTabs,
  configuracoesPanelId,
  configuracoesTabId,
  type ConfiguracaoAba,
} from "@/components/tenant/configuracoes-tabs";
import { ConfiguracoesAnamneseForm } from "@/components/tenant/configuracoes-anamnese-form";
import { ConfiguracoesTermosForm } from "@/components/tenant/configuracoes-termos-form";
import { ConfiguracoesAutomaticas, type Automaticas } from "@/components/tenant/configuracoes-automaticas";
import { ConfiguracoesWhatsappForm } from "@/components/tenant/configuracoes-whatsapp-form";
import { isNichoEstetica } from "@/lib/nicho";
import type { PerguntaAnamnese } from "@/lib/anamnese-tipos";
import type { HorarioConfigData } from "@/lib/horario-config";
import type { DiaSemana, ModoOperacao } from "@/generated/prisma/client";
import type { AparenciaItemStatus } from "@/components/tenant/aparencia-publica-fields";
import type { PaletaSlug, TemaSlug } from "@/lib/tenant-site-themes";
import { FolgaFolha } from "@/components/tenant/agenda-bloqueios";
import { ContasFixasEditor } from "@/components/tenant/contas-fixas-editor";
import { ComissoesFolha } from "@/components/tenant/negocio-pronto-card";
import { formatarMoeda } from "@/lib/format";
import type { NegocioPronto } from "@/lib/negocio-pronto";
import { resolveTenantHref } from "@/lib/tenant-href";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

export type { ConfiguracaoAba };

type ConfiguracoesViewProps = {
  titulo: string;
  tenantSlug: string;
  precosUrl: string;
  initialAba?: ConfiguracaoAba;
  negocio: {
    nome: string;
    sobre: string;
    fraseManifesto: string | null;
    endereco: string | null;
    cep: string | null;
    logradouro: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    estado: string | null;
    latitude: number | null;
    longitude: number | null;
    enderecoFormatado: string | null;
    telefone: string | null;
    instagram: string | null;
    facebook: string | null;
    tiktok: string | null;
    youtube: string | null;
    siteUrl: string | null;
    logo: string | null;
    fotoCapa: string | null;
    fotosHero: string[];
    galeriaFotosPublicas?: string[];
    galeriaFotos?: Array<{ id: string; url: string }>;
    efeitoTransicao: string;
    tempoTransicaoSegundos: number;
    efeitoFotoViva: string;
    efeitoFotoVivaAtivo: boolean;
    temaSlug: TemaSlug;
    paletaSlug: PaletaSlug;
    corAccent: string | null;
    temasStatus: AparenciaItemStatus[];
    paletasStatus: AparenciaItemStatus[];
    mostrarProfissionais: boolean;
    mostrarServicos: boolean;
    mostrarAvaliacoes: boolean;
    mostrarEndereco: boolean;
    mostrarTelefone: boolean;
    mostrarWhatsapp: boolean;
    mostrarRedesSociais: boolean;
    tipoJuridico: string | null;
    cnpj: string | null;
    cpfProprietario: string | null;
    nomeProprietario: string | null;
    regimeTributario: string | null;
    parametrosFiscaisPorAno: Record<string, Record<string, number>>;
    anoFiscalPadrao: number;
  };
  horarios: Array<{
    diaSemana: DiaSemana;
    horaInicio: Date;
    horaFim: Date;
  }>;
  horarioConfig: HorarioConfigData;
  isPetshop?: boolean;
  nicho?: string | null;
  subSegmento?: string | null;
  whatsapp: {
    confirmar: string;
    cancelar: string;
    remarcar: string;
    automaticas: Automaticas;
    conexao: {
      conectado: boolean;
      numero: string | null;
      conectadoEm: string | null;
    };
  };
  plano: {
    statusConta: string;
    statusContaLabel: string;
    trialExpiraEm: string | null;
    diasRestantesTrial: number | null;
    planoNome: string | null;
    planoPreco: string | null;
    subscriptionStatus: string | null;
  };
  conta: {
    nome: string;
    sobrenome: string | null;
    email: string;
    telefone: string | null;
    fotoPerfil: string | null;
    ultimoLogin: string | null;
    notificacoesEmail: boolean;
  };
  faqs: Array<{
    id: string;
    pergunta: string;
    resposta: string;
    ordem: number;
    ativo: boolean;
  }>;
  anamneseTemplates?: Array<{
    id: string;
    nome: string;
    ativo: boolean;
    perguntas: PerguntaAnamnese[];
  }>;
  termoTemplates?: Array<{
    id: string;
    titulo: string;
    conteudo: string;
    ativo: boolean;
  }>;
  /** Hotel e creche (módulo Hospedagem ligado): vagas na aba Horário. */
  vagas?: { hospedagem: number; creche: number } | null;
  /** "Seu negócio está X% pronto" (sempre visível aqui). */
  topo?: ReactNode;
  basePath?: string;
  profissionais?: Array<{ value: string; label: string }>;
  comissoes?: Pick<NegocioPronto, "profissionais" | "comissaoPadrao">;
  /** R$ do mês por profissional (mesma fonte de Equipe). */
  comissoesMes?: Record<string, { faturou: number; comissao: number }>;
  /** Barbearia com modo de operação escolhido e pet shop: grupo Minha conta. */
  modulos?: {
    /** null no pet shop (não tem a pergunta de modo). */
    modoOperacao: ModoOperacao | null;
    ativos: string[];
    /** Módulos com GIF em /public/gifs; os demais mostram o ícone. */
    gifs: string[];
  } | null;
};

export function ConfiguracoesView({
  titulo,
  tenantSlug,
  basePath = "",
  precosUrl,
  initialAba,
  negocio,
  horarios,
  horarioConfig,
  isPetshop = false,
  nicho = null,
  subSegmento = null,
  whatsapp,
  plano,
  conta,
  faqs,
  anamneseTemplates = [],
  termoTemplates = [],
  modulos = null,
  vagas = null,
  topo,
  profissionais = [],
  comissoes,
  comissoesMes = {},
}: ConfiguracoesViewProps) {
  const isEstetica = isNichoEstetica(nicho);
  const [abaAtiva, setAbaAtiva] = useState<ConfiguracaoAba>(initialAba ?? "atendo");
  const [folga, setFolga] = useState(false);
  const [editarComissao, setEditarComissao] = useState(false);
  const href = (subpath: string) => resolveTenantHref(basePath, subpath);

  return (
    <div style={CONFIGURACOES_FIELD_GROUP_STYLE}>
      <PageHeader title={titulo} />

      <div className="grid items-start gap-4 lg:grid-cols-[264px_minmax(0,1fr)]">
      <div className="min-w-0 lg:sticky lg:top-24">
        <ConfiguracoesTabs abaAtiva={abaAtiva} onChange={setAbaAtiva} />
      </div>
      <div
        id={configuracoesPanelId(abaAtiva)}
        role="tabpanel"
        aria-labelledby={configuracoesTabId(abaAtiva)}
        className="config-corpo grid min-w-0 gap-4"
      >
        {abaAtiva === "atendo" ? topo : null}
        {abaAtiva === "atendo" ? (
          <>
            {vagas ? (
              <ConfiguracoesVagasForm
                tenantSlug={tenantSlug}
                vagasHospedagem={vagas.hospedagem}
                vagasCreche={vagas.creche}
              />
            ) : null}
            <ConfiguracoesHorarioForm
              tenantSlug={tenantSlug}
              horarios={horarios}
              horarioConfig={horarioConfig}
              isPetshop={isPetshop}
              nicho={nicho}
            />
            <Grupo titulo="Folgas e feriados" texto="Feche um ou mais dias inteiros pra equipe toda.">
              <button type="button" onClick={() => setFolga(true)} className="btn-tinta">
                Marcar folga ou feriado
              </button>
            </Grupo>
            {folga ? (
              <FolgaFolha tenantSlug={tenantSlug} profissionais={profissionais} onClose={() => setFolga(false)} onFeito={() => setFolga(false)} />
            ) : null}
          </>
        ) : null}

        {abaAtiva === "vendo" ? (
          <>
            <Grupo titulo="O que aparece no site e na agenda">
              <div className="grid gap-2 sm:grid-cols-2">
                <Atalho href={href("/catalogo?tab=servicos")} titulo="Serviços" texto="Preço, duração e foto" />
                <Atalho href={href("/catalogo?tab=produtos")} titulo="Produtos" texto="Estoque e venda no balcão" />
                <Atalho href={href("/catalogo?tab=pacotes")} titulo="Pacotes" texto="Sessões vendidas de uma vez" />
                <Atalho href={href("/clube")} titulo="Clube" texto="Assinatura mensal dos clientes" />
              </div>
            </Grupo>
            {isEstetica ? (
              <>
                <ConfiguracoesAnamneseForm tenantSlug={tenantSlug} templates={anamneseTemplates} />
                <ConfiguracoesTermosForm tenantSlug={tenantSlug} templates={termoTemplates} />
              </>
            ) : null}
          </>
        ) : null}

        {abaAtiva === "custa" ? (
          <>
            <Grupo
              titulo="Contas fixas"
              texto="Aluguel, água, luz, internet: cadastre uma vez e elas voltam todo mês."
            >
              <ContasFixasEditor tenantSlug={tenantSlug} />
            </Grupo>
            <Grupo titulo="Comissões" texto="Quanto cada profissional ganha por atendimento.">
              {profissionais.length === 0 ? (
                <p className="text-sm text-aco">Sem equipe cadastrada.</p>
              ) : (
                <ul className="grid gap-4">
                  {(comissoes?.profissionais ?? []).map((p) => (
                    <li key={p.id} className="flex items-center gap-3">
                      <AvatarIniciais nome={p.nome} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{p.nome}</span>
                        <span className="block text-sm text-aco">Fez {formatarMoeda(comissoesMes[p.id]?.faturou ?? 0)} este mês</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[19px] tracking-[-0.03em] tabular-nums">{formatarMoeda(comissoesMes[p.id]?.comissao ?? 0)}</span>
                        <span className="block text-sm tabular-nums text-aco">{p.percentual === null ? "sem comissão" : `${p.percentual}%`}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {comissoes && comissoes.profissionais.length > 0 ? (
                <button type="button" onClick={() => setEditarComissao(true)} className="btn-suave mt-5">
                  Ajustar comissões
                </button>
              ) : null}
            </Grupo>
            {editarComissao && comissoes ? (
              <ComissoesFolha tenantSlug={tenantSlug} dados={comissoes} onClose={() => setEditarComissao(false)} />
            ) : null}
          </>
        ) : null}

        {abaAtiva === "acha" ? (
          <>
            <Grupo titulo="Site e divulgação">
              <div className="grid gap-2 sm:grid-cols-3">
                <Atalho href={href("/meu-site")} titulo="Meu site" texto="Fotos, cores e seções" />
                <Atalho href={href("/divulgar")} titulo="Link e QR code" texto="Instagram, WhatsApp, balcão" />
                <Atalho href={href("/avaliacoes")} titulo="Avaliações" texto="Responder e mostrar no site" />
              </div>
            </Grupo>
            <ConfiguracoesNegocioForm
              tenantSlug={tenantSlug}
              dados={negocio}
              isPetshop={isPetshop}
              nicho={nicho}
              subSegmento={subSegmento}
              // Página pública, fotos e seções: tudo em Meu Site, em qualquer nicho.
              semSite
            />
            <ConfiguracoesWhatsappForm
              tenantSlug={tenantSlug}
              templates={{
                confirmar: whatsapp.confirmar,
                cancelar: whatsapp.cancelar,
                remarcar: whatsapp.remarcar,
              }}
              conexao={whatsapp.conexao}
            />
            <ConfiguracoesAutomaticas tenantSlug={tenantSlug} inicial={whatsapp.automaticas} />
            <ConfiguracoesFaqForm tenantSlug={tenantSlug} faqs={faqs} />
          </>
        ) : null}

        {abaAtiva === "conta" ? (
          <>
            <ConfiguracoesPlanoPanel precosUrl={precosUrl} plano={plano} />
            <ConfiguracoesContaPanel tenantSlug={tenantSlug} conta={conta} />
            {modulos ? (
              <ConfiguracoesModulosPanel
                tenantSlug={tenantSlug}
                nicho={nicho}
                modoOperacao={modulos.modoOperacao}
                modulosAtivos={modulos.ativos}
                gifs={modulos.gifs}
              />
            ) : null}
          </>
        ) : null}
      </div>
      </div>
    </div>
  );
}

function Grupo({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) {
  return (
    <section className="cartao p-5 sm:p-7">
      <h2 className="text-xl font-medium tracking-[-0.03em]">{titulo}</h2>
      {texto ? <p className="mt-1 text-[15px] text-aco">{texto}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Atalho({ href, titulo, texto }: { href: string; titulo: string; texto: string }) {
  return (
    <Link href={href} className="relative block rounded-[22px] bg-[var(--trilho)] px-5 py-8 text-center transition-colors hover:bg-[var(--suave)]">
      <ArrowUpRight className="absolute right-5 top-5 size-[18px] text-aco" strokeWidth={1.6} aria-hidden />
      <span className="block text-[19px] font-medium tracking-[-0.025em]">{titulo}</span>
      <span className="mt-1 block text-[15px] text-aco">{texto}</span>
    </Link>
  );
}
