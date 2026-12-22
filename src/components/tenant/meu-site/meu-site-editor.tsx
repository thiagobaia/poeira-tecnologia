"use client";

import { MARCA } from "@/marca";
import { salvarMeuSite } from "@/actions/tenant/configuracoes";
import { salvarNomeNegocio } from "@/actions/tenant/meu-site-editor";
import { AbaDominio } from "@/components/dashboard/aba-dominio";
import type { CapacidadeDominioVitrine } from "@/components/dashboard/aba-pacotes";
import {
  AparenciaPublicaFields,
  type AparenciaItemStatus,
} from "@/components/tenant/aparencia-publica-fields";
import { EfeitoMiniatura } from "@/components/tenant/meu-site/efeito-miniatura";
import { FotoUpload } from "@/components/tenant/meu-site/foto-upload";
import { SubdominioEditor } from "@/components/tenant/subdominio-editor";
import type {
  MensagemPrevia,
  SecaoPrevia,
} from "@/components/tenant-public/previa-ao-vivo";
import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { ARTE_QUINTAL, ehArteDoModelo, ehRecorte, temArteDoModelo } from "@/lib/foto-recorte";
import {
  EFEITO_FOTO_VIVA_OPTIONS,
  EFEITO_TRANSICAO_OPTIONS,
  MAX_TEMPO_TRANSICAO_SEGUNDOS,
  MIN_TEMPO_TRANSICAO_SEGUNDOS,
} from "@/lib/hero-effects";
import type { ClassicoPaletaSlug, PaletaSlug, TemaSlug } from "@/lib/tenant-site-themes";
import { ChevronDown, Images, Monitor, Smartphone, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** Efeitos marcados "Recomendado" no Movimento da capa. */
const TRANSICAO_RECOMENDADA = "fade";
const FOTO_VIVA_RECOMENDADA = "kenburns-classico";
/** Espera depois da última alteração antes de salvar. */
const ESPERA_SALVAR_MS = 800;
const MAX_FOTOS_CAPA = 8;
/** Nome curto de cada efeito nas miniaturas. */
const ROTULO_CURTO: Record<string, string> = {
  fade: "Dissolver",
  "slide-left": "Deslizar ao lado",
  "slide-up": "Deslizar pra cima",
  "zoom-cross": "Zoom cruzado",
  curtain: "Cortina",
  "blur-dissolve": "Desfoque",
  flash: "Flash de luz",
  "diagonal-wipe": "Diagonal",
  mosaic: "Mosaico",
  glitch: "Glitch",
  "kenburns-classico": "Ken Burns",
  "kenburns-reverso": "Ken Burns reverso",
  respiracao: "Respiração",
  "drift-left": "Deriva lateral",
  "drift-up": "Deriva pra cima",
  parallax: "Paralaxe",
  pulso: "Pulso",
  oscilacao: "Oscilação",
  "zoom-dramatico": "Zoom dramático",
  flicker: "Flicker",
};
const LARGURA_PREVIA_COMPUTADOR = 1280;

export type EstadoSite = {
  nome: string;
  fraseManifesto: string;
  sobre: string;
  logo: string | null;
  fotosHero: string[];
  galeriaFotosPublicas: string[];
  efeitoTransicao: string;
  tempoTransicaoSegundos: number;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  temaSlug: TemaSlug;
  paletaSlug: PaletaSlug;
  corAccent: string | null;
  baseClara: boolean;
  mostrarServicos: boolean;
  mostrarProfissionais: boolean;
  mostrarAvaliacoes: boolean;
  mostrarEndereco: boolean;
  mostrarTelefone: boolean;
  mostrarWhatsapp: boolean;
  mostrarRedesSociais: boolean;
  mostrarProdutos: boolean;
  mostrarPlanos: boolean;
};

type Secao = Exclude<SecaoPrevia, never>;

export type MeuSiteEditorProps = {
  tenantSlug: string;
  nicho: string | null;
  /** "barbearia", "pet shop", "espaço": aviso das fotos de exemplo. */
  negocioNome: string;
  frasePadrao: string;
  modulosAtivos: readonly string[];
  /** Página pública (relativa ao painel). */
  siteHref: string;
  inicial: EstadoSite;
  fotosExemplo: string[];
  temasStatus: AparenciaItemStatus[];
  paletasStatus: AparenciaItemStatus[];
  enderecoTexto: string | null;
  links: { servicos: string; equipe: string; avaliacoes: string; endereco: string };
  dominio: {
    slug: string;
    temDominioProprio: boolean;
    mensagemBloqueio: string | null;
    planosComDominio: string[];
    capacidade: CapacidadeDominioVitrine;
    pacotesUrl: string;
  };
};

type StatusSalvar = "salvo" | "salvando" | "pendente" | "erro";

/** Só fotos enviadas pelo dono (as de exemplo ficam de fora do "Nosso trabalho"). */
function ehFotoEnviada(url: string) {
  return url.startsWith("/api/uploads/tenant-site/") || url.startsWith("/uploads/tenant-site/");
}

/**
 * Editor do Meu Site: seções do site à esquerda (na ordem da página), prévia
 * ao vivo à direita. Cada alteração vai pra prévia na hora e salva sozinha
 * 800ms depois da última.
 */
export function MeuSiteEditor(props: MeuSiteEditorProps) {
  const { tenantSlug, inicial, siteHref, fotosExemplo, frasePadrao } = props;
  const [estado, setEstado] = useState<EstadoSite>(inicial);
  const [aberta, setAberta] = useState<Secao | null>(null);
  const [status, setStatus] = useState<StatusSalvar>("salvo");
  const [dispositivo, setDispositivo] = useState<"computador" | "celular">("computador");
  const [previaAberta, setPreviaAberta] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const estadoRef = useRef(estado);
  const alteradosRef = useRef(new Set<keyof EstadoSite>());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const salvandoRef = useRef(false);

  const patchDaPrevia = useCallback(
    (e: EstadoSite): Partial<TenantPublicPageProps> => ({
      nome: e.nome.trim() || inicial.nome,
      fraseManifesto: e.fraseManifesto.trim() || frasePadrao,
      ...(e.sobre.trim() ? { sobre: e.sobre } : {}),
      logo: e.logo,
      fotosHero: e.fotosHero.length > 0 ? e.fotosHero : fotosExemplo,
      fotoCapa: e.fotosHero[0] ?? null,
      fotosDoNegocio: e.fotosHero,
      efeitoTransicao: e.efeitoTransicao,
      tempoTransicaoSegundos: e.tempoTransicaoSegundos,
      efeitoFotoViva: e.efeitoFotoViva,
      efeitoFotoVivaAtivo: e.efeitoFotoVivaAtivo,
      temaSlug: e.temaSlug,
      paletaSlug: e.paletaSlug,
      corAccent: e.corAccent || null,
      ...(e.temaSlug === "classico"
        ? { paletaClassico: e.paletaSlug as unknown as ClassicoPaletaSlug, baseClara: e.baseClara }
        : {}),
      galeriaFotos: e.galeriaFotosPublicas.filter(ehFotoEnviada),
      mostrarServicos: e.mostrarServicos,
      mostrarProfissionais: e.mostrarProfissionais,
      mostrarAvaliacoes: e.mostrarAvaliacoes,
      mostrarEndereco: e.mostrarEndereco,
      mostrarTelefone: e.mostrarTelefone,
      mostrarWhatsapp: e.mostrarWhatsapp,
      mostrarRedesSociais: e.mostrarRedesSociais,
    }),
    [inicial.nome, frasePadrao, fotosExemplo],
  );

  const enviarPrevia = useCallback((mensagem: Omit<MensagemPrevia, "tipo">) => {
    iframeRef.current?.contentWindow?.postMessage(
      { tipo: "plataforma-previa", ...mensagem } satisfies MensagemPrevia,
      window.location.origin,
    );
  }, []);

  // A prévia avisa quando carregou: recebe o estado atual inteiro.
  useEffect(() => {
    function pronta(evento: MessageEvent) {
      if (evento.origin !== window.location.origin) return;
      if (evento.data?.tipo !== "plataforma-previa-pronta") return;
      enviarPrevia({ patch: patchDaPrevia(estadoRef.current), secao: aberta ?? undefined });
    }
    window.addEventListener("message", pronta);
    return () => window.removeEventListener("message", pronta);
  }, [enviarPrevia, patchDaPrevia, aberta]);

  const salvar = useCallback(async () => {
    if (salvandoRef.current) return;
    const alterados = new Set(alteradosRef.current);
    if (alterados.size === 0) return;
    alteradosRef.current.clear();
    salvandoRef.current = true;
    setStatus("salvando");
    const e = estadoRef.current;
    try {
      if (alterados.has("nome")) {
        const r = await salvarNomeNegocio(tenantSlug, e.nome);
        if (!r.success) throw new Error(r.message);
        alterados.delete("nome");
      }
      if (alterados.size > 0) {
        const r = await salvarMeuSite(tenantSlug, { success: false, message: "" }, formDataDo(e));
        if (!r.success) throw new Error(r.message);
      }
      setStatus(alteradosRef.current.size > 0 ? "pendente" : "salvo");
    } catch {
      // Volta pra fila: a próxima alteração (ou "Tentar de novo") reenvia.
      for (const campo of alterados) alteradosRef.current.add(campo);
      setStatus("erro");
    } finally {
      salvandoRef.current = false;
      if (alteradosRef.current.size > 0 && !timerRef.current) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          void salvarRef.current();
        }, ESPERA_SALVAR_MS);
      }
    }
  }, [tenantSlug]);
  // O timer chama a versão mais recente (salvar se reagenda sozinho).
  const salvarRef = useRef(salvar);
  useEffect(() => {
    salvarRef.current = salvar;
  }, [salvar]);

  const atualizar = useCallback(
    (parcial: Partial<EstadoSite>) => {
      const novo = { ...estadoRef.current, ...parcial };
      estadoRef.current = novo;
      setEstado(novo);
      for (const campo of Object.keys(parcial) as (keyof EstadoSite)[]) {
        alteradosRef.current.add(campo);
      }
      enviarPrevia({ patch: patchDaPrevia(novo) });
      setStatus("pendente");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void salvarRef.current();
      }, ESPERA_SALVAR_MS);
    },
    [enviarPrevia, patchDaPrevia],
  );

  // Não perde alteração ao sair da página antes de salvar.
  useEffect(() => {
    function antesDeSair(evento: BeforeUnloadEvent) {
      if (alteradosRef.current.size > 0 || salvandoRef.current) evento.preventDefault();
    }
    window.addEventListener("beforeunload", antesDeSair);
    return () => window.removeEventListener("beforeunload", antesDeSair);
  }, []);

  function abrir(secao: Secao) {
    const nova = aberta === secao ? null : secao;
    setAberta(nova);
    if (nova) enviarPrevia({ secao: nova });
  }

  const fotosCapaParaMiniatura =
    estado.fotosHero.length > 0
      ? estado.fotosHero.length > 1
        ? estado.fotosHero.slice(0, 2)
        : [estado.fotosHero[0], fotosExemplo[0] ?? estado.fotosHero[0]]
      : fotosExemplo.slice(0, 2);

  const mostraProdutos = props.modulosAtivos.includes("produtos");
  const mostraPlanos =
    props.modulosAtivos.includes("planos") || props.modulosAtivos.includes("pacotes");

  return (
    <div className="meu-site-editor">
      <PageHeader
        title="Meu Site"
        actions={
          <>
            <StatusSalvo status={status} onTentar={() => void salvar()} />
            <Button href={siteHref} variant="secondary" target="_blank" rel="noopener noreferrer">
              Ver meu site →
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        {/* Seções do site, na ordem em que aparecem na página. */}
        <div className="meu-site-lateral min-w-0 overflow-hidden rounded-[28px] bg-surface lg:sticky lg:top-0 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto">
          <SecaoLinha
            titulo="Topo"
            resumo="Nome, frase, logo e foto de capa"
            aberta={aberta === "topo"}
            onAbrir={() => abrir("topo")}
          >
            <SecaoTopo
              tenantSlug={tenantSlug}
              estado={estado}
              atualizar={atualizar}
              frasePadrao={frasePadrao}
              fotosExemplo={fotosExemplo}
              negocioNome={props.negocioNome}
              fotosMiniatura={fotosCapaParaMiniatura}
            />
          </SecaoLinha>

          <SecaoLinha
            titulo="Serviços"
            resumo="Preços e duração de cada serviço"
            aberta={aberta === "servicos"}
            onAbrir={() => abrir("servicos")}
            visivel={estado.mostrarServicos}
            onVisivel={(v) => atualizar({ mostrarServicos: v })}
          >
            <p className="text-sm text-aco">
              Os serviços aparecem com preço e duração, na ordem do seu cadastro.
            </p>
            {mostraProdutos ? (
              <ToggleLinha
                rotulo="Mostrar produtos"
                valor={estado.mostrarProdutos}
                onChange={(v) => atualizar({ mostrarProdutos: v })}
              />
            ) : null}
            {mostraPlanos ? (
              <ToggleLinha
                rotulo="Mostrar planos do clube"
                valor={estado.mostrarPlanos}
                onChange={(v) => atualizar({ mostrarPlanos: v })}
              />
            ) : null}
            <LinkSecao href={props.links.servicos}>Editar serviços</LinkSecao>
          </SecaoLinha>

          <SecaoLinha
            titulo="Equipe"
            resumo="Quem atende, com foto e especialidade"
            aberta={aberta === "equipe"}
            onAbrir={() => abrir("equipe")}
            visivel={estado.mostrarProfissionais}
            onVisivel={(v) => atualizar({ mostrarProfissionais: v })}
          >
            <p className="text-sm text-aco">
              Mostra a equipe ativa. Foto e especialidade vêm do cadastro de cada um.
            </p>
            <LinkSecao href={props.links.equipe}>Editar equipe</LinkSecao>
          </SecaoLinha>

          <SecaoLinha
            titulo="Nosso trabalho"
            resumo={
              estado.galeriaFotosPublicas.filter(ehFotoEnviada).length > 0
                ? `${estado.galeriaFotosPublicas.filter(ehFotoEnviada).length} fotos`
                : "Fotos dos seus trabalhos"
            }
            aberta={aberta === "trabalho"}
            onAbrir={() => abrir("trabalho")}
          >
            <SecaoTrabalho tenantSlug={tenantSlug} estado={estado} atualizar={atualizar} />
          </SecaoLinha>

          <SecaoLinha
            titulo="Avaliações"
            resumo="O que os clientes dizem"
            aberta={aberta === "avaliacoes"}
            onAbrir={() => abrir("avaliacoes")}
            visivel={estado.mostrarAvaliacoes}
            onVisivel={(v) => atualizar({ mostrarAvaliacoes: v })}
          >
            <p className="text-sm text-aco">
              Aparecem só as avaliações marcadas como visíveis.
            </p>
            <LinkSecao href={props.links.avaliacoes}>Gerenciar avaliações</LinkSecao>
          </SecaoLinha>

          <SecaoLinha
            titulo="Endereço e mapa"
            resumo={props.enderecoTexto ?? "Endereço, telefone e redes"}
            aberta={aberta === "endereco"}
            onAbrir={() => abrir("endereco")}
            visivel={estado.mostrarEndereco}
            onVisivel={(v) => atualizar({ mostrarEndereco: v })}
          >
            <p className="text-sm text-foreground">
              {props.enderecoTexto ?? "Nenhum endereço cadastrado ainda."}
            </p>
            <ToggleLinha
              rotulo="Mostrar telefone"
              valor={estado.mostrarTelefone}
              onChange={(v) => atualizar({ mostrarTelefone: v })}
            />
            <ToggleLinha
              rotulo="Botão do WhatsApp"
              valor={estado.mostrarWhatsapp}
              onChange={(v) => atualizar({ mostrarWhatsapp: v })}
            />
            <ToggleLinha
              rotulo="Redes sociais"
              valor={estado.mostrarRedesSociais}
              onChange={(v) => atualizar({ mostrarRedesSociais: v })}
            />
            <LinkSecao href={props.links.endereco}>Alterar endereço e telefone</LinkSecao>
          </SecaoLinha>

          <SecaoLinha
            titulo="Aparência"
            resumo="Tema, paleta e cor"
            aberta={aberta === "aparencia"}
            onAbrir={() => abrir("aparencia")}
          >
            <SecaoAparencia
              estado={estado}
              atualizar={atualizar}
              nicho={props.nicho}
              temasStatus={props.temasStatus}
              paletasStatus={props.paletasStatus}
              siteHref={siteHref}
            />
          </SecaoLinha>

          <SecaoLinha
            titulo="Endereço do site e domínio"
            resumo={`${props.dominio.slug}.${MARCA.dominio.endsWith(".invalid") ? "seudominio.com.br" : MARCA.dominio}`}
            aberta={aberta === "dominio"}
            onAbrir={() => abrir("dominio")}
            ultima
          >
            <SubdominioEditor tenantSlug={tenantSlug} empilhado />
            <div className="mt-5 border-t border-border pt-5">
              <p className="text-sm font-semibold text-foreground">Domínio próprio</p>
              <p className="mt-0.5 text-sm text-aco">
                Use um endereço como www.seunegocio.com.br.
              </p>
              <div className="mt-4">
                <AbaDominio
                  embutido
                  soSlug={props.dominio.slug}
                  temDominioProprio={props.dominio.temDominioProprio}
                  mensagemDominioBloqueado={props.dominio.mensagemBloqueio}
                  planosComDominio={props.dominio.planosComDominio}
                  capacidadeDominio={props.dominio.capacidade}
                  onAdicionarPacote={() => window.location.assign(props.dominio.pacotesUrl)}
                />
              </div>
            </div>
          </SecaoLinha>
        </div>

        {/* Prévia: ao lado no computador; tela cheia ("Ver prévia") no celular. */}
        <div
          className={cn(
            "min-w-0 flex-col lg:sticky lg:top-0 lg:flex lg:h-[calc(100dvh-15rem)] lg:min-h-[480px]",
            previaAberta
              ? "fixed inset-0 z-[70] flex bg-[var(--background)]"
              : "hidden",
          )}
        >
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-5 py-3 lg:rounded-t-[28px]">
            <p className="text-sm font-medium text-foreground">Prévia ao vivo</p>
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Tamanho da prévia"
                className="hidden rounded-full bg-[var(--trilho)] p-1 lg:inline-flex"
              >
                {(
                  [
                    ["computador", "Computador", Monitor],
                    ["celular", "Celular", Smartphone],
                  ] as const
                ).map(([valor, rotulo, Icone]) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={dispositivo === valor}
                    onClick={() => setDispositivo(valor)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors duration-150",
                      dispositivo === valor
                        ? "bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] text-foreground"
                        : "text-aco hover:text-foreground",
                    )}
                  >
                    <Icone className="size-4" aria-hidden />
                    {rotulo}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPreviaAberta(false)}
                className="flex size-9 items-center justify-center rounded-lg text-aco hover:text-foreground lg:hidden"
                aria-label="Fechar prévia"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </div>
          <PreviaIframe
            iframeRef={iframeRef}
            src={`${siteHref}${siteHref.includes("?") ? "&" : "?"}previa=editor`}
            dispositivo={dispositivo}
          />
        </div>
      </div>

      {/* Celular: abre a prévia em tela cheia (deixa livre o canto do chat). */}
      <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+1rem)] left-4 right-20 z-30 lg:hidden">
        <Button type="button" className="h-12 w-full" onClick={() => setPreviaAberta(true)}>
          Ver prévia
        </Button>
      </div>
    </div>
  );
}

