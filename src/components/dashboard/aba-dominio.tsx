"use client";

import type { CapacidadeDominioVitrine } from "@/components/dashboard/aba-pacotes";
import { PremiumPageCard } from "@/components/ui/premium-card";
import {
  normalizarDominio,
  validarDominioClient,
} from "@/lib/dominio-proprio";
import {
  DOMINIO_STATUS_META,
  NICHO_DOMINIO_META,
  labelStatusDominio,
  normalizarStatusUi,
} from "@/lib/dominio-status";
import { textoDominioIncluidoNosPlanos } from "@/lib/pacotes-elegibilidade-ui";
import {
  Check,
  ChevronDown,
  Copy,
  Dumbbell,
  ExternalLink,
  Globe,
  Loader2,
  PawPrint,
  Scissors,
  Sparkles,
  Unplug,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

type UnidadeResumo = {
  id: string;
  nome: string;
  nicho: string;
  principal: boolean;
  subdominioId: string | null;
  slug: string | null;
};

type RegistroDns = {
  tipo: string;
  nome: string;
  valor: string;
  ttl?: number;
  rotulo: string;
};

type DominioItem = {
  id: string;
  dominio: string;
  status: string;
  origem: "PLANO" | "PACOTE";
  erroMsg: string | null;
  criadoEm: string;
  conectadoEm: string | null;
  dnsVerificadoEm: string | null;
  dns: { resumo: string; codigo: string; apontaParaPlataforma: boolean } | null;
  instrucoes: { registros: RegistroDns[] };
  unidades: Array<{
    id: string;
    nome: string;
    slug: string | null;
    nicho?: string;
    vinculadoEm: string;
  }>;
};

type CapacidadeDetalhada = {
  total: number;
  usados: number;
  disponiveis: number;
  doPlano: number;
  dePacote: number;
  usadosPlano: number;
  usadosPacote: number;
  excedente: boolean;
};

type AbaDominioProps = {
  temDominioProprio: boolean;
  mensagemDominioBloqueado?: string | null;
  planosComDominio?: string[];
  capacidadeDominio: CapacidadeDominioVitrine;
  onAdicionarPacote?: () => void;
  /** Dentro do Meu Site: sem card de página e só o site deste endereço. */
  embutido?: boolean;
  soSlug?: string;
};

type GrupoSite = {
  chave: string;
  subdominioId: string | null;
  slug: string | null;
  unidades: UnidadeResumo[];
  dominio: DominioItem | null;
};

function NichoIcone({ nicho }: { nicho: string }) {
  const icone = NICHO_DOMINIO_META[nicho]?.icone;
  const cls = "h-5 w-5";
  if (icone === "dumbbell") return <Dumbbell className={cls} />;
  if (icone === "paw") return <PawPrint className={cls} />;
  if (icone === "sparkles") return <Sparkles className={cls} />;
  return <Scissors className={cls} />;
}

function formatarDataBr(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function CopiarValor({ valor }: { valor: string }) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      toast.success("Copiado");
      setTimeout(() => setCopiado(false), 1600);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  }
  return (
    <button
      type="button"
      onClick={copiar}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium text-muted hover:text-foreground"
    >
      {copiado ? (
        <Check className="h-3.5 w-3.5 text-emerald-600" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
      {copiado ? "Copiado" : "Copiar"}
    </button>
  );
}

function BadgeStatus({ status }: { status: string }) {
  const ui = normalizarStatusUi(status);
  const meta = DOMINIO_STATUS_META[ui];
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
      style={{ background: meta.bg, color: meta.cor }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.cor }} />
      {meta.label}
    </span>
  );
}

