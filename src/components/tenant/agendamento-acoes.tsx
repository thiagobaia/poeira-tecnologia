"use client";

import { atualizarStatusAgendamento } from "@/actions/tenant/agenda";
import { concluirAtendimento } from "@/actions/tenant/atendimentos";
import { formatarMoeda } from "@/lib/format";
import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import {
  montarMensagemWhatsAppAgendamento,
  WHATSAPP_TEMPLATE_DEFAULTS,
  type WhatsAppTemplatesConfig,
} from "@/lib/whatsapp-templates";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { Switch } from "@/components/ui/switch";
import { Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

const DIA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export const FORMAS_PAGAMENTO = ["Pix", "Dinheiro", "Débito", "Crédito"] as const;
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];

/** Folha curta por cima da tela (portal: cards com transform prendem o fixed; dentro do painel pra herdar o visual). */
export function FolhaCurta({
  titulo,
  descricao,
  onClose,
  children,
  rodape,
  rotulo = "folha",
}: {
  titulo: string;
  descricao?: string;
  onClose: () => void;
  children: ReactNode;
  rodape: ReactNode;
  rotulo?: string;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[210] flex items-end justify-center sm:items-center sm:p-4" data-folha={rotulo}>
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="folha-titulo"
        className="relative z-10 config-corpo flex max-h-[92vh] w-full max-w-md flex-col rounded-t-[28px] bg-surface text-foreground sm:rounded-[28px]"
      >
        <header className="flex items-start justify-between gap-3 px-6 pt-6 sm:px-7">
          <div className="min-w-0">
            <h2 id="folha-titulo" className="text-xl font-medium tracking-[-0.03em]">
              {titulo}
            </h2>
            {descricao ? <p className="mt-1 text-[15px] text-aco">{descricao}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-aco hover:bg-[var(--trilho)]"
          >
            <X className="size-5" />
          </button>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 sm:px-7">{children}</div>
        <footer className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-1 sm:px-7">
          {rodape}
        </footer>
      </div>
    </div>,
    document.querySelector(".painel-novo") ?? document.body,
  );
}

export function PagamentoChips({
  valor,
  onChange,
}: {
  valor: FormaPagamento | "";
  onChange: (f: FormaPagamento) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Forma de pagamento">
      {FORMAS_PAGAMENTO.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={valor === f}
          onClick={() => onChange(f)}
          className="escolha justify-center !px-1"
        >
          {f}
        </button>
      ))}
    </div>
  );
}

type ProdutoLinha = { id: string; nome: string; preco: number; estoque: number };

function useProdutos(tenantSlug: string, ativo: boolean) {
  const [produtos, setProdutos] = useState<ProdutoLinha[] | null>(null);
  useEffect(() => {
    if (!ativo || produtos) return;
    let cancelado = false;
    fetch(`/api/tenant/produtos?tenant=${encodeURIComponent(tenantSlug)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelado) return;
        setProdutos(
          (data.produtos ?? [])
            .filter((p: { estoque: number }) => p.estoque > 0)
            .map((p: { id: string; nome: string; precoAtual: number; estoque: number }) => ({
              id: p.id,
              nome: p.nome,
              preco: Number(p.precoAtual),
              estoque: p.estoque,
            })),
        );
      })
      .catch(() => {
        if (!cancelado) setProdutos([]);
      });
    return () => {
      cancelado = true;
    };
  }, [tenantSlug, ativo, produtos]);
  return produtos;
}

async function venderProduto(
  tenantSlug: string,
  p: { produtoId: string; quantidade: number; preco: number },
  alvo: { agendamentoId?: string; clienteId?: string; clienteNome?: string },
  formaPagamento: string,
) {
  const r = await fetch(`/api/tenant/produtos/vendas?tenant=${encodeURIComponent(tenantSlug)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      produtoId: p.produtoId,
      quantidade: p.quantidade,
      precoUnitario: p.preco,
      agendamentoId: alvo.agendamentoId ?? null,
      clienteId: alvo.clienteId ?? null,
      clienteNome: alvo.clienteNome ?? null,
      formaPagamento,
    }),
  });
  if (!r.ok) {
    const data = await r.json().catch(() => ({}));
    throw new Error(data.error ?? "Não foi possível registrar a venda.");
  }
}