function formDataDo(e: EstadoSite) {
  const dados = new FormData();
  dados.set("sobre", e.sobre);
  dados.set("fraseManifesto", e.fraseManifesto);
  dados.set("logoUrl", e.logo ?? "");
  dados.set("fotosHero", JSON.stringify(e.fotosHero));
  dados.set("removerFotoCapa", "false");
  dados.set("galeriaFotosPublicas", JSON.stringify(e.galeriaFotosPublicas));
  dados.set("efeitoTransicao", e.efeitoTransicao);
  dados.set("tempoTransicaoSegundos", String(e.tempoTransicaoSegundos));
  dados.set("efeitoFotoViva", e.efeitoFotoViva);
  dados.set("efeitoFotoVivaAtivo", String(e.efeitoFotoVivaAtivo));
  dados.set("temaSlug", e.temaSlug);
  dados.set("paletaSlug", e.paletaSlug);
  dados.set("corAccent", e.corAccent ?? "");
  if (e.temaSlug === "classico") dados.set("baseClara", String(e.baseClara));
  for (const campo of [
    "mostrarServicos",
    "mostrarProfissionais",
    "mostrarAvaliacoes",
    "mostrarEndereco",
    "mostrarTelefone",
    "mostrarWhatsapp",
    "mostrarRedesSociais",
    "mostrarProdutos",
    "mostrarPlanos",
  ] as const) {
    dados.set(campo, String(e[campo]));
  }
  return dados;
}