function InstrucoesDns({
  registros,
  expandidoInicial,
}: {
  registros: RegistroDns[];
  expandidoInicial: boolean;
}) {
  const [aberto, setAberto] = useState(expandidoInicial);
  const [provedor, setProvedor] = useState<string | null>(null);
  const provedores = [
    {
      id: "registrobr",
      nome: "Registro.br",
      passos: [
        "Acesse registro.br e abra a zona DNS do domínio.",
        "Adicione os registros CNAME abaixo (www e @).",
        "No apex, use ALIAS/ANAME se o painel não aceitar CNAME em @.",
        "Salve e aguarde a publicação (geralmente minutos).",
      ],
    },
    {
      id: "hostinger",
      nome: "Hostinger",
      passos: [
        "hPanel → Domínios → DNS / Zona DNS.",
        "Crie os CNAME de www e @ apontando para o hostname da Poeira Tecnologia.",
        "Se @ não aceitar CNAME, use ALIAS/ANAME para o mesmo hostname.",
        "Salve. A propagação costuma ser rápida.",
      ],
    },
    {
      id: "godaddy",
      nome: "GoDaddy",
      passos: [
        "Meus produtos → DNS.",
        "Adicione CNAME para www. No apex use ALIAS (não peça um IP).",
        "Salve as alterações.",
      ],
    },
    {
      id: "cloudflare",
      nome: "Cloudflare",
      passos: [
        "Zona do domínio → DNS → Records.",
        "Crie os CNAME com proxy desligado no início.",
        "Com o status Conectado, o proxy pode ser ligado.",
      ],
    },
    {
      id: "locaweb",
      nome: "Locaweb",
      passos: [
        "Painel → Domínios → Zona de DNS.",
        "Inclua os CNAME. Se @ não aceitar CNAME, use ALIAS/ANAME.",
        "Salve e aguarde a zona recarregar.",
      ],
    },
  ];

  return (
    <div className="rounded-2xl border border-border bg-background/60">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="text-sm font-semibold text-foreground">
          Como configurar o DNS do seu domínio
        </span>
        <ChevronDown
          className={`h-4 w-4 text-muted transition ${aberto ? "rotate-180" : ""}`}
        />
      </button>
      {aberto ? (
        <div className="space-y-4 border-t border-border px-4 py-4">
          <ol className="list-decimal space-y-1 pl-4 text-sm text-muted">
            <li>Acesse o painel do seu provedor de domínio</li>
            <li>Vá em DNS / Zona DNS / Gerenciar DNS</li>
            <li>Adicione os CNAME abaixo (nunca um endereço IP)</li>
            <li>Aguarde até 24h (normalmente leva minutos)</li>
          </ol>
          <div className="space-y-3">
            {registros.map((r) => (
              <div
                key={`${r.tipo}-${r.nome}`}
                className="rounded-xl border border-border p-3"
              >
                <p className="text-[11px] font-medium uppercase tracking-widest text-muted">
                  {r.rotulo} · {r.tipo}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted">Nome</p>
                    <p className="break-all font-mono text-sm">{r.nome}</p>
                  </div>
                  <CopiarValor valor={r.nome} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-muted">Valor</p>
                    <p className="break-all font-mono text-sm">{r.valor}</p>
                  </div>
                  <CopiarValor valor={r.valor} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">
            Se o provedor não aceitar CNAME em @, use ALIAS ou ANAME para o
            mesmo hostname. Não use registro A com IP.
          </p>
          <div className="space-y-2">
            {provedores.map((p) => (
              <div key={p.id} className="rounded-xl border border-border">
                <button
                  type="button"
                  onClick={() =>
                    setProvedor((cur) => (cur === p.id ? null : p.id))
                  }
                  className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium"
                >
                  {p.nome}
                  <ChevronDown
                    className={`h-4 w-4 ${provedor === p.id ? "rotate-180" : ""}`}
                  />
                </button>
                {provedor === p.id ? (
                  <ul className="space-y-1 border-t border-border px-4 py-3 text-sm text-muted">
                    {p.passos.map((passo) => (
                      <li key={passo}>{passo}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function agruparPorSite(
  unidades: UnidadeResumo[],
  dominios: DominioItem[],
): GrupoSite[] {
  const mapa = new Map<string, UnidadeResumo[]>();
  for (const u of unidades) {
    const chave = u.subdominioId ?? `unidade:${u.id}`;
    const arr = mapa.get(chave) ?? [];
    arr.push(u);
    mapa.set(chave, arr);
  }
  return [...mapa.entries()].map(([chave, us]) => {
    const ids = new Set(us.map((u) => u.id));
    const dominio =
      dominios.find((d) => d.unidades.some((x) => ids.has(x.id))) ?? null;
    const principal = us.find((u) => u.principal) ?? us[0];
    return {
      chave,
      subdominioId: us[0]?.subdominioId ?? null,
      slug: principal?.slug ?? us[0]?.slug ?? null,
      unidades: us,
      dominio,
    };
  });
}

/** Card de página no painel da conta; div simples dentro do Meu Site. */
function Moldura({ embutido, children }: { embutido: boolean; children: React.ReactNode }) {
  return embutido ? (
    <div aria-label="Domínio próprio">{children}</div>
  ) : (
    <PremiumPageCard context="servicos" aria-label="Domínio próprio">
      {children}
    </PremiumPageCard>
  );
}

export function AbaDominio({
  temDominioProprio,
  mensagemDominioBloqueado = null,
  planosComDominio = [],
  capacidadeDominio,
  onAdicionarPacote,
  embutido = false,
  soSlug,
}: AbaDominioProps) {
  const [dominios, setDominios] = useState<DominioItem[]>([]);
  const [capacidade, setCapacidade] = useState<CapacidadeDetalhada | null>(
    null,
  );
  const [unidades, setUnidades] = useState<UnidadeResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [painelAberto, setPainelAberto] = useState<string | null>(null);
  const [dominioInput, setDominioInput] = useState("");
  const [erroInput, setErroInput] = useState<string | null>(null);
  const [conectando, setConectando] = useState(false);
  const [verificandoId, setVerificandoId] = useState<string | null>(null);
  const [desconectando, setDesconectando] = useState(false);
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);

  const cap = capacidade ?? {
    total: capacidadeDominio.dominiosDisponiveis,
    usados: capacidadeDominio.dominiosUsados,
    disponiveis: Math.max(
      0,
      capacidadeDominio.dominiosDisponiveis - capacidadeDominio.dominiosUsados,
    ),
    doPlano: 0,
    dePacote: 0,
    usadosPlano: 0,
    usadosPacote: 0,
    excedente: false,
  };
  const temSlot = cap.disponiveis > 0;
  const bloqueioProvisorio = Boolean(mensagemDominioBloqueado?.trim());
  const textoPlanos = useMemo(
    () => textoDominioIncluidoNosPlanos(planosComDominio),
    [planosComDominio],
  );

  const grupos = useMemo(
    () => agruparPorSite(unidades, dominios),
    [unidades, dominios],
  );

  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true);
    try {
      const res = await fetch("/api/dominio-proprio/listar");
      const data = (await res.json()) as {
        dominios?: DominioItem[];
        capacidade?: CapacidadeDetalhada;
        unidades?: UnidadeResumo[];
        error?: string;
      };
      if (!res.ok) {
        if (!silencioso) toast.error(data.error ?? "Erro ao carregar.");
        return;
      }
      setDominios(data.dominios ?? []);
      setCapacidade(data.capacidade ?? null);
      setUnidades(data.unidades ?? []);
    } catch {
      if (!silencioso) toast.error("Erro ao carregar domínios.");
    } finally {
      if (!silencioso) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function validarTempoReal(valor: string) {
    const dominio = normalizarDominio(valor);
    const local = validarDominioClient(dominio);
    if (local) {
      setErroInput(local);
      return;
    }
    setErroInput(null);
    try {
      const res = await fetch(
        `/api/dominio-proprio/disponivel?dominio=${encodeURIComponent(dominio)}`,
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (data.ok === false) setErroInput(data.error ?? "Domínio indisponível.");
    } catch {
      /* ignore */
    }
  }

  async function conectar(grupo: GrupoSite) {
    const alvo = grupo.unidades.find((u) => u.principal) ?? grupo.unidades[0];
    if (!alvo) return;
    const dominio = normalizarDominio(dominioInput);
    const erro = validarDominioClient(dominio);
    if (erro) {
      setErroInput(erro);
      return;
    }
    setConectando(true);
    try {
      const res = await fetch("/api/dominio-proprio/conectar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dominio, unidadeId: alvo.id }),
      });
      const data = (await res.json()) as {
        error?: string;
        dominioCompleto?: DominioItem;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível conectar.");
        return;
      }
      toast.success("Domínio registrado. Configure o DNS.");
      setDominioInput("");
      setErroInput(null);
      await carregar(true);
    } catch {
      toast.error("Erro ao conectar domínio.");
    } finally {
      setConectando(false);
    }
  }

  async function verificar(id: string) {
    setVerificandoId(id);
    try {
      const res = await fetch("/api/dominio-proprio/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dominioCustomId: id }),
      });
      const data = (await res.json()) as DominioItem & { error?: string };
      if (!res.ok && res.status !== 429) {
        toast.error(data.error ?? "Erro ao verificar DNS.");
        return;
      }
      toast.success(labelStatusDominio(data.status));
      await carregar(true);
    } catch {
      toast.error("Erro ao verificar DNS.");
    } finally {
      setVerificandoId(null);
    }
  }

  async function desconectar(item: DominioItem) {
    setDesconectando(true);
    try {
      const res = await fetch("/api/dominio-proprio/desconectar", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dominioCustomId: item.id }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao desconectar.");
        return;
      }
      toast.success("Domínio desconectado.");
      setConfirmandoId(null);
      await carregar(true);
    } catch {
      toast.error("Erro ao desconectar.");
    } finally {
      setDesconectando(false);
    }
  }

  return (
    <Moldura embutido={embutido}>
      <div className="space-y-6">
        <div className={embutido ? "hidden" : undefined}>
          <p className="text-xs font-medium uppercase tracking-widest text-muted">
            Domínios
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
            Endereço da sua unidade
          </h2>
          <p className="mt-1 text-sm text-muted">
            {cap.usados}/{cap.total} usados
            {cap.doPlano > 0 ? ` · ${cap.doPlano} do plano` : ""}
            {cap.dePacote > 0 ? ` · ${cap.dePacote} de pacote` : ""}
          </p>
        </div>

        {bloqueioProvisorio ? (
          <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-700">
            {mensagemDominioBloqueado}
          </p>
        ) : null}

        {carregando ? (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando unidades…
          </div>
        ) : grupos.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma unidade cadastrada ainda.</p>
        ) : (
          <div
            className={
              embutido
                ? "grid grid-cols-1 gap-4"
                : "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
            }
          >
            {grupos
              .filter((grupo) => !soSlug || grupo.slug === soSlug)
              .map((grupo) => {
              const dominio = grupo.dominio;
              const statusUi = dominio
                ? normalizarStatusUi(dominio.status)
                : null;
              const aberto = painelAberto === grupo.chave;
              const nomes = grupo.unidades.map((u) => u.nome).join(" · ");
              const nicho = grupo.unidades[0]?.nicho ?? "";
              return (
                <article
                  key={grupo.chave}
                  className={`flex flex-col rounded-2xl border border-border bg-surface p-5 ${
                    aberto ? "md:col-span-2 xl:col-span-3" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F5C3F]/10 text-[#1F5C3F]">
                      <NichoIcone nicho={nicho} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{nomes}</p>
                      <p className="text-xs text-muted">
                        {NICHO_DOMINIO_META[nicho]?.label ?? nicho}
                        {grupo.unidades.length > 1
                          ? " · compartilham o mesmo endereço"
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 min-h-[72px] space-y-1">
                    {dominio ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-mono text-sm font-medium">
                            {dominio.dominio}
                          </p>
                          <BadgeStatus status={dominio.status} />
                        </div>
                        {grupo.slug ? (
                          <p className="text-xs text-muted">
                            {grupo.slug}.poeira.tech
                          </p>
                        ) : null}
                        {dominio.dns?.resumo ? (
                          <p className="text-xs text-muted">{dominio.dns.resumo}</p>
                        ) : null}
                      </>
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-muted">
                        <Globe className="h-4 w-4" />
                        {grupo.slug
                          ? `${grupo.slug}.poeira.tech`
                          : "Subdomínio Poeira Tecnologia"}
                      </p>
                    )}
                  </div>
                  <div className="mt-auto pt-4">
                    {dominio ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPainelAberto(aberto ? null : grupo.chave)
                        }
                        className="text-sm font-semibold text-[#1F5C3F]"
                      >
                        {statusUi === "PENDENTE" ||
                        statusUi === "PROPAGANDO" ||
                        statusUi === "ERRO_DNS"
                          ? aberto
                            ? "Ocultar instruções"
                            : "Ver instruções →"
                          : aberto
                            ? "Ocultar detalhes"
                            : "Gerenciar domínio →"}
                      </button>
                    ) : temSlot && temDominioProprio && !bloqueioProvisorio ? (
                      <button
                        type="button"
                        onClick={() => {
                          setDominioInput("");
                          setErroInput(null);
                          setPainelAberto(aberto ? null : grupo.chave);
                        }}
                        className="rounded-lg bg-[#1F5C3F] px-3 py-2 text-sm font-semibold text-white"
                      >
                        Vincular domínio próprio
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onAdicionarPacote}
                        className="text-sm font-medium text-muted hover:text-foreground"
                      >
                        Adquira um domínio próprio em Pacotes
                      </button>
                    )}
                  </div>

                  {aberto && !dominio ? (
                    <div className="mt-4 space-y-3 border-t border-border pt-4">
                      <p className="text-sm text-muted">
                        Este domínio vale para{" "}
                        {grupo.unidades.length > 1
                          ? "todas as unidades deste endereço"
                          : "esta unidade"}
                        .
                      </p>
                      <input
                        value={dominioInput}
                        onChange={(e) => {
                          setDominioInput(e.target.value);
                          void validarTempoReal(e.target.value);
                        }}
                        placeholder="www.minhabarbearia.com.br"
                        className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm"
                      />
                      {erroInput ? (
                        <p className="text-xs text-red-600">{erroInput}</p>
                      ) : null}
                      <button
                        type="button"
                        disabled={
                          conectando || !dominioInput.trim() || Boolean(erroInput)
                        }
                        onClick={() => conectar(grupo)}
                        className="w-full rounded-lg bg-[#1F5C3F] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {conectando ? "Conectando…" : "Conectar domínio"}
                      </button>
                    </div>
                  ) : null}

                  {aberto && dominio ? (
                    <div className="mt-4 space-y-4 border-t border-border pt-4">
                      <p className="text-xs text-muted">
                        {dominio.conectadoEm
                          ? `Conectado em ${formatarDataBr(dominio.conectadoEm)}`
                          : `Registrado em ${formatarDataBr(dominio.criadoEm)}`}
                        {dominio.dnsVerificadoEm
                          ? ` · DNS em ${formatarDataBr(dominio.dnsVerificadoEm)}`
                          : ""}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {normalizarStatusUi(dominio.status) !== "ATIVO" ? (
                          <button
                            type="button"
                            onClick={() => verificar(dominio.id)}
                            disabled={verificandoId === dominio.id}
                            className="rounded-lg bg-[#1F5C3F] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                          >
                            {verificandoId === dominio.id
                              ? "Verificando…"
                              : "Verificar DNS agora"}
                          </button>
                        ) : (
                          <a
                            href={`https://${dominio.dominio}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm"
                          >
                            Abrir site <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {confirmandoId === dominio.id ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-muted">
                              Desconectar {dominio.dominio}?
                            </span>
                            <button
                              type="button"
                              onClick={() => desconectar(dominio)}
                              disabled={desconectando}
                              className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600"
                            >
                              {desconectando ? "Desconectando…" : "Confirmar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmandoId(null)}
                              className="text-sm text-muted"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmandoId(dominio.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm text-muted"
                          >
                            <Unplug className="h-4 w-4" />
                            Desconectar
                          </button>
                        )}
                      </div>
                      <InstrucoesDns
                        registros={dominio.instrucoes?.registros ?? []}
                        expandidoInicial={
                          normalizarStatusUi(dominio.status) !== "ATIVO"
                        }
                      />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}

        {!temDominioProprio && !bloqueioProvisorio ? (
          <p className="text-sm text-muted">
            {textoPlanos.prefixo}
            <span className="font-semibold text-foreground">
              {textoPlanos.nomes.join(textoPlanos.conjuncao ?? ", ") ||
                textoPlanos.destaque}
            </span>
            {textoPlanos.sufixoAntesDestaque}
            {textoPlanos.nomes.length > 0 ? (
              <span className="font-semibold text-foreground">
                {textoPlanos.destaque}
              </span>
            ) : null}
            {textoPlanos.sufixoDepois}
          </p>
        ) : null}
      </div>
    </Moldura>
  );
}
