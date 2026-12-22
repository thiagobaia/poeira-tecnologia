"use client";

import { PageHeader } from "@/components/ui/page-header";
import { CountedFilterChips } from "@/components/ui/counted-filter-chips";
import { PremiumCard, PremiumPageCard } from "@/components/ui/premium-card";
import { cn } from "@/lib/cn";
import { formatarData, formatarMoeda } from "@/lib/format";
import {
  MSG_PACOTES_BLOQUEADOS,
  type MotivoPacotesBloqueados,
} from "@/lib/pacotes-elegibilidade-ui";
import { calcularValorProporcionalPacote } from "@/lib/pacotes-proporcional";
import {
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Globe,
  Lock,
  type LucideIcon,
  Minus,
  Palette,
  Paintbrush,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

export type TipoPacoteVitrine = "TEMAS" | "PALETAS" | "UNIDADES" | "DOMINIO";

export type PacoteVitrineItem = {
  id: string;
  nome: string;
  descricao: string | null;
  tipo: TipoPacoteVitrine;
  preco: number;
  inclusoNoPlano: boolean;
  /** TEMAS/PALETAS já ativos — some na seção "Meus pacotes", não na vitrine. */
  jaPossui: boolean;
  conteudoResumo: string | null;
  /** Unidades extras concedidas por 1× quantidade (só UNIDADES). */
  unidadesPorPacote?: number;
};

export type MeuPacoteItem = {
  accountPacoteId: string;
  pacoteId: string;
  nome: string;
  descricao: string | null;
  tipo: TipoPacoteVitrine;
  precoUnitario: number;
  precoMensal: number;
  quantidade: number;
  /** Unidades com cancelamento parcial agendado (ainda com acesso). */
  quantidadeCancelamentoAgendada: number | null;
  ativoDesde: string;
  cancelamentoAgendadoEm: string | null;
};

export type CapacidadeDominioVitrine = {
  dominiosUsados: number;
  dominiosDisponiveis: number;
  tetoCompra: number;
};

export type CapacidadeUnidadesVitrine = {
  usadas: number;
  teto: number;
  disponiveis: number;
};

export type PacotesElegibilidadeUi = {
  elegivel: boolean;
  motivo: MotivoPacotesBloqueados | null;
};

const TIPO_ORDEM: TipoPacoteVitrine[] = [
  "TEMAS",
  "PALETAS",
  "UNIDADES",
  "DOMINIO",
];

const TIPO_LABELS: Record<TipoPacoteVitrine, string> = {
  TEMAS: "Temas",
  PALETAS: "Paletas",
  UNIDADES: "Unidades extras",
  DOMINIO: "Domínio próprio",
};

const TIPO_ICONE: Record<TipoPacoteVitrine, LucideIcon> = {
  TEMAS: Palette,
  PALETAS: Paintbrush,
  UNIDADES: Building2,
  DOMINIO: Globe,
};

/** Textos simples pra leigo — o que o pacote FAZ. */
const TIPO_DESCRICAO_DIDATICA: Record<TipoPacoteVitrine, string> = {
  TEMAS:
    "Libere todos os temas premium da Poeira Tecnologia para deixar seu negócio com a sua cara.",
  PALETAS:
    "Escolha cores extras e combine a aparência do site com a identidade do seu negócio.",
  UNIDADES:
    "Expanda a capacidade do seu negócio com unidades adicionais (filiais, salas ou pontos).",
  DOMINIO:
    "Use o endereço próprio do seu negócio (ex.: www.seunegocio.com.br) em vez do subdomínio Poeira Tecnologia.",
};

type FiltroPacote = "TODOS" | TipoPacoteVitrine;

type CartItem = {
  pacoteId: string;
  quantidade: number;
};

type ModalCancelarState = {
  pacote: MeuPacoteItem;
  quantidade: number;
};

type AbaPacotesProps = {
  pacotes: PacoteVitrineItem[];
  meusPacotes?: MeuPacoteItem[];
  nomePlano?: string;
  precoPlano?: number;
  valorMensalAtual: number;
  /** ISO da próxima renovação — usado no proporcional da vitrine. */
  dataRenovacao?: string | null;
  capacidadeDominio: CapacidadeDominioVitrine;
  capacidadeUnidades: CapacidadeUnidadesVitrine;
  filtroInicial?: TipoPacoteVitrine | null;
  onIrParaSuporte?: () => void;
  onIrParaPlano?: () => void;
  elegibilidade: PacotesElegibilidadeUi;
};

function descricaoDidatica(tipo: TipoPacoteVitrine, fallback?: string | null) {
  const base = TIPO_DESCRICAO_DIDATICA[tipo];
  const extra = fallback?.trim();
  if (!extra || extra === base) return base;
  // Prefere a didática fixa; se o admin cadastrou algo diferente e útil, mostra ela.
  if (extra.length >= 20) return extra;
  return base;
}

function labelMeuPacote(p: MeuPacoteItem, qtdEfetiva?: number) {
  const qtd = qtdEfetiva ?? p.quantidade;
  if (qtd <= 1) return p.nome;
  return `${p.nome} ×${qtd}`;
}

function dataBr(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return formatarData(d);
}

function unidadesCobraveis(p: MeuPacoteItem) {
  if (p.cancelamentoAgendadoEm) return 0;
  const cancelando = Math.max(0, p.quantidadeCancelamentoAgendada ?? 0);
  return Math.max(0, p.quantidade - cancelando);
}

function PacoteIcone({
  tipo,
  className,
}: {
  tipo: TipoPacoteVitrine;
  className?: string;
}) {
  const Icone = TIPO_ICONE[tipo];
  return (
    <div
      className={cn(
        "flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--accent-servicos)_16%,transparent)] text-[var(--accent-servicos)]",
        className,
      )}
      aria-hidden
    >
      <Icone className="h-7 w-7" strokeWidth={1.75} />
    </div>
  );
}

function StatusBadge({
  agendado,
  parcial,
}: {
  agendado: boolean;
  parcial: boolean;
}) {
  if (agendado) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-[15px] font-semibold text-amber-700 dark:text-amber-400">
        <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
        Cancelamento agendado
      </span>
    );
  }
  if (parcial) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-[15px] font-semibold text-amber-700 dark:text-amber-400">
        <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
        Cancelamento parcial
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[15px] font-semibold text-emerald-700 dark:text-emerald-400">
      <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden />
      Ativo
    </span>
  );
}