function StatusSalvo({ status, onTentar }: { status: StatusSalvar; onTentar: () => void }) {
  if (status === "erro") {
    return (
      <button
        type="button"
        onClick={onTentar}
        className="text-sm font-medium text-error underline-offset-4 hover:underline"
      >
        Não salvou. Tentar de novo
      </button>
    );
  }
  return (
    <span className="text-sm text-aco" role="status" aria-live="polite">
      {status === "salvo" ? "Salvo" : "Salvando…"}
    </span>
  );
}

function PreviaIframe({
  iframeRef,
  src,
  dispositivo,
}: {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  src: string;
  dispositivo: "computador" | "celular";
}) {
  const caixaRef = useRef<HTMLDivElement>(null);
  const [tamanho, setTamanho] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const caixa = caixaRef.current;
    if (!caixa) return;
    const observar = new ResizeObserver(([entrada]) =>
      setTamanho({ w: entrada.contentRect.width, h: entrada.contentRect.height }),
    );
    observar.observe(caixa);
    return () => observar.disconnect();
  }, []);

  // Computador: a página em 1280px, reduzida pra caber. Celular: 390px reais.
  const computador = dispositivo === "computador" && tamanho.w >= 600;
  const escala = computador ? tamanho.w / LARGURA_PREVIA_COMPUTADOR : 1;

  return (
    <div
      ref={caixaRef}
      className="relative min-h-0 flex-1 overflow-hidden bg-[color-mix(in_srgb,var(--foreground)_6%,var(--background))] lg:rounded-b-[28px]"
    >
      <iframe
        ref={iframeRef}
        title="Prévia do site"
        src={src}
        className={cn(
          "absolute border-0 bg-white",
          computador ? "left-0 top-0 origin-top-left" : "left-1/2 top-0 h-full -translate-x-1/2",
        )}
        style={
          computador
            ? {
                width: LARGURA_PREVIA_COMPUTADOR,
                height: tamanho.h / escala,
                transform: `scale(${escala})`,
              }
            : { width: Math.min(390, tamanho.w || 390) }
        }
      />
    </div>
  );
}

