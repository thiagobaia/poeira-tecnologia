"use client";

import { formatarTelefoneExibicao } from "@/lib/phone-mask";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { RowMenu } from "@/components/ui/row-menu";
import { statusVisualConfig } from "@/lib/petshop-status-operacional";
import { ATENDIMENTO_STATUS_STRIPE } from "@/lib/atendimento-status-visual";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import type { AtendimentoItem } from "@/actions/tenant/atendimentos";
import { PortfolioAtalhoButton } from "@/components/tenant/portfolio/portfolio-atalho-button";
import { PetFichaAtendimento } from "@/components/tenant/pets/pet-ficha-atendimento";
import type { ServicoOpcao } from "@/components/tenant/servicos-agendamento-selecao";
import { VincularPlanoModal } from "@/components/tenant/atendimento-pdv-modals";
import { VenderProdutoFolha } from "@/components/tenant/agendamento-acoes";
import { SelosEstetica } from "@/components/tenant/selos-estetica";
import { toDateKeyBR } from "@/lib/agenda-date";
import { ShoppingBag, Tag, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Desfazer venda/plano só no dia do atendimento e com ele em andamento ou
 * concluído — dias anteriores já podem ter entrado em fechamento financeiro.
 */
function podeDesfazerNoCard(item: AtendimentoItem): boolean {
  return (
    (item.statusVisual === "EM_ATENDIMENTO" ||
      item.statusVisual === "CONCLUIDO") &&
    toDateKeyBR(new Date(item.dataHoraInicio)) === toDateKeyBR(new Date())
  );
}

function useDesfazerPdv(
  tenantSlug: string | undefined,
  item: AtendimentoItem,
  onRefresh?: () => void,
) {
  const [desfazendoId, setDesfazendoId] = useState<string | null>(null);

  async function executar(
    id: string,
    url: string,
    mensagemSucesso: string,
    mensagemErro: string,
  ) {
    if (!tenantSlug) return;
    setDesfazendoId(id);
    try {
      const response = await fetch(
        `${url}?tenant=${encodeURIComponent(tenantSlug)}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(data.error ?? mensagemErro);
        return;
      }
      toast.success(mensagemSucesso);
      onRefresh?.();
    } catch {
      toast.error(mensagemErro);
    } finally {
      setDesfazendoId(null);
    }
  }

  function desfazerVenda(venda: AtendimentoItem["produtosVendidos"][number]) {
    if (!confirm(`Desfazer venda de ${venda.nome}?`)) return;
    void executar(
      venda.id,
      `/api/tenant/produtos/vendas/${encodeURIComponent(venda.id)}`,
      "Venda desfeita. Estoque restaurado.",
      "Não foi possível desfazer a venda.",
    );
  }

  function desvincularPlano(plano: NonNullable<AtendimentoItem["planoAtivo"]>) {
    if (!confirm(`Desvincular plano ${plano.nome} de ${item.clienteNome}?`)) return;
    void executar(
      plano.assinaturaId,
      `/api/tenant/planos/assinaturas/${encodeURIComponent(plano.assinaturaId)}`,
      "Plano desvinculado.",
      "Não foi possível desvincular o plano.",
    );
  }

  return { desfazendoId, desfazerVenda, desvincularPlano };
}

type AtendimentoCardProps = {
  item: AtendimentoItem;
  isPending: boolean;
  subSegmento?: string | null;
  isEstetica?: boolean;
  tenantSlug?: string;
  temPlanos?: boolean;
  onRefresh?: () => void;
  onChamar: (id: string) => void;
  onConcluir: (id: string, observacaoPet?: string, servicoIdsExtras?: string[]) => void;
  servicos?: ServicoOpcao[];
  onFaltou: (id: string) => void;
  onCancelar: (id: string) => void;
};

export function AtendimentoCard({
  item,
  isPending,
  subSegmento,
  isEstetica = false,
  tenantSlug,
  temPlanos = false,
  onRefresh,
  servicos = [],
  onChamar,
  onConcluir,
  onFaltou,
  onCancelar,
}: AtendimentoCardProps) {
  const config = statusVisualConfig(item.statusVisual, subSegmento);
  const isFinalizado =
    item.statusVisual === "CONCLUIDO" ||
    item.statusVisual === "CANCELADO" ||
    item.statusVisual === "FALTOU";
  const [detalheOpen, setDetalheOpen] = useState(false);
  const [observacaoPet, setObservacaoPet] = useState(item.observacaoPet ?? "");
  const [modal, setModal] = useState<"PRODUTO" | "PLANO" | null>(null);
  // Venda e plano ficam no menu: a linha tem um botão só, o do próximo passo.
  const opcoesVenda =
    tenantSlug && item.statusVisual !== "CANCELADO" && item.statusVisual !== "FALTOU"
      ? [
          { label: "Vender produto", onSelect: () => setModal("PRODUTO") },
          ...(temPlanos ? [{ label: "Vincular plano", onSelect: () => setModal("PLANO") }] : []),
        ]
      : [];
  const podeDesfazer = Boolean(tenantSlug) && podeDesfazerNoCard(item);
  const { desfazendoId, desfazerVenda, desvincularPlano } = useDesfazerPdv(
    tenantSlug,
    item,
    onRefresh,
  );

  return (
    <article
      className={cn(
        "rounded-[22px] px-3 py-4 transition-colors sm:px-4",
        item.statusVisual === "EM_ATENDIMENTO" && "bg-[var(--trilho)]",
        item.statusVisual === "CANCELADO" && "opacity-60",
        item.statusVisual === "FALTOU" && "opacity-75",
      )}
    >
      <div className="grid grid-cols-[64px_minmax(0,1fr)] gap-x-3 gap-y-3 lg:grid-cols-[84px_minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,176px)_132px] lg:items-center lg:gap-x-5">
        <div>
          <p className="text-[22px] leading-tight tracking-[-0.03em] tabular-nums text-foreground">{item.horaInicio}</p>
          <p className="mt-0.5 text-[13px] text-aco">{item.tempoRelativo}</p>
        </div>

        <div className="min-w-0">
          <div className={cn("flex flex-wrap items-center gap-2", item.statusVisual === "CANCELADO" && "line-through")}>
            {item.pet ? (
              <PetFichaAtendimento pet={item.pet} tutorNome={item.clienteNome} telefone={formatarTelefoneExibicao(item.clienteTelefone)} />
            ) : (
              <p className="text-base font-medium text-foreground">{item.clienteNome}</p>
            )}
          </div>
          {item.pet ? null : <p className="mt-0.5 text-sm text-aco">{formatarTelefoneExibicao(item.clienteTelefone)}</p>}
          {item.enderecoBusca ? <p className="mt-1 text-sm text-aco">Busca: {item.enderecoBusca}</p> : null}
          {item.instrucoesEspeciais ? (
            <p className="mt-1 text-sm text-aco">Instruções: {item.instrucoesEspeciais}</p>
          ) : null}
        </div>

        <div className="min-w-0 max-lg:col-start-2">
          <button
            type="button"
            onClick={() => setDetalheOpen((o) => !o)}
            className="text-left"
          >
            <p className="text-[15px] font-medium text-foreground">{item.servicoNome}</p>
            <p className="mt-0.5 text-sm text-aco">
              {formatarDuracao(item.servicoDuracaoMinutos)} · {item.profissionalNome}
            </p>
          </button>
          {detalheOpen && item.servicosDetalhe.length > 1 ? (
            <ul className="mt-2 space-y-1 pt-1">
              {item.servicosDetalhe.map((servico) => (
                <li
                  key={servico.id}
                  className="flex flex-wrap items-center gap-2 text-xs text-aco"
                >
                  <span className="text-concreto">{servico.nome}</span>
                  <span>{formatarMoeda(servico.valor)}</span>
                  {servico.cobertoPlano ? (
                    <span className="rounded-full bg-[var(--trilho)] px-2 py-0.5 text-xs font-medium text-foreground">
                      Plano
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          {item.produtosVendidos.length > 0 ? (
            <ul className="mt-2 space-y-1 pt-1">
              {item.produtosVendidos.map((produto) => (
                <li
                  key={produto.id}
                  className="flex flex-wrap items-center gap-1.5 text-xs text-aco"
                >
                  <ShoppingBag size={12} aria-hidden />
                  <span className="text-concreto">
                    {produto.quantidade}× {produto.nome}
                  </span>
                  <span>{formatarMoeda(produto.total)}</span>
                  {podeDesfazer ? (
                    <button
                      type="button"
                      onClick={() => desfazerVenda(produto)}
                      disabled={desfazendoId !== null}
                      className="ml-auto inline-flex h-5 w-5 items-center justify-center rounded-md text-aco transition-colors hover:bg-error/10 hover:text-error disabled:opacity-50"
                      aria-label={`Desfazer venda de ${produto.nome}`}
                      title="Desfazer venda"
                    >
                      <X size={12} aria-hidden />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col items-start gap-2 max-lg:col-start-2">
          <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: ATENDIMENTO_STATUS_STRIPE[item.statusVisual] }}
              aria-hidden
            />
            {config.label}
          </span>

          {item.planoAtivo ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--trilho)] px-2.5 py-1 text-xs font-medium text-foreground">
              <Tag size={12} aria-hidden />
              {item.planoAtivo.nome}
              {item.planoAtivo.sessoesTotal != null ? (
                <span className="font-normal">
                  · {item.planoAtivo.sessoesRestantes} de {item.planoAtivo.sessoesTotal}
                </span>
              ) : null}
              {podeDesfazer && item.planoAtivo.vinculadoHoje ? (
                <button
                  type="button"
                  onClick={() => desvincularPlano(item.planoAtivo!)}
                  disabled={desfazendoId !== null}
                  className="-mr-1 inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-[color-mix(in_srgb,var(--accent)_25%,transparent)] disabled:opacity-50"
                  aria-label={`Desvincular plano ${item.planoAtivo.nome}`}
                  title="Desvincular plano"
                >
                  <X size={11} aria-hidden />
                </button>
              ) : null}
            </span>
          ) : null}

          {tenantSlug && isEstetica && !isFinalizado ? (
            <SelosEstetica
              tenantSlug={tenantSlug}
              clienteId={item.clienteId}
              clienteNome={item.clienteNome}
              subSegmento={subSegmento}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 max-lg:col-span-2 lg:justify-end">
          {!isFinalizado ? (
            <AtendimentoAcoes
              observacaoPet={observacaoPet}
              item={item}
              isPending={isPending}
              subSegmento={subSegmento}
              servicos={servicos}
              onChamar={onChamar}
              onConcluir={onConcluir}
              onFaltou={onFaltou}
              onCancelar={onCancelar}
              maisOpcoes={opcoesVenda}
            />
          ) : isEstetica && tenantSlug && item.statusVisual === "CONCLUIDO" ? (
            <PortfolioAtalhoButton
              tenantSlug={tenantSlug}
              prefill={{
                atendimentoId: item.id,
                clienteId: item.clienteId,
                clienteNome: item.clienteNome,
                profissionalId: item.profissionalId,
                servicoId: item.servicoId ?? undefined,
                titulo: item.servicoNome !== "—" ? item.servicoNome : undefined,
              }}
            />
          ) : null}

          {isFinalizado && opcoesVenda.length > 0 ? (
            <RowMenu label={`Opções de ${item.clienteNome}`} itens={opcoesVenda} />
          ) : null}
        </div>
      </div>

      {item.statusVisual === "EM_ATENDIMENTO" && (subSegmento === "DOG_WALKER" || subSegmento === "HOTEL_CRECHE") ? (
        <input
          type="text"
          value={observacaoPet}
          onChange={(event) => setObservacaoPet(event.target.value)}
          placeholder={subSegmento === "DOG_WALKER" ? "Como o pet se comportou no passeio?" : "Como o pet está na saída?"}
          aria-label="Anotação sobre o pet"
          className="mt-4 h-12 w-full rounded-full bg-[var(--surface)] px-5 text-[15px] outline-none placeholder:text-aco"
        />
      ) : null}

      {modal === "PRODUTO" && tenantSlug ? (
        <VenderProdutoFolha
          tenantSlug={tenantSlug}
          alvo={{ agendamentoId: item.id, clienteId: item.clienteId, clienteNome: item.clienteNome }}
          onClose={() => setModal(null)}
          onVendido={() => onRefresh?.()}
        />
      ) : null}
      {modal === "PLANO" && tenantSlug ? (
        <VincularPlanoModal
          tenantSlug={tenantSlug}
          clienteId={item.clienteId}
          clienteNome={item.clienteNome}
          onClose={() => setModal(null)}
          onSuccess={() => onRefresh?.()}
        />
      ) : null}
    </article>
  );
}

function AtendimentoAcoes({
  item,
  isPending,
  subSegmento,
  onChamar,
  onConcluir,
  onFaltou,
  onCancelar,
  servicos = [],
  maisOpcoes,
  observacaoPet,
}: AtendimentoCardProps & {
  maisOpcoes: { label: string; onSelect: () => void }[];
  observacaoPet: string;
}) {
  const { statusVisual } = item;
  const [extrasIds, setExtrasIds] = useState<string[]>([]);
  const extrasDisponiveis = servicos.filter(
    (servico) => !item.servicosDetalhe.some((atual) => atual.id === servico.id),
  );

  if (statusVisual === "EM_ATENDIMENTO") {
    return (
      <div className="flex w-full flex-col gap-2 lg:w-auto lg:items-end">
        {subSegmento === "HOTEL_CRECHE" && extrasDisponiveis.length > 0 ? (
          <fieldset className="w-full rounded-xl border border-concreto/10 p-3 md:w-56">
            <legend className="px-1 text-xs font-medium text-aco">Extras na saída</legend>
            <div className="space-y-2">
              {extrasDisponiveis.map((servico) => {
                const checked = extrasIds.includes(servico.id);
                return (
                  <label key={servico.id} className="flex items-center gap-2 text-sm text-concreto">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setExtrasIds((atual) =>
                          checked
                            ? atual.filter((id) => id !== servico.id)
                            : [...atual, servico.id],
                        )
                      }
                    />
                    <span className="min-w-0 flex-1 truncate">{servico.nome}</span>
                    <span className="shrink-0 text-xs text-aco">
                      {formatarMoeda(servico.preco)}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : null}
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            disabled={isPending}
            onClick={() => onConcluir(item.id, observacaoPet, extrasIds)}
            className="flex-1 lg:flex-none"
          >
            Concluir
          </Button>
          <RowMenu
            itens={[
              ...maisOpcoes,
              {
                label: "Marcar como faltou",
                disabled: isPending,
                onSelect: () => onFaltou(item.id),
              },
            ]}
          />
        </div>
      </div>
    );
  }

  if (
    statusVisual === "AGUARDANDO" ||
    statusVisual === "HORA_CHEGOU" ||
    statusVisual === "ATRASADO"
  ) {
    return (
      <div className="flex w-full flex-col gap-2 lg:w-auto lg:items-end">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            disabled={isPending}
            onClick={() => onChamar(item.id)}
            className="flex-1 lg:flex-none"
          >
            Chamar
          </Button>
          <RowMenu
            itens={[
              ...maisOpcoes,
              {
                label: "Cancelar",
                destrutivo: true,
                disabled: isPending,
                onSelect: () => onCancelar(item.id),
              },
            ]}
          />
        </div>
      </div>
    );
  }

  return null;
}