function ctaBloqueioPacotes(
  motivo: MotivoPacotesBloqueados,
  onIrParaPlano?: () => void,
) {
  if (motivo === "pagamento_em_confirmacao") {
    return (
      <button
        type="button"
        onClick={onIrParaPlano}
        className="rounded-xl bg-[var(--luz-servico)] px-6 py-3 text-[15px] font-semibold text-white transition hover:opacity-90"
      >
        Ver meu plano
      </button>
    );
  }

  const label =
    motivo === "vencida"
      ? "Regularizar assinatura"
      : motivo === "trial"
        ? "Ver planos"
        : "Escolher novo plano";

  return (
    <Link
      href="/precos"
      className="rounded-xl bg-[var(--luz-servico)] px-6 py-3 text-[15px] font-semibold text-white transition hover:opacity-90"
    >
      {label}
    </Link>
  );
}

export function AbaPacotes({
  pacotes,
  meusPacotes = [],
  nomePlano = "Plano",
  precoPlano = 0,
  valorMensalAtual,
  dataRenovacao = null,
  capacidadeDominio,
  capacidadeUnidades,
  filtroInicial = null,
  onIrParaSuporte,
  onIrParaPlano,
  elegibilidade,
}: AbaPacotesProps) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<FiltroPacote>(filtroInicial ?? "TODOS");
  const [carrinho, setCarrinho] = useState<CartItem[]>([]);
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [qtdCard, setQtdCard] = useState<Record<string, number>>({});
  const [processando, setProcessando] = useState(false);
  const [portalPronto, setPortalPronto] = useState(false);
  const [cancelandoId, setCancelandoId] = useState<string | null>(null);
  const [revertendoId, setRevertendoId] = useState<string | null>(null);
  const [modalCancelar, setModalCancelar] = useState<ModalCancelarState | null>(
    null,
  );
  const [gerenciarAberto, setGerenciarAberto] = useState<Record<string, boolean>>(
    {},
  );
  const [qtdCancelarUi, setQtdCancelarUi] = useState<Record<string, number>>({});
  const compraLiberada = elegibilidade.elegivel;
  const temMeusPacotes = meusPacotes.length > 0;

  /** Vitrine: sem TEMAS/PALETAS já adquiridos (ficam em "Meus pacotes"). */
  const pacotesDisponiveis = useMemo(
    () => pacotes.filter((p) => !p.jaPossui),
    [pacotes],
  );

  const totalPacotesRecorrentes = useMemo(
    () =>
      meusPacotes.reduce((soma, p) => {
        const qtd = unidadesCobraveis(p);
        return soma + p.precoUnitario * qtd;
      }, 0),
    [meusPacotes],
  );

  const linhasResumoProxima = useMemo(
    () =>
      meusPacotes
        .map((p) => {
          const qtd = unidadesCobraveis(p);
          if (qtd <= 0) return null;
          return { ...p, quantidadeCobravel: qtd, precoCobravel: p.precoUnitario * qtd };
        })
        .filter(
          (
            p,
          ): p is MeuPacoteItem & {
            quantidadeCobravel: number;
            precoCobravel: number;
          } => p != null,
        ),
    [meusPacotes],
  );

  const totalProximaCobranca = precoPlano + totalPacotesRecorrentes;
  const dataRenovacaoLabel = dataBr(dataRenovacao);

  const proporcionalAgora = useMemo(() => {
    const agora = new Date();
    return (precoMensal: number, quantidade = 1) =>
      calcularValorProporcionalPacote(
        precoMensal * quantidade,
        agora,
        dataRenovacao,
      );
  }, [dataRenovacao]);

  useEffect(() => {
    setPortalPronto(true);
  }, []);

  const prevCarrinhoLen = useRef(carrinho.length);
  useEffect(() => {
    // Só recolhe sozinho ao esvaziar (remover o último item), não ao abrir vazio.
    if (prevCarrinhoLen.current > 0 && carrinho.length === 0) {
      setDrawerAberto(false);
    }
    prevCarrinhoLen.current = carrinho.length;
  }, [carrinho.length]);

  useEffect(() => {
    if (!drawerAberto) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerAberto(false);
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerAberto]);

  const pacotePorId = useMemo(() => {
    const map = new Map<string, PacoteVitrineItem>();
    for (const p of pacotes) map.set(p.id, p);
    return map;
  }, [pacotes]);

  const chips = useMemo(() => {
    const contagem = new Map<TipoPacoteVitrine, number>();
    for (const p of pacotesDisponiveis) {
      contagem.set(p.tipo, (contagem.get(p.tipo) ?? 0) + 1);
    }
    return [
      {
        value: "TODOS" as const,
        label: "Todos",
        count: pacotesDisponiveis.length,
      },
      ...TIPO_ORDEM.map((tipo) => ({
        value: tipo,
        label: TIPO_LABELS[tipo],
        count: contagem.get(tipo) ?? 0,
      })),
    ];
  }, [pacotesDisponiveis]);

  const pacotesVisiveis = useMemo(() => {
    const lista =
      filtro === "TODOS"
        ? pacotesDisponiveis
        : pacotesDisponiveis.filter((p) => p.tipo === filtro);
    return [...lista].sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }),
    );
  }, [pacotesDisponiveis, filtro]);

  function qtdCancelarPadrao(pacote: MeuPacoteItem) {
    const max = unidadesCobraveis(pacote);
    return Math.min(Math.max(1, qtdCancelarUi[pacote.accountPacoteId] ?? 1), max || 1);
  }

  function abrirModalCancelar(pacote: MeuPacoteItem, quantidade: number) {
    const max = unidadesCobraveis(pacote);
    if (max <= 0) return;
    setModalCancelar({
      pacote,
      quantidade: Math.min(Math.max(1, quantidade), max),
    });
  }

  async function confirmarCancelarPacote() {
    if (!modalCancelar || cancelandoId) return;
    const alvo = modalCancelar.pacote;
    const qtd = modalCancelar.quantidade;
    setCancelandoId(alvo.accountPacoteId);
    try {
      const res = await fetch("/api/dashboard/pacotes/cancelar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountPacoteId: alvo.accountPacoteId,
          quantidade: qtd,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        dataRenovacao?: string | null;
        cancelamentoTotal?: boolean;
        quantidadeCancelada?: number;
        quantidadeRestante?: number;
      };
      if (!res.ok) {
        toast.error(data.error?.trim() || "Não foi possível cancelar o pacote.");
        return;
      }
      const ate = dataBr(data.dataRenovacao ?? dataRenovacao);
      if (data.cancelamentoTotal) {
        toast.success(
          ate
            ? `Pacote cancelado. Você mantém acesso até ${ate}.`
            : "Pacote cancelado. Você mantém acesso até a renovação.",
        );
      } else {
        const n = data.quantidadeCancelada ?? qtd;
        const resto = data.quantidadeRestante ?? Math.max(0, unidadesCobraveis(alvo) - qtd);
        toast.success(
          ate
            ? `${n} unidade(s) cancelada(s). Restam ${resto} ativas. Acesso às canceladas até ${ate}.`
            : `${n} unidade(s) cancelada(s). Restam ${resto} ativas até a renovação.`,
        );
      }
      setModalCancelar(null);
      setGerenciarAberto((prev) => ({
        ...prev,
        [alvo.accountPacoteId]: false,
      }));
      router.refresh();
    } catch {
      toast.error("Erro ao cancelar o pacote. Tente novamente.");
    } finally {
      setCancelandoId(null);
    }
  }

  async function reverterCancelamento(pacote: MeuPacoteItem) {
    if (revertendoId) return;
    setRevertendoId(pacote.accountPacoteId);
    try {
      const res = await fetch("/api/dashboard/pacotes/reverter-cancelamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountPacoteId: pacote.accountPacoteId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(
          data.error?.trim() || "Não foi possível reverter o cancelamento.",
        );
        return;
      }
      toast.success("Pacote reativado. Tudo volta a contar na próxima cobrança.");
      router.refresh();
    } catch {
      toast.error("Erro ao reativar o pacote. Tente novamente.");
    } finally {
      setRevertendoId(null);
    }
  }

  function unidadesNoCarrinhoExceto(excetoId?: string) {
    let total = 0;
    for (const item of carrinho) {
      if (excetoId && item.pacoteId === excetoId) continue;
      const p = pacotePorId.get(item.pacoteId);
      if (!p || p.tipo !== "UNIDADES") continue;
      total += (p.unidadesPorPacote ?? 1) * item.quantidade;
    }
    return total;
  }

  function dominiosNoCarrinhoExceto(excetoId?: string) {
    let total = 0;
    for (const item of carrinho) {
      if (excetoId && item.pacoteId === excetoId) continue;
      const p = pacotePorId.get(item.pacoteId);
      if (!p || p.tipo !== "DOMINIO") continue;
      total += item.quantidade;
    }
    return total;
  }

  /** Quantidade máxima absoluta desta linha no carrinho (respeitando tetos). */
  function maxQtdNoCarrinho(pacote: PacoteVitrineItem) {
    if (pacote.tipo === "TEMAS" || pacote.tipo === "PALETAS") return 1;
    if (pacote.tipo === "UNIDADES") {
      const por = pacote.unidadesPorPacote ?? 1;
      const usadoOutros = unidadesNoCarrinhoExceto(pacote.id);
      const resto = Math.max(0, capacidadeUnidades.disponiveis - usadoOutros);
      return Math.floor(resto / por);
    }
    if (pacote.tipo === "DOMINIO") {
      const usadoOutros = dominiosNoCarrinhoExceto(pacote.id);
      return Math.max(0, capacidadeDominio.tetoCompra - usadoOutros);
    }
    return 1;
  }

  function qtdAtualNoCarrinho(pacoteId: string) {
    return carrinho.find((i) => i.pacoteId === pacoteId)?.quantidade ?? 0;
  }

  /** Quanto ainda dá para adicionar a partir do card. */
  function maxQtdAdicionar(pacote: PacoteVitrineItem) {
    return Math.max(0, maxQtdNoCarrinho(pacote) - qtdAtualNoCarrinho(pacote.id));
  }

  function qtdNoCard(pacote: PacoteVitrineItem) {
    const max = Math.max(1, maxQtdAdicionar(pacote) || 1);
    return Math.min(qtdCard[pacote.id] ?? 1, max);
  }

  const resumo = useMemo(() => {
    let adicionarMensal = 0;
    let adicionarHoje = 0;
    let diasRestantes = 0;
    const itens: {
      pacoteId: string;
      nome: string;
      valor: number;
      valorHoje: number;
      qtd: number;
      tipo: TipoPacoteVitrine;
    }[] = [];
    for (const item of carrinho) {
      const p = pacotePorId.get(item.pacoteId);
      if (!p) continue;
      const qtd =
        p.tipo === "TEMAS" || p.tipo === "PALETAS"
          ? 1
          : Math.max(1, item.quantidade);
      const valor = p.preco * qtd;
      const prop = proporcionalAgora(p.preco, qtd);
      adicionarMensal += valor;
      adicionarHoje += prop.valorProporcional;
      diasRestantes = prop.diasRestantes;
      itens.push({
        pacoteId: p.id,
        nome: p.nome,
        valor,
        valorHoje: prop.valorProporcional,
        qtd,
        tipo: p.tipo,
      });
    }
    return {
      adicionar: adicionarMensal,
      adicionarHoje,
      diasRestantes,
      novoTotal: valorMensalAtual + adicionarMensal,
      itens,
      totalUnidades: carrinho.reduce((n, i) => n + i.quantidade, 0),
    };
  }, [carrinho, pacotePorId, valorMensalAtual, proporcionalAgora]);

  function adicionarAoCarrinho(pacote: PacoteVitrineItem) {
    if (!compraLiberada) {
      toast.error(
        MSG_PACOTES_BLOQUEADOS[
          elegibilidade.motivo ?? "cancelada_ou_sem_plano"
        ],
      );
      return;
    }
    if (pacote.inclusoNoPlano || pacote.jaPossui) return;

    if (pacote.tipo === "TEMAS" || pacote.tipo === "PALETAS") {
      if (qtdAtualNoCarrinho(pacote.id) >= 1) {
        setDrawerAberto(true);
        toast.info(`"${pacote.nome}" já está no carrinho.`);
        return;
      }
      setCarrinho((prev) => [
        ...prev,
        { pacoteId: pacote.id, quantidade: 1 },
      ]);
      setDrawerAberto(true);
      toast.success(`"${pacote.nome}" adicionado ao carrinho`);
      return;
    }

    const maxAdd = maxQtdAdicionar(pacote);
    if (maxAdd <= 0) {
      if (pacote.tipo === "UNIDADES") {
        toast.error(
          `Limite de ${capacidadeUnidades.teto} unidades extras atingido no carrinho.`,
        );
      } else {
        toast.error("Sem capacidade de domínio extra no momento.");
      }
      return;
    }

    const qtdDesejada = Math.min(qtdNoCard(pacote), maxAdd);
    const maxAbs = maxQtdNoCarrinho(pacote);
    const atual = qtdAtualNoCarrinho(pacote.id);
    const novaQtd = Math.min(maxAbs, atual + qtdDesejada);

    setCarrinho((prev) => {
      const idx = prev.findIndex((i) => i.pacoteId === pacote.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { pacoteId: pacote.id, quantidade: novaQtd };
        return next;
      }
      return [...prev, { pacoteId: pacote.id, quantidade: novaQtd }];
    });
    setDrawerAberto(true);
    toast.success(`"${pacote.nome}" adicionado ao carrinho`);
  }

  function setQtdCarrinho(pacoteId: string, quantidade: number) {
    const pacote = pacotePorId.get(pacoteId);
    if (!pacote) return;
    const max = maxQtdNoCarrinho(pacote);
    const qtd = Math.max(1, Math.min(max, quantidade));
    setCarrinho((prev) =>
      prev.map((i) =>
        i.pacoteId === pacoteId ? { ...i, quantidade: qtd } : i,
      ),
    );
  }

  function removerDoCarrinho(pacoteId: string) {
    setCarrinho((prev) => prev.filter((i) => i.pacoteId !== pacoteId));
  }

  function confirmarCarrinho() {
    if (!compraLiberada) {
      toast.error(
        MSG_PACOTES_BLOQUEADOS[
          elegibilidade.motivo ?? "cancelada_ou_sem_plano"
        ],
      );
      return;
    }
    if (processando) {
      toast.error(
        "Pedido já em processamento. Aguarde — envios repetidos podem ser recusados.",
      );
      return;
    }
    if (carrinho.length === 0) {
      toast.error("Seu carrinho está vazio — adicione um pacote.");
      return;
    }

    setProcessando(true);
    const itensQs = carrinho
      .map((i) => {
        const p = pacotePorId.get(i.pacoteId);
        const quantidade =
          p?.tipo === "TEMAS" || p?.tipo === "PALETAS" ? 1 : i.quantidade;
        return `${i.pacoteId}:${quantidade}`;
      })
      .join(",");
    router.push(`/checkout/pacote?itens=${encodeURIComponent(itensQs)}`);
  }

  function abrirOuAviso() {
    setDrawerAberto(true);
  }

  const ctaSuporte = onIrParaSuporte ? (
    <button
      type="button"
      onClick={onIrParaSuporte}
      className="text-[15px] font-medium text-[var(--luz-servico)] hover:underline"
    >
      Precisa de mais? Fale com o suporte
    </button>
  ) : (
    <a
      href="/dashboard?aba=suporte"
      className="text-[15px] font-medium text-[var(--luz-servico)] hover:underline"
    >
      Precisa de mais? Fale com o suporte
    </a>
  );

  const previewModal = useMemo(() => {
    if (!modalCancelar) return null;
    const { pacote, quantidade } = modalCancelar;
    const cobraveisAntes = unidadesCobraveis(pacote);
    const restante = Math.max(0, cobraveisAntes - quantidade);
    const cancelamentoTotal = restante <= 0;

    const linhas = [
      {
        key: "plano",
        label: `Plano [${nomePlano}]`,
        valor: precoPlano,
        tipo: null as TipoPacoteVitrine | null,
      },
      ...meusPacotes
        .map((p) => {
          let qtd = unidadesCobraveis(p);
          if (p.accountPacoteId === pacote.accountPacoteId) {
            qtd = restante;
          }
          if (qtd <= 0) return null;
          return {
            key: p.accountPacoteId,
            label: labelMeuPacote(p, qtd),
            valor: p.precoUnitario * qtd,
            tipo: p.tipo,
          };
        })
        .filter(
          (
            l,
          ): l is {
            key: string;
            label: string;
            valor: number;
            tipo: TipoPacoteVitrine;
          } => l != null,
        ),
    ];

    const total = linhas.reduce((s, l) => s + l.valor, 0);
    return { restante, cancelamentoTotal, linhas, total, quantidade };
  }, [modalCancelar, meusPacotes, nomePlano, precoPlano]);

  if (!compraLiberada) {
    const motivo = elegibilidade.motivo ?? "cancelada_ou_sem_plano";
    return (
      <PremiumPageCard context="servicos" aria-label="Pacotes adicionais">
        <PageHeader
          title="Pacotes adicionais"
          description="Some recursos à sua mensalidade. Recorrente — o valor entra na próxima cobrança."
        />
        <div className="mt-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted/40 text-muted">
            <Lock className="h-8 w-8" aria-hidden />
          </div>
          <h3 className="mt-4 font-display text-xl font-bold text-foreground">
            Pacotes indisponíveis
          </h3>
          <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">
            {MSG_PACOTES_BLOQUEADOS[motivo]}
          </p>
          <div className="mt-6 flex justify-center">
            {ctaBloqueioPacotes(motivo, onIrParaPlano)}
          </div>
        </div>
      </PremiumPageCard>
    );
  }

  const carrinhoUi =
    portalPronto &&
    createPortal(
      <div className="pacotes-carrinho" data-open={drawerAberto ? "true" : "false"}>
        {!drawerAberto ? (
          <button
            type="button"
            className="pacotes-carrinho__tab"
            onClick={abrirOuAviso}
            aria-label={
              carrinho.length > 0
                ? `Abrir carrinho com ${resumo.totalUnidades} item(ns)`
                : "Abrir carrinho"
            }
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
            {carrinho.length > 0 ? (
              <span className="pacotes-carrinho__badge">
                {resumo.totalUnidades}
              </span>
            ) : null}
          </button>
        ) : null}

        {!drawerAberto ? (
          <button
            type="button"
            className="pacotes-carrinho__fab"
            onClick={abrirOuAviso}
            aria-label={
              carrinho.length > 0
                ? `Abrir carrinho com ${resumo.totalUnidades} item(ns)`
                : "Abrir carrinho"
            }
          >
            <ShoppingCart className="h-5 w-5" aria-hidden />
            {carrinho.length > 0 ? (
              <span className="pacotes-carrinho__badge pacotes-carrinho__badge--fab">
                {resumo.totalUnidades}
              </span>
            ) : null}
          </button>
        ) : null}

        {drawerAberto ? (
          <button
            type="button"
            className="pacotes-carrinho__overlay"
            aria-label="Fechar carrinho"
            onClick={() => setDrawerAberto(false)}
          />
        ) : null}

        <aside
          className={cn(
            "pacotes-carrinho__panel",
            drawerAberto && "pacotes-carrinho__panel--open",
          )}
          role="dialog"
          aria-modal={drawerAberto}
          aria-labelledby="pacotes-carrinho-titulo"
          aria-hidden={!drawerAberto}
        >
          <header className="pacotes-carrinho__header">
            <div className="min-w-0">
              <h2
                id="pacotes-carrinho-titulo"
                className="font-display text-lg font-bold text-foreground"
              >
                Carrinho
              </h2>
              <p className="mt-0.5 text-[15px] text-muted">
                Recorrente — soma à mensalidade.
              </p>
            </div>
            <button
              type="button"
              className="pacotes-carrinho__close"
              onClick={() => setDrawerAberto(false)}
              aria-label="Recolher carrinho"
            >
              <X className="h-5 w-5 lg:hidden" aria-hidden />
              <ChevronLeft className="hidden h-5 w-5 rotate-180 lg:block" aria-hidden />
            </button>
          </header>

          <div className="pacotes-carrinho__body">
            {resumo.itens.length === 0 ? (
              <div className="pacotes-carrinho__empty">
                <ShoppingCart
                  className="mx-auto h-10 w-10 text-muted/50"
                  aria-hidden
                />
                <p className="mt-3 text-[15px] text-muted">
                  Seu carrinho está vazio — adicione um pacote.
                </p>
              </div>
            ) : (
              <ul className="pacotes-carrinho__lista">
                {resumo.itens.map((item) => {
                  const pacote = pacotePorId.get(item.pacoteId)!;
                  const max = maxQtdNoCarrinho(pacote);
                  const editavel =
                    pacote.tipo === "UNIDADES" || pacote.tipo === "DOMINIO";
                  const Icone = TIPO_ICONE[item.tipo];

                  return (
                    <li key={item.pacoteId} className="pacotes-carrinho__item">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--accent-servicos)_14%,transparent)] text-[var(--accent-servicos)]">
                            <Icone className="h-5 w-5" aria-hidden />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium uppercase tracking-widest text-muted">
                              {TIPO_LABELS[item.tipo]}
                            </p>
                            <p className="mt-1 truncate font-semibold text-foreground">
                              {item.nome}
                            </p>
                            <p className="mt-1 text-[15px] font-semibold text-foreground">
                              +{formatarMoeda(item.valor)}/mês
                            </p>
                            <p className="text-[13px] text-muted">
                              Hoje: {formatarMoeda(item.valorHoje)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="pacotes-carrinho__remove"
                          onClick={() => removerDoCarrinho(item.pacoteId)}
                          aria-label={`Remover ${item.nome}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>

                      {editavel ? (
                        <div className="mt-3 flex items-center gap-2">
                          <span className="text-[15px] text-muted">Qtd.</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="pacotes-carrinho__qty-btn"
                              onClick={() =>
                                setQtdCarrinho(item.pacoteId, item.qtd - 1)
                              }
                              disabled={item.qtd <= 1}
                              aria-label="Diminuir quantidade"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden />
                            </button>
                            <span className="w-6 text-center text-[15px] font-semibold text-foreground">
                              {item.qtd}
                            </span>
                            <button
                              type="button"
                              className="pacotes-carrinho__qty-btn"
                              onClick={() =>
                                setQtdCarrinho(item.pacoteId, item.qtd + 1)
                              }
                              disabled={item.qtd >= max}
                              aria-label="Aumentar quantidade"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden />
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <footer className="pacotes-carrinho__footer">
            <div className="space-y-1">
              <p className="text-[15px] text-muted">
                Atual: {formatarMoeda(valorMensalAtual)}/mês
              </p>
              <p className="text-lg font-bold text-foreground">
                Novo total: {formatarMoeda(resumo.novoTotal)}
                <span className="text-[15px] font-medium text-muted">/mês</span>
              </p>
              {resumo.adicionarHoje > 0 ? (
                <p className="text-[15px] font-semibold text-[var(--accent-servicos)]">
                  Hoje: {formatarMoeda(resumo.adicionarHoje)}
                  {resumo.diasRestantes > 0
                    ? ` (${resumo.diasRestantes} dias)`
                    : ""}
                </p>
              ) : null}
              {resumo.adicionar > 0 ? (
                <p className="text-[13px] text-muted">
                  +{formatarMoeda(resumo.adicionar)}/mês a partir da renovação
                </p>
              ) : null}
            </div>
            <button
              type="button"
              className="pacotes-carrinho__confirm"
              disabled={resumo.itens.length === 0 || processando}
              onClick={() => void confirmarCarrinho()}
            >
              {processando ? "Redirecionando..." : "Ir para o pagamento"}
            </button>
          </footer>
        </aside>
      </div>,
      document.body,
    );

  return (
    <>
      <PremiumPageCard context="servicos" aria-label="Pacotes adicionais">
        <PageHeader
          title="Pacotes adicionais"
          description={
            temMeusPacotes
              ? "Gerencie seus pacotes ativos e some novos recursos à mensalidade."
              : "Some recursos à sua mensalidade. Recorrente — o valor entra na próxima cobrança."
          }
        />

        {temMeusPacotes ? (
          <section
            className="mt-8 rounded-2xl border-2 border-[var(--accent-servicos)]/45 bg-[color-mix(in_srgb,var(--accent-servicos)_6%,var(--surface))] p-5 sm:p-6"
            aria-labelledby="meus-pacotes-titulo"
          >
            <h2
              id="meus-pacotes-titulo"
              className="font-display text-xl font-bold text-foreground"
            >
              Meus pacotes
            </h2>
            <p className="mt-1 text-[15px] text-muted">
              Você paga {formatarMoeda(totalPacotesRecorrentes)}/mês em pacotes
              adicionais na próxima cobrança.
            </p>

            <ul className="mt-5 space-y-4">
              {meusPacotes.map((pacote) => {
                const agendado = Boolean(pacote.cancelamentoAgendadoEm);
                const parcial =
                  !agendado &&
                  (pacote.quantidadeCancelamentoAgendada ?? 0) > 0;
                const desde = dataBr(pacote.ativoDesde);
                const cobraveis = unidadesCobraveis(pacote);
                const temQuantidade = pacote.quantidade > 1;
                const gerenciar = Boolean(
                  gerenciarAberto[pacote.accountPacoteId],
                );
                const qtdUi = qtdCancelarPadrao(pacote);
                const restanteUi = Math.max(0, cobraveis - qtdUi);
                const precoApos = pacote.precoUnitario * restanteUi;

                return (
                  <li
                    key={pacote.accountPacoteId}
                    className="rounded-2xl border border-[var(--accent-servicos)]/25 bg-[var(--surface)] p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        <PacoteIcone tipo={pacote.tipo} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 gap-y-2">
                            <h3 className="font-display text-lg font-bold text-foreground">
                              {pacote.nome}
                            </h3>
                            <StatusBadge agendado={agendado} parcial={parcial} />
                          </div>
                          <p className="mt-2 text-[15px] leading-relaxed text-muted">
                            {descricaoDidatica(pacote.tipo, pacote.descricao)}
                          </p>

                          {temQuantidade ? (
                            <p className="mt-3 text-xl font-bold text-foreground">
                              {pacote.quantidade}{" "}
                              {pacote.quantidade === 1 ? "unidade ativa" : "unidades ativas"}
                              <span className="text-[15px] font-medium text-muted">
                                {" "}
                                · {formatarMoeda(pacote.precoMensal)}/mês
                                {pacote.quantidade > 1
                                  ? ` (${formatarMoeda(pacote.precoUnitario)} cada)`
                                  : ""}
                              </span>
                            </p>
                          ) : (
                            <p className="mt-3 text-2xl font-bold text-foreground">
                              {formatarMoeda(pacote.precoMensal)}
                              <span className="text-[15px] font-medium text-muted">
                                /mês
                              </span>
                            </p>
                          )}

                          {agendado ? (
                            <p className="mt-2 text-[15px] font-medium text-amber-700 dark:text-amber-400">
                              Ativo até {dataRenovacaoLabel ?? "a renovação"}. Depois
                              some da cobrança.
                            </p>
                          ) : parcial ? (
                            <p className="mt-2 text-[15px] font-medium text-amber-700 dark:text-amber-400">
                              {pacote.quantidadeCancelamentoAgendada} unidade(s)
                              saem na renovação
                              {dataRenovacaoLabel
                                ? ` (${dataRenovacaoLabel})`
                                : ""}
                              . Restam {cobraveis} na cobrança.
                            </p>
                          ) : desde ? (
                            <p className="mt-2 text-[15px] text-muted">
                              Ativo desde {desde}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {agendado || parcial ? (
                        <button
                          type="button"
                          disabled={revertendoId === pacote.accountPacoteId}
                          onClick={() => void reverterCancelamento(pacote)}
                          className="shrink-0 rounded-xl border-2 border-[var(--luz-servico)] px-4 py-2.5 text-[15px] font-semibold text-[var(--luz-servico)] transition hover:bg-[var(--luz-servico)]/5 disabled:opacity-60"
                        >
                          {revertendoId === pacote.accountPacoteId
                            ? "Revertendo…"
                            : "Manter pacote"}
                        </button>
                      ) : !temQuantidade ? (
                        <button
                          type="button"
                          onClick={() => abrirModalCancelar(pacote, 1)}
                          className="shrink-0 rounded-xl border-2 border-[#ef4444] px-4 py-2.5 text-[15px] font-semibold text-[#ef4444] transition hover:bg-[#ef4444]/8"
                        >
                          Cancelar pacote
                        </button>
                      ) : null}
                    </div>

                    {!agendado && temQuantidade && cobraveis > 0 ? (
                      <div className="mt-4 border-t border-[var(--accent-servicos)]/15 pt-4">
                        <button
                          type="button"
                          className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-1 text-left text-[15px] font-semibold text-foreground transition hover:text-[var(--luz-servico)]"
                          aria-expanded={gerenciar}
                          onClick={() =>
                            setGerenciarAberto((prev) => ({
                              ...prev,
                              [pacote.accountPacoteId]: !gerenciar,
                            }))
                          }
                        >
                          <span>Gerenciar unidades</span>
                          <ChevronDown
                            className={cn(
                              "h-5 w-5 shrink-0 text-muted transition",
                              gerenciar && "rotate-180",
                            )}
                            aria-hidden
                          />
                        </button>

                        {gerenciar ? (
                          <div className="mt-3 rounded-xl border border-border bg-[var(--surface)]/80 p-4">
                            <p className="text-[15px] font-medium text-foreground">
                              Cancelar quantas unidades?
                            </p>
                            <div className="mt-3 flex items-center gap-3">
                              <button
                                type="button"
                                className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-foreground transition hover:border-[var(--luz-servico)] hover:text-[var(--luz-servico)] disabled:opacity-40"
                                onClick={() =>
                                  setQtdCancelarUi((prev) => ({
                                    ...prev,
                                    [pacote.accountPacoteId]: Math.max(
                                      1,
                                      qtdUi - 1,
                                    ),
                                  }))
                                }
                                disabled={qtdUi <= 1}
                                aria-label="Diminuir unidades a cancelar"
                              >
                                <Minus className="h-4 w-4" aria-hidden />
                              </button>
                              <span className="min-w-8 text-center text-xl font-bold text-foreground">
                                {qtdUi}
                              </span>
                              <button
                                type="button"
                                className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-foreground transition hover:border-[var(--luz-servico)] hover:text-[var(--luz-servico)] disabled:opacity-40"
                                onClick={() =>
                                  setQtdCancelarUi((prev) => ({
                                    ...prev,
                                    [pacote.accountPacoteId]: Math.min(
                                      cobraveis,
                                      qtdUi + 1,
                                    ),
                                  }))
                                }
                                disabled={qtdUi >= cobraveis}
                                aria-label="Aumentar unidades a cancelar"
                              >
                                <Plus className="h-4 w-4" aria-hidden />
                              </button>
                            </div>

                            <p className="mt-3 text-[15px] text-muted">
                              Após cancelar:{" "}
                              <span className="font-semibold text-foreground">
                                {restanteUi}{" "}
                                {restanteUi === 1
                                  ? "unidade restante"
                                  : "unidades restantes"}
                              </span>
                            </p>
                            <p className="mt-1 text-[15px] text-muted">
                              Novo valor:{" "}
                              <span className="font-semibold text-foreground">
                                {formatarMoeda(precoApos)}/mês
                              </span>
                            </p>

                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  abrirModalCancelar(pacote, qtdUi)
                                }
                                className="rounded-xl border-2 border-[#ef4444] px-4 py-2.5 text-[15px] font-semibold text-[#ef4444] transition hover:bg-[#ef4444]/8"
                              >
                                Cancelar {qtdUi}{" "}
                                {qtdUi === 1 ? "unidade" : "unidades"}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  abrirModalCancelar(pacote, cobraveis)
                                }
                                className="rounded-xl border border-border px-4 py-2.5 text-[15px] font-semibold text-foreground transition hover:bg-foreground/5"
                              >
                                Cancelar todas
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <div className="mt-6 border-t border-[var(--accent-servicos)]/20 pt-5">
              <p className="text-[15px] font-semibold text-foreground">
                Resumo mensal
              </p>
              <dl className="mt-3 space-y-2.5 text-[15px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-2 text-muted">
                    <CheckCircle2
                      className="h-4 w-4 text-[var(--accent-servicos)]"
                      aria-hidden
                    />
                    Plano [{nomePlano}]
                  </dt>
                  <dd className="font-medium text-foreground">
                    {formatarMoeda(precoPlano)}
                  </dd>
                </div>
                <div
                  className="border-t border-border/70"
                  role="separator"
                  aria-hidden
                />
                {linhasResumoProxima.map((p) => {
                  const Icone = TIPO_ICONE[p.tipo];
                  return (
                    <div
                      key={p.accountPacoteId}
                      className="flex items-center justify-between gap-3"
                    >
                      <dt className="flex min-w-0 items-center gap-2 text-muted">
                        <Icone
                          className="h-4 w-4 shrink-0 text-[var(--accent-servicos)]"
                          aria-hidden
                        />
                        <span className="truncate">
                          {labelMeuPacote(p, p.quantidadeCobravel)}
                        </span>
                      </dt>
                      <dd className="font-medium text-foreground">
                        {formatarMoeda(p.precoCobravel)}
                      </dd>
                    </div>
                  );
                })}
                <div className="border-t border-border pt-2">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="font-semibold text-foreground">
                      Total na próxima cobrança
                    </dt>
                    <dd className="text-lg font-bold text-[var(--accent-servicos)]">
                      {formatarMoeda(totalProximaCobranca)}
                      <span className="text-[15px] font-medium text-muted">
                        /mês
                      </span>
                    </dd>
                  </div>
                  {dataRenovacaoLabel ? (
                    <p className="mt-2 flex items-center gap-1.5 text-[15px] text-muted">
                      <Calendar className="h-4 w-4" aria-hidden />
                      Próxima cobrança: {dataRenovacaoLabel}
                    </p>
                  ) : null}
                </div>
              </dl>
            </div>
          </section>
        ) : null}

        <div className={cn(temMeusPacotes ? "mt-10" : "mt-6")}>
          {temMeusPacotes ? (
            <h2 className="font-display text-xl font-bold text-foreground">
              Pacotes disponíveis
            </h2>
          ) : null}

          <div className={cn(temMeusPacotes ? "mt-4" : "")}>
            <CountedFilterChips
              chips={chips}
              activeValue={filtro}
              onChange={setFiltro}
            />
          </div>
        </div>

        <div className="mt-8">
          {pacotesDisponiveis.length === 0 ? (
            <p className="text-[15px] text-muted">
              Nenhum pacote disponível no momento. Volte em breve ou fale com o
              suporte.
            </p>
          ) : pacotesVisiveis.length === 0 ? (
            <p className="text-[15px] text-muted">
              Nenhum pacote de{" "}
              {TIPO_LABELS[filtro as TipoPacoteVitrine].toLowerCase()} disponível
              no momento.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {pacotesVisiveis.map((pacote) => {
                const maxAdd = maxQtdAdicionar(pacote);
                const noCarrinho = carrinho.some(
                  (i) => i.pacoteId === pacote.id,
                );
                const semCapacidade =
                  (pacote.tipo === "DOMINIO" && maxAdd <= 0 && !noCarrinho) ||
                  (pacote.tipo === "UNIDADES" && maxAdd <= 0 && !noCarrinho);
                const desabilitado = pacote.inclusoNoPlano || semCapacidade;
                const esgotouUnidades =
                  pacote.tipo === "UNIDADES" && maxAdd <= 0 && !noCarrinho;
                const esgotouDominio =
                  pacote.tipo === "DOMINIO" && maxAdd <= 0 && !noCarrinho;
                const qtd = qtdNoCard(pacote);
                const max = Math.max(1, maxAdd);
                const propHoje = proporcionalAgora(pacote.preco, 1);

                return (
                  <PremiumCard
                    key={pacote.id}
                    context="servicos"
                    hoverable={!desabilitado}
                    className={cn(
                      "flex h-full min-w-0 flex-col",
                      desabilitado && "opacity-60",
                      noCarrinho && "ring-2 ring-[var(--accent-servicos)]/40",
                    )}
                  >
                    <PacoteIcone tipo={pacote.tipo} className="mb-3 h-12 w-12" />
                    <p className="text-xs font-medium uppercase tracking-widest text-muted">
                      {TIPO_LABELS[pacote.tipo]}
                    </p>
                    <h3 className="mt-2 font-display text-lg font-bold text-foreground">
                      {pacote.nome}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-muted">
                      {descricaoDidatica(pacote.tipo, pacote.descricao)}
                    </p>
                    {pacote.conteudoResumo ? (
                      <p className="mt-2 text-[13px] text-muted">
                        {pacote.conteudoResumo}
                      </p>
                    ) : null}

                    {pacote.tipo === "UNIDADES" ? (
                      <p className="mt-2 text-[13px] font-medium text-muted">
                        {capacidadeUnidades.usadas} de {capacidadeUnidades.teto}{" "}
                        unidades extras usadas
                      </p>
                    ) : null}

                    <div className="mt-auto flex flex-col pt-4">
                      <p className="text-2xl font-bold text-foreground">
                        {formatarMoeda(pacote.preco)}
                        <span className="text-[15px] font-medium text-muted">
                          /mês
                        </span>
                      </p>
                      {!desabilitado ? (
                        <p className="mt-1 text-[13px] text-muted">
                          Hoje: {formatarMoeda(propHoje.valorProporcional)}{" "}
                          (proporcional)
                        </p>
                      ) : null}

                      <div className="mt-4">
                        {pacote.inclusoNoPlano ? (
                          <p className="flex items-center gap-1.5 text-[15px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" aria-hidden />
                            Incluso no seu plano
                          </p>
                        ) : esgotouDominio || esgotouUnidades ? (
                          <div className="space-y-2">
                            <p className="text-[15px] font-semibold text-muted">
                              Limite atingido
                            </p>
                            <p className="text-[15px] text-muted">
                              {esgotouUnidades
                                ? `Você já tem o máximo de ${capacidadeUnidades.teto} unidades extras.`
                                : "Sem capacidade de domínio extra no momento."}
                            </p>
                            {ctaSuporte}
                          </div>
                        ) : (pacote.tipo === "TEMAS" ||
                            pacote.tipo === "PALETAS") &&
                          noCarrinho ? (
                          <button
                            type="button"
                            onClick={() => setDrawerAberto(true)}
                            className="w-full rounded-xl border-2 border-[var(--accent-servicos)] px-4 py-2.5 text-[15px] font-semibold text-[var(--accent-servicos)] transition hover:bg-[var(--accent-servicos)]/5"
                          >
                            Ver no carrinho
                          </button>
                        ) : (
                          <div className="space-y-3">
                            {(pacote.tipo === "UNIDADES" ||
                              pacote.tipo === "DOMINIO") &&
                            maxAdd > 0 ? (
                              <div className="flex items-center gap-3">
                                <label className="text-[15px] text-muted">
                                  Qtd.
                                </label>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground transition hover:border-[var(--luz-servico)] hover:text-[var(--luz-servico)] disabled:opacity-40"
                                    onClick={() =>
                                      setQtdCard((prev) => ({
                                        ...prev,
                                        [pacote.id]: Math.max(1, qtd - 1),
                                      }))
                                    }
                                    disabled={qtd <= 1}
                                    aria-label="Diminuir quantidade"
                                  >
                                    <Minus className="h-4 w-4" aria-hidden />
                                  </button>
                                  <span className="w-6 text-center text-[15px] font-semibold text-foreground">
                                    {qtd}
                                  </span>
                                  <button
                                    type="button"
                                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground transition hover:border-[var(--luz-servico)] hover:text-[var(--luz-servico)] disabled:opacity-40"
                                    onClick={() =>
                                      setQtdCard((prev) => ({
                                        ...prev,
                                        [pacote.id]: Math.min(max, qtd + 1),
                                      }))
                                    }
                                    disabled={qtd >= max}
                                    aria-label="Aumentar quantidade"
                                  >
                                    <Plus className="h-4 w-4" aria-hidden />
                                  </button>
                                </div>
                              </div>
                            ) : null}

                            {pacote.tipo === "UNIDADES" &&
                            maxAdd > 0 &&
                            qtd >= max ? (
                              <div>{ctaSuporte}</div>
                            ) : null}

                            {maxAdd <= 0 && noCarrinho ? (
                              <button
                                type="button"
                                onClick={() => setDrawerAberto(true)}
                                className="w-full rounded-xl border-2 border-[var(--accent-servicos)] px-4 py-2.5 text-[15px] font-semibold text-[var(--accent-servicos)] transition hover:bg-[var(--accent-servicos)]/5"
                              >
                                Ver no carrinho
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={desabilitado || maxAdd <= 0}
                                onClick={() => adicionarAoCarrinho(pacote)}
                                className="w-full rounded-xl bg-[var(--luz-servico)] px-4 py-2.5 text-[15px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                              >
                                Adicionar ao carrinho
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </PremiumCard>
                );
              })}
            </div>
          )}
        </div>
      </PremiumPageCard>

      {modalCancelar && previewModal && portalPronto
        ? createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
              <div
                className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 shadow-[var(--shadow-ds-card)]"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cancelar-pacote-titulo"
              >
                <h3
                  id="cancelar-pacote-titulo"
                  className="text-lg font-semibold text-foreground"
                >
                  {previewModal.cancelamentoTotal
                    ? `Cancelar ${
                        modalCancelar.pacote.quantidade > 1
                          ? "todas as unidades"
                          : "o pacote"
                      }?`
                    : `Cancelar ${previewModal.quantidade} ${
                        previewModal.quantidade === 1 ? "unidade" : "unidades"
                      }?`}
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">
                  {previewModal.cancelamentoTotal ? (
                    <>
                      {modalCancelar.pacote.nome} será removido na próxima
                      renovação
                      {dataRenovacaoLabel ? ` (${dataRenovacaoLabel})` : ""}.
                      Você continua com acesso até lá.
                    </>
                  ) : (
                    <>
                      Suas {previewModal.quantidade} unidade(s) serão removidas
                      na próxima renovação
                      {dataRenovacaoLabel ? ` (${dataRenovacaoLabel})` : ""}.
                      Você mantém acesso até lá. As {previewModal.restante}{" "}
                      unidade(s) restantes continuam ativas.
                    </>
                  )}
                </p>

                <div className="mt-5 rounded-xl border border-border bg-[var(--surface)] p-4">
                  <p className="text-[15px] font-semibold text-foreground">
                    Novo valor na renovação
                  </p>
                  <ul className="mt-3 space-y-2 text-[15px]">
                    {previewModal.linhas.map((linha) => {
                      const Icone = linha.tipo
                        ? TIPO_ICONE[linha.tipo]
                        : CheckCircle2;
                      return (
                        <li
                          key={linha.key}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-muted">
                            <Icone
                              className="h-4 w-4 shrink-0 text-[var(--accent-servicos)]"
                              aria-hidden
                            />
                            <span className="truncate">{linha.label}</span>
                          </span>
                          <span className="font-medium text-foreground">
                            {formatarMoeda(linha.valor)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-[15px]">
                    <span className="font-semibold text-foreground">Total</span>
                    <span className="text-lg font-bold text-[var(--accent-servicos)]">
                      {formatarMoeda(previewModal.total)}
                      <span className="text-[15px] font-medium text-muted">
                        /mês
                      </span>
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    disabled={Boolean(cancelandoId)}
                    onClick={() => setModalCancelar(null)}
                    className="rounded-xl border border-border px-4 py-2.5 text-[15px] font-semibold text-foreground transition hover:bg-foreground/5 disabled:opacity-60"
                  >
                    {previewModal.cancelamentoTotal
                      ? "Manter pacote"
                      : "Manter unidades"}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(cancelandoId)}
                    onClick={() => void confirmarCancelarPacote()}
                    className="rounded-xl bg-[#ef4444] px-4 py-2.5 text-[15px] font-semibold text-white transition hover:bg-[#dc2626] disabled:opacity-60"
                  >
                    {cancelandoId ? "Cancelando…" : "Confirmar cancelamento"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {carrinhoUi}
    </>
  );
}