function SecaoLinha({
  titulo,
  resumo,
  aberta,
  onAbrir,
  visivel,
  onVisivel,
  ultima = false,
  children,
}: {
  titulo: string;
  resumo: string;
  aberta: boolean;
  onAbrir: () => void;
  visivel?: boolean;
  onVisivel?: (v: boolean) => void;
  ultima?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={cn(!ultima && "border-b border-border")}>
      <div
        className={cn(
          "flex items-center gap-3 px-4 transition-colors duration-150",
          aberta
            ? "bg-[color-mix(in_srgb,var(--foreground)_4%,transparent)]"
            : "hover:bg-[color-mix(in_srgb,var(--foreground)_3%,transparent)]",
        )}
      >
        <button
          type="button"
          onClick={onAbrir}
          aria-expanded={aberta}
          className="flex min-w-0 flex-1 items-center gap-3 py-3.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-foreground">{titulo}</span>
            <span className="block truncate text-xs text-aco">
              {visivel === false ? "Oculto no site" : resumo}
            </span>
          </span>
          <ChevronDown
            className={cn("size-4 shrink-0 text-aco transition-transform", aberta && "rotate-180")}
            aria-hidden
          />
        </button>
        {onVisivel ? (
          <Switch
            checked={Boolean(visivel)}
            onCheckedChange={onVisivel}
            aria-label={visivel ? `Ocultar ${titulo} no site` : `Mostrar ${titulo} no site`}
          />
        ) : null}
      </div>
      {aberta ? <div className="space-y-4 px-4 pb-5 pt-3">{children}</div> : null}
    </section>
  );
}