/** Lista de produtos com busca: 1 toque adiciona (de novo, soma 1). */
function ProdutosCarrinho({
  tenantSlug,
  carrinho,
  onChange,
  abertoInicial = false,
}: {
  tenantSlug: string;
  carrinho: Record<string, number>;
  onChange: (c: Record<string, number>) => void;
  abertoInicial?: boolean;
}) {
  const [aberto, setAberto] = useState(abertoInicial);
  const [busca, setBusca] = useState("");
  const produtos = useProdutos(tenantSlug, aberto || Object.keys(carrinho).length > 0);
  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return (produtos ?? []).filter((p) => !t || p.nome.toLowerCase().includes(t));
  }, [produtos, busca]);
  const noCarrinho = (produtos ?? []).filter((p) => carrinho[p.id]);

  function mudar(id: string, delta: number) {
    const atual = carrinho[id] ?? 0;
    const prox = Math.max(0, atual + delta);
    const novo = { ...carrinho };
    if (prox === 0) delete novo[id];
    else novo[id] = prox;
    onChange(novo);
  }

  return (
    <div className="space-y-2">
      {noCarrinho.map((p) => (
        <div key={p.id} className="flex items-center gap-2 text-sm">
          <span className="min-w-0 flex-1 truncate text-foreground">{p.nome}</span>
          <button type="button" aria-label={`Tirar 1 ${p.nome}`} onClick={() => mudar(p.id, -1)} className="grid size-9 place-items-center rounded-full bg-[var(--trilho)]">
            <Minus className="size-3.5" />
          </button>
          <span className="w-5 text-center tabular-nums">{carrinho[p.id]}</span>
          <button type="button" aria-label={`Mais 1 ${p.nome}`} onClick={() => mudar(p.id, 1)} className="grid size-9 place-items-center rounded-full bg-[var(--trilho)]">
            <Plus className="size-3.5" />
          </button>
          <span className="w-20 text-right tabular-nums text-aco">{formatarMoeda(p.preco * carrinho[p.id])}</span>
        </div>
      ))}
      {!aberto ? (
        <button
          type="button"
          onClick={() => setAberto(true)}
          className="btn-suave inline-flex items-center gap-2"
        >
          <Plus className="size-4" aria-hidden />
          Adicionar produto
        </button>
      ) : (
        <div>
          <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar produto" aria-label="Buscar produto" className={PANEL_INPUT_CLASS} />
          <ul className="-mx-2 mt-2 max-h-48 overflow-y-auto" aria-label="Produtos">
            {produtos === null ? (
              <li className="px-3 py-2 text-sm text-aco">Carregando…</li>
            ) : filtrados.length === 0 ? (
              <li className="px-3 py-2 text-sm text-aco">Nenhum produto com estoque.</li>
            ) : (
              filtrados.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => mudar(p.id, 1)}
                    className="linha-folha flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-[15px]"
                  >
                    <span className="min-w-0 truncate text-foreground">{p.nome}</span>
                    <span className="shrink-0 tabular-nums text-aco">{formatarMoeda(p.preco)}</span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export type ConcluirAlvo = {
  id: string;
  clienteId: string;
  clienteNome: string;
  servicoNome: string;
  valor: number;
  /** Serviço coberto pelo plano/pacote (valor 0 ou parcial). */
  coberto?: string | null;
  observacaoPet?: string;
  extras?: string[];
};

/**
 * "Concluir" e cobrar: forma de pagamento em 4 chips, produtos com 1 toque e
 * o total. A receita só é lançada aqui, já com a forma de pagamento.
 */
export function ConcluirFolha({
  tenantSlug,
  alvo,
  onClose,
  onConcluido,
  depois,
  comPacote = false,
}: {
  tenantSlug: string;
  alvo: ConcluirAlvo;
  onClose: () => void;
  onConcluido: () => void;
  /** Atalho depois de concluir (ex.: estética "Adicionar antes/depois"). */
  depois?: ReactNode;
  /** Estética: "Vender pacote" na mesma folha. */
  comPacote?: boolean;
}) {
  const [venderPacote, setVenderPacote] = useState(false);
  const [forma, setForma] = useState<FormaPagamento | "">("");
  const [carrinho, setCarrinho] = useState<Record<string, number>>({});
  const produtos = useProdutos(tenantSlug, Object.keys(carrinho).length > 0);
  const [enviando, start] = useTransition();
  const [concluido, setConcluido] = useState(false);
  const totalProdutos = (produtos ?? []).reduce((a, p) => a + p.preco * (carrinho[p.id] ?? 0), 0);
  const total = alvo.valor + totalProdutos;
  const precisaForma = total > 0;

  function concluir() {
    start(async () => {
      try {
        for (const p of produtos ?? []) {
          const qtd = carrinho[p.id];
          if (!qtd) continue;
          await venderProduto(
            tenantSlug,
            { produtoId: p.id, quantidade: qtd, preco: p.preco },
            { agendamentoId: alvo.id, clienteId: alvo.clienteId, clienteNome: alvo.clienteNome },
            forma,
          );
        }
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível vender o produto.");
        return;
      }
      const r = await concluirAtendimento(tenantSlug, alvo.id, alvo.observacaoPet, alvo.extras ?? [], {
        formaPagamento: forma || undefined,
      });
      if (!r.success) return void toast.error(r.message);
      toast.success(total > 0 ? `Concluído · ${formatarMoeda(total)} no ${forma}` : r.message);
      onConcluido();
      if (depois) setConcluido(true);
      else onClose();
    });
  }

  if (concluido && depois) {
    return (
      <FolhaCurta
        titulo="Atendimento concluído"
        descricao={`${alvo.clienteNome} · ${alvo.servicoNome}`}
        onClose={onClose}
        rotulo="concluido"
        rodape={
          <button type="button" onClick={onClose} className="btn-suave w-full justify-center">
            Fechar
          </button>
        }
      >
        {depois}
      </FolhaCurta>
    );
  }

  return (
    <FolhaCurta
      titulo="Concluir e cobrar"
      descricao={`${alvo.clienteNome} · ${alvo.servicoNome}`}
      onClose={onClose}
      rotulo="concluir"
      rodape={
        <div>
          <button
            type="button"
            disabled={enviando || (precisaForma && !forma)}
            onClick={concluir}
            className="btn-tinta w-full justify-center"
          >
            {enviando ? "Concluindo…" : precisaForma && !forma ? "Escolha como pagou" : "Concluir"}
          </button>
        </div>
      }
    >
      <p className="text-center text-[46px] leading-none tracking-[-0.06em] tabular-nums">{formatarMoeda(total).replace(/,00$/, "")}</p>
      {alvo.coberto ? (
        <p className="rounded-[18px] bg-[var(--trilho)] px-4 py-3 text-center text-[15px]">{alvo.coberto}</p>
      ) : null}
      {precisaForma ? (
        <PagamentoChips valor={forma} onChange={setForma} />
      ) : null}
      <ProdutosCarrinho tenantSlug={tenantSlug} carrinho={carrinho} onChange={setCarrinho} />
      {comPacote && alvo.clienteId ? (
        <button
          type="button"
          onClick={() => setVenderPacote(true)}
          className="btn-suave inline-flex items-center gap-2"
        >
          <Plus className="size-4" aria-hidden />
          Vender pacote de sessões
        </button>
      ) : null}
      {venderPacote ? (
        <VenderPacoteFolha
          tenantSlug={tenantSlug}
          clienteId={alvo.clienteId}
          clienteNome={alvo.clienteNome}
          onClose={() => setVenderPacote(false)}
          onVendido={onConcluido}
        />
      ) : null}
    </FolhaCurta>
  );
}

/** Vender produto (do card do atendimento, em qualquer status). */
export function VenderProdutoFolha({
  tenantSlug,
  alvo,
  onClose,
  onVendido,
}: {
  tenantSlug: string;
  alvo: { agendamentoId?: string; clienteId?: string; clienteNome?: string };
  onClose: () => void;
  onVendido: () => void;
}) {
  const [forma, setForma] = useState<FormaPagamento | "">("");
  const [carrinho, setCarrinho] = useState<Record<string, number>>({});
  const produtos = useProdutos(tenantSlug, true);
  const [enviando, start] = useTransition();
  const total = (produtos ?? []).reduce((a, p) => a + p.preco * (carrinho[p.id] ?? 0), 0);

  function vender() {
    start(async () => {
      try {
        for (const p of produtos ?? []) {
          const qtd = carrinho[p.id];
          if (qtd) await venderProduto(tenantSlug, { produtoId: p.id, quantidade: qtd, preco: p.preco }, alvo, forma);
        }
      } catch (e) {
        return void toast.error(e instanceof Error ? e.message : "Não foi possível vender.");
      }
      toast.success(`Venda registrada · ${formatarMoeda(total)}`);
      onVendido();
      onClose();
    });
  }

  return (
    <FolhaCurta
      titulo="Vender produto"
      descricao={alvo.clienteNome}
      onClose={onClose}
      rotulo="vender"
      rodape={
        <div className="space-y-2">
          <PagamentoChips valor={forma} onChange={setForma} />
          <button
            type="button"
            disabled={enviando || total <= 0 || !forma}
            onClick={vender}
            className="btn-tinta w-full justify-center"
          >
            {enviando ? "Vendendo…" : total > 0 ? `Vender ${formatarMoeda(total)}` : "Vender"}
          </button>
        </div>
      }
    >
      <ProdutosCarrinho tenantSlug={tenantSlug} carrinho={carrinho} onChange={setCarrinho} abertoInicial />
    </FolhaCurta>
  );
}

export type CancelarAlvo = {
  id: string;
  clienteNome: string;
  dateKey: string;
  horaInicio: string;
};

/** "Cancelar o horário de Pedro, sex 15h?" com o aviso no WhatsApp marcado. */
export function CancelarHorarioDialog({
  tenantSlug,
  alvo,
  templates,
  onClose,
  onCancelado,
}: {
  tenantSlug: string;
  alvo: CancelarAlvo;
  templates?: WhatsAppTemplatesConfig;
  onClose: () => void;
  onCancelado: () => void;
}) {
  const [avisar, setAvisar] = useState(true);
  const { abrir } = useAbrirConversa(tenantSlug);
  const [enviando, start] = useTransition();
  const primeiroNome = alvo.clienteNome.split(" ")[0];
  const dia = DIA_CURTO[new Date(`${alvo.dateKey}T12:00:00Z`).getUTCDay()];
  const hora = alvo.horaInicio.endsWith(":00") ? `${alvo.horaInicio.slice(0, 2)}h` : alvo.horaInicio;

  function confirmar() {
    start(async () => {
      const r = await atualizarStatusAgendamento(tenantSlug, alvo.id, "CANCELADO", {
        avisarCliente: avisar,
      });
      if (!r.success) return void toast.error(r.message);
      toast.success(r.message);
      if (avisar && !r.whatsappEnvio?.sucesso && r.whatsapp) {
        const msg = montarMensagemWhatsAppAgendamento(
          r.whatsapp.tipo,
          templates ?? WHATSAPP_TEMPLATE_DEFAULTS,
          r.whatsapp.dados,
        );
        await abrir({ telefone: r.whatsapp.dados.telefone, nome: alvo.clienteNome }, msg);
      }
      onCancelado();
      onClose();
    });
  }

  return (
    <FolhaCurta
      titulo={`Cancelar o horário de ${primeiroNome}, ${dia} ${hora}?`}
      onClose={onClose}
      rotulo="cancelar"
      rodape={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn-suave flex-1 justify-center">
            Voltar
          </button>
          <button
            type="button"
            disabled={enviando}
            onClick={confirmar}
            className="btn-tinta flex-1 justify-center"
          >
            {enviando ? "Cancelando…" : "Cancelar horário"}
          </button>
        </div>
      }
    >
      <label className="flex cursor-pointer items-center justify-between gap-4 text-[15px]">
        Avisar o cliente no WhatsApp
        <Switch checked={avisar} onCheckedChange={setAvisar} />
      </label>
    </FolhaCurta>
  );
}

type PacoteOpcao = { id: string; nome: string; preco: number; limiteUsos: number | null };

/**
 * Vender pacote de sessões (pacote = plano do catálogo com limite de usos):
 * escolher o pacote → forma de pagamento → pronto. A receita entra com a
 * forma de pagamento e as sessões já valem no próximo agendamento.
 */
export function VenderPacoteFolha({
  tenantSlug,
  clienteId,
  clienteNome,
  onClose,
  onVendido,
}: {
  tenantSlug: string;
  clienteId: string;
  clienteNome: string;
  onClose: () => void;
  onVendido: () => void;
}) {
  const [pacotes, setPacotes] = useState<PacoteOpcao[] | null>(null);
  const [pacoteId, setPacoteId] = useState("");
  const [forma, setForma] = useState<FormaPagamento | "">("");
  const [enviando, start] = useTransition();

  useEffect(() => {
    let cancelado = false;
    fetch(`/api/tenant/planos?tenant=${encodeURIComponent(tenantSlug)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelado) return;
        const ativos: PacoteOpcao[] = (data.planos ?? [])
          .filter((p: { ativo: boolean }) => p.ativo)
          .map((p: { id: string; nome: string; preco: number; limiteUsos?: number | null }) => ({
            id: p.id,
            nome: p.nome,
            preco: Number(p.preco),
            limiteUsos: p.limiteUsos ?? null,
          }));
        // Pacote é o que tem número de sessões; sem nenhum, mostra os planos.
        const comSessoes = ativos.filter((p) => p.limiteUsos != null);
        const lista = comSessoes.length > 0 ? comSessoes : ativos;
        setPacotes(lista);
        if (lista.length === 1) setPacoteId(lista[0].id);
      })
      .catch(() => {
        if (!cancelado) setPacotes([]);
      });
    return () => {
      cancelado = true;
    };
  }, [tenantSlug]);

  const pacote = pacotes?.find((p) => p.id === pacoteId);

  function vender() {
    if (!pacote) return;
    start(async () => {
      const r = await fetch(
        `/api/tenant/planos/assinaturas?tenant=${encodeURIComponent(tenantSlug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planoId: pacote.id, clienteId, formaPagamento: forma }),
        },
      );
      const data = await r.json().catch(() => ({}));
      if (!r.ok) return void toast.error(data.error ?? "Não foi possível vender o pacote.");
      toast.success(`${pacote.nome} vendido para ${clienteNome}.`);
      onVendido();
      onClose();
    });
  }

  return (
    <FolhaCurta
      titulo="Vender pacote"
      descricao={clienteNome}
      onClose={onClose}
      rotulo="pacote"
      rodape={
        <button
          type="button"
          disabled={!pacote || !forma || enviando}
          onClick={vender}
          className="btn-tinta w-full justify-center"
        >
          {enviando ? "Vendendo…" : pacote ? `Vender ${formatarMoeda(pacote.preco)}` : "Vender"}
        </button>
      }
    >
      {pacotes === null ? (
        <p className="text-sm text-aco">Carregando pacotes…</p>
      ) : pacotes.length === 0 ? (
        <p className="text-sm text-aco">
          Nenhum pacote no catálogo. Crie um em Clube (plano com número de sessões).
        </p>
      ) : (
        <div className="grid gap-2" role="group" aria-label="Pacotes">
          {pacotes.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={pacoteId === p.id}
              onClick={() => setPacoteId(p.id)}
              className="flex min-h-14 items-center justify-between gap-3 rounded-[22px] bg-[var(--trilho)] px-5 text-left text-[15px] aria-pressed:bg-foreground aria-pressed:text-[var(--background)]"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.nome}</span>
                {p.limiteUsos != null ? (
                  <span className="text-sm opacity-70">{p.limiteUsos} sessões</span>
                ) : null}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatarMoeda(p.preco)}
              </span>
            </button>
          ))}
        </div>
      )}
      <PagamentoChips valor={forma} onChange={setForma} />
    </FolhaCurta>
  );
}