function ToggleLinha({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-foreground">
      {rotulo}
      <Switch checked={valor} onCheckedChange={onChange} />
    </label>
  );
}

function LinkSecao({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-block text-sm font-medium text-foreground underline-offset-4 hover:underline"
    >
      {children} →
    </Link>
  );
}

function Campo({
  id,
  rotulo,
  children,
  ajuda,
}: {
  id: string;
  rotulo: string;
  children: ReactNode;
  ajuda?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-foreground">
        {rotulo}
      </label>
      {children}
      {ajuda ? <p className="mt-1 text-xs text-aco">{ajuda}</p> : null}
    </div>
  );
}

const CAMPO_CLASSE =
  "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-[15px] text-foreground placeholder:text-aco";

function SecaoTopo({
  tenantSlug,
  estado,
  atualizar,
  frasePadrao,
  fotosExemplo,
  negocioNome,
  fotosMiniatura,
}: {
  tenantSlug: string;
  estado: EstadoSite;
  atualizar: (p: Partial<EstadoSite>) => void;
  frasePadrao: string;
  fotosExemplo: string[];
  negocioNome: string;
  fotosMiniatura: string[];
}) {
  const [abaEscolhida, setAba] = useState<"suas" | "exemplo">(
    estado.fotosHero.some(ehFotoEnviada) || estado.fotosHero.length === 0 ? "suas" : "exemplo",
  );
  const quintal = estado.temaSlug === "quintal";
  // No Quintal a arte do modelo é foto da capa como as outras: troca, tira e muda de lugar.
  const daCapa = quintal && estado.fotosHero.length === 0 ? ARTE_QUINTAL.slice(0, 7) : estado.fotosHero;
  const fotosEnviadas = daCapa.filter((f) => ehFotoEnviada(f) || (quintal && ehArteDoModelo(f)));
  const exemplos = quintal ? [...ARTE_QUINTAL, ...fotosExemplo] : fotosExemplo;
  const aba = exemplos.length === 0 ? "suas" : abaEscolhida;
  const ondeVai = quintal
    ? "1 e 2 ficam no topo, 3 a 5 nos cartões, 6 no Sobre e 7 no rodapé. Envie PNG sem fundo para o bicho sair recortado. Foto comum em primeiro lugar vira a foto do topo."
    : estado.temaSlug === "atelie"
      ? "1 fica no topo, 2 ao lado dos serviços, 3 no Sobre, 4 e 5 nas fotos menores."
      : estado.temaSlug === "patinhas"
        ? "Os bichos já vêm prontos. Envie PNG sem fundo para trocar: a 1ª foto fica no meio do topo, as próximas completam a fila e depois descem a página. A primeira foto com fundo vai no Sobre."
        : estado.temaSlug === "nude-natural"
          ? "As fotos já vêm prontas. As suas trocam na ordem: as três primeiras ficam no topo (a 1ª no meio) e a 4ª no Sobre. PNG sem fundo sai recortado; foto comum preenche a forma."
          : temArteDoModelo(estado.temaSlug)
            ? "As fotos já vêm prontas. As suas trocam na ordem: 1 no topo, 2 no Sobre e 3 nos planos. PNG sem fundo sai recortado; foto comum preenche a forma."
            : null;
  const cheia = daCapa.length >= MAX_FOTOS_CAPA;
  // O recorte acompanha o lugar da foto: círculo no Quintal, arco em pé no Ateliê.
  const proporcaoCapa = quintal || estado.temaSlug === "patinhas" ? 1 : temArteDoModelo(estado.temaSlug) ? 4 / 5 : estado.temaSlug === "atelie" ? (daCapa.length < 3 ? 4 / 5 : 4 / 3) : 16 / 9;

  function alternarFoto(url: string) {
    atualizar({
      fotosHero: daCapa.includes(url) ? daCapa.filter((f) => f !== url) : cheia ? daCapa : [...daCapa, url],
    });
  }

  return (
    <>
      <Campo id="site-nome" rotulo="Nome">
        <input
          id="site-nome"
          className={CAMPO_CLASSE}
          value={estado.nome}
          maxLength={80}
          onChange={(e) => atualizar({ nome: e.target.value })}
        />
      </Campo>
      <Campo id="site-frase" rotulo="Frase de destaque">
        <input
          id="site-frase"
          className={CAMPO_CLASSE}
          value={estado.fraseManifesto}
          maxLength={120}
          placeholder={frasePadrao}
          onChange={(e) => atualizar({ fraseManifesto: e.target.value })}
        />
      </Campo>
      <Campo id="site-sobre" rotulo="Sobre">
        <textarea
          id="site-sobre"
          className={cn(CAMPO_CLASSE, "min-h-24 resize-y")}
          value={estado.sobre}
          onChange={(e) => atualizar({ sobre: e.target.value })}
        />
      </Campo>

      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">Logo</p>
        <div className="flex items-center gap-3">
          {estado.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={estado.logo}
              alt="Logo"
              className="size-16 shrink-0 rounded-lg border border-border object-contain"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <FotoUpload
              tenantSlug={tenantSlug}
              tipo="logo"
              proporcao={1}
              rotulo={estado.logo ? "Trocar logo" : "Enviar logo"}
              compacto
              onEnviada={(url) => atualizar({ logo: url })}
            />
          </div>
          {estado.logo ? (
            <button
              type="button"
              onClick={() => atualizar({ logo: null })}
              className="shrink-0 text-sm text-aco hover:text-foreground"
            >
              Remover
            </button>
          ) : null}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">Foto de capa</p>
        {exemplos.length === 0 ? null : (
        <div role="tablist" aria-label="Fotos de capa" className="painel-abas mb-3">
          <button
            type="button"
            role="tab"
            aria-selected={aba === "suas"}
            className="painel-aba"
            onClick={() => setAba("suas")}
          >
            Suas fotos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === "exemplo"}
            className="painel-aba"
            onClick={() => setAba("exemplo")}
          >
            Fotos de exemplo
          </button>
        </div>
        )}
        {aba === "suas" ? (
          <div className="space-y-3">
            {fotosEnviadas.length > 0 ? (
              <ListaFotos
                fotos={fotosEnviadas}
                onRemover={(url) =>
                  atualizar({ fotosHero: fotosEnviadas.filter((f) => f !== url) })
                }
                onAntes={ondeVai ? (i) => {
                  const nova = [...fotosEnviadas];
                  [nova[i - 1], nova[i]] = [nova[i], nova[i - 1]];
                  atualizar({ fotosHero: nova });
                } : undefined}
              />
            ) : null}
            {ondeVai ? <p className="text-xs text-aco">{ondeVai}</p> : null}
            {cheia ? (
              <p className="text-xs text-aco">Limite de {MAX_FOTOS_CAPA} fotos na capa.</p>
            ) : (
              <FotoUpload
                tenantSlug={tenantSlug}
                proporcao={proporcaoCapa}
                rotulo={fotosEnviadas.length > 0 ? "Adicionar outra foto" : "Enviar foto de capa"}
                // Foto própria tira as de exemplo da capa (a enviada vira a capa).
                onEnviada={(url) => atualizar({ fotosHero: quintal ? [url, ...fotosEnviadas] : [...fotosEnviadas, url] })}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-aco">
              Coloque uma foto {negocioNome}. As de exemplo servem só até lá.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {exemplos.map((url) => {
                const marcada = daCapa.includes(url);
                return (
                  <button
                    key={url}
                    type="button"
                    aria-pressed={marcada}
                    onClick={() => alternarFoto(url)}
                    className={cn(
                      "relative aspect-video overflow-hidden rounded-md border",
                      marcada
                        ? "border-[var(--accent)] ring-2 ring-[var(--accent)]"
                        : "border-border",
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className={cn("size-full", ehRecorte(url) ? "object-contain" : "object-cover")} />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Nos modelos em que cada foto tem um lugar fixo a capa não troca de foto. */}
      {ondeVai ? null : (
      <div className="border-t border-border pt-4">
        <p className="text-sm font-semibold text-foreground">Movimento da capa</p>
        <p className="mt-0.5 text-xs text-aco">Troca entre as fotos da capa.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {EFEITO_TRANSICAO_OPTIONS.map((opcao) => (
            <EfeitoMiniatura
              key={opcao.slug}
              rotulo={ROTULO_CURTO[opcao.slug] ?? opcao.label}
              fotos={fotosMiniatura}
              efeitoTransicao={opcao.slug}
              efeitoFotoViva={estado.efeitoFotoViva}
              fotoVivaAtiva={false}
              selecionado={estado.efeitoTransicao === opcao.slug}
              recomendado={opcao.slug === TRANSICAO_RECOMENDADA}
              onEscolher={() => atualizar({ efeitoTransicao: opcao.slug })}
            />
          ))}
        </div>
        <label className="mt-4 block text-sm text-foreground">
          Troca a cada {estado.tempoTransicaoSegundos} segundos
          <input
            type="range"
            min={MIN_TEMPO_TRANSICAO_SEGUNDOS}
            max={MAX_TEMPO_TRANSICAO_SEGUNDOS}
            value={estado.tempoTransicaoSegundos}
            onChange={(e) => atualizar({ tempoTransicaoSegundos: Number(e.target.value) })}
            className="mt-2 w-full accent-[var(--accent)]"
          />
        </label>

        <div className="mt-4">
          <ToggleLinha
            rotulo="Foto viva (movimento suave na foto)"
            valor={estado.efeitoFotoVivaAtivo}
            onChange={(v) => atualizar({ efeitoFotoVivaAtivo: v })}
          />
        </div>
        {estado.efeitoFotoVivaAtivo ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {EFEITO_FOTO_VIVA_OPTIONS.map((opcao) => (
              <EfeitoMiniatura
                key={opcao.slug}
                rotulo={ROTULO_CURTO[opcao.slug] ?? opcao.label}
                fotos={fotosMiniatura.slice(0, 1)}
                efeitoTransicao={estado.efeitoTransicao}
                efeitoFotoViva={opcao.slug}
                fotoVivaAtiva
                selecionado={estado.efeitoFotoViva === opcao.slug}
                recomendado={opcao.slug === FOTO_VIVA_RECOMENDADA}
                onEscolher={() => atualizar({ efeitoFotoViva: opcao.slug })}
              />
            ))}
          </div>
        ) : null}
      </div>
      )}
    </>
  );
}

function ListaFotos({ fotos, onRemover, onAntes }: {
  fotos: string[];
  onRemover: (url: string) => void;
  /** Quando a ordem importa no modelo: número em cada foto e botão de trocar com a anterior. */
  onAntes?: (indice: number) => void;
}) {
  return (
    <ul className="grid grid-cols-3 gap-2">
      {fotos.map((url, i) => (
        <li key={url} className="group relative aspect-square overflow-hidden rounded-md border border-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className={cn("size-full", ehRecorte(url) ? "object-contain" : "object-cover")} />
          {onAntes ? (
            <button
              type="button"
              disabled={i === 0}
              onClick={() => onAntes(i)}
              aria-label={i === 0 ? "Foto 1" : `Passar a foto ${i + 1} para a posição ${i}`}
              className="absolute bottom-1 left-1 flex h-6 items-center gap-1 rounded-full bg-black/70 px-2 text-xs font-medium text-white"
            >
              {i > 0 ? <span aria-hidden>←</span> : null}
              {i + 1}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onRemover(url)}
            aria-label="Remover foto"
            className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/70 text-white"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

function SecaoTrabalho({
  tenantSlug,
  estado,
  atualizar,
}: {
  tenantSlug: string;
  estado: EstadoSite;
  atualizar: (p: Partial<EstadoSite>) => void;
}) {
  const fotos = estado.galeriaFotosPublicas.filter(ehFotoEnviada);
  const upload = (
    <FotoUpload
      tenantSlug={tenantSlug}
      proporcao={1}
      rotulo={fotos.length > 0 ? "Adicionar foto" : "Enviar a primeira foto"}
      compacto={fotos.length > 0}
      onEnviada={(url) => atualizar({ galeriaFotosPublicas: [...fotos, url] })}
    />
  );
  if (fotos.length === 0) {
    return (
      <>
        <EmptyState
          icone={<Images />}
          titulo="Mostre seus trabalhos"
          texto="Sem fotos, essa parte não aparece no site."
          className="py-4"
        />
        {upload}
      </>
    );
  }
  return (
    <>
      <ListaFotos
        fotos={fotos}
        onRemover={(url) =>
          atualizar({ galeriaFotosPublicas: fotos.filter((f) => f !== url) })
        }
      />
      {upload}
    </>
  );
}

function SecaoAparencia({
  estado,
  atualizar,
  nicho,
  temasStatus,
  paletasStatus,
  siteHref,
}: {
  estado: EstadoSite;
  atualizar: (p: Partial<EstadoSite>) => void;
  nicho: string | null;
  temasStatus: AparenciaItemStatus[];
  paletasStatus: AparenciaItemStatus[];
  siteHref: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  // Os campos de aparência guardam a escolha em inputs ocultos: lê depois do render.
  function ler() {
    setTimeout(() => {
      const form = formRef.current;
      if (!form) return;
      const dados = new FormData(form);
      const temaSlug = (dados.get("temaSlug")?.toString() || estado.temaSlug) as TemaSlug;
      const parcial: Partial<EstadoSite> = {
        temaSlug,
        paletaSlug: (dados.get("paletaSlug")?.toString() || estado.paletaSlug) as PaletaSlug,
        corAccent: dados.get("corAccent")?.toString() || null,
      };
      if (dados.has("baseClara")) parcial.baseClara = dados.get("baseClara") === "true";
      const mudou = (Object.keys(parcial) as (keyof EstadoSite)[]).some(
        (campo) => parcial[campo] !== estado[campo],
      );
      if (mudou) atualizar(parcial);
    }, 0);
  }

  return (
    <form
      ref={formRef}
      onSubmit={(e) => e.preventDefault()}
      onInput={ler}
      onClickCapture={ler}
    >
      <AparenciaPublicaFields
        temaSlug={estado.temaSlug}
        paletaSlug={estado.paletaSlug}
        corAccent={estado.corAccent}
        temasStatus={temasStatus}
        paletasStatus={paletasStatus}
        nicho={nicho}
        paletaClassico={estado.paletaSlug as unknown as ClassicoPaletaSlug}
        baseClara={estado.baseClara}
        previewHref={siteHref}
        semPrevia
        onChange={ler}
      />
    </form>
  );
}
