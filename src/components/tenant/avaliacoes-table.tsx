"use client";

import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { RowMenu } from "@/components/ui/row-menu";
import { Star } from "lucide-react";

import {
  alternarVisibilidadeAvaliacao,
  excluirAvaliacao,
  type AvaliacaoItem,
} from "@/actions/tenant/avaliacoes";
import { AvaliacaoRespostaModal } from "@/components/tenant/avaliacao-resposta-modal";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { PremiumPagination } from "@/components/ui/premium-pagination";
import { buildAvaliacoesListagemUrl } from "@/lib/avaliacoes-listagem-shared";
import { formatarData } from "@/lib/format";
import { resolveTenantHref } from "@/lib/tenant-href";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

function Estrelas({ nota, grande }: { nota: number; grande?: boolean }) {
  return (
    <span role="img" aria-label={`${nota} de 5 estrelas`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden strokeWidth={0} className={grande ? "size-6" : "size-[18px]"} fill={n <= nota ? "var(--pop)" : "var(--trilho)"} />
      ))}
    </span>
  );
}

type AvaliacoesTableProps = {
  tenantSlug: string;
  basePath: string;
  avaliacoesPath: string;
  avaliacoes: AvaliacaoItem[];
  page: number;
  totalPages: number;
  totalItems: number;
  /** Quantas avaliações em cada nota. */
  notas: { nota: number; total: number }[];
  semResposta: number;
  responderId?: string;
};

export function AvaliacoesTable({
  tenantSlug,
  basePath,
  avaliacoesPath,
  avaliacoes,
  page,
  totalPages,
  totalItems,
  notas,
  semResposta,
  responderId,
}: AvaliacoesTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [respostaAvaliacao, setRespostaAvaliacao] =
    useState<AvaliacaoItem | null>(null);

  // ?responder=ID abre a resposta daquela avaliação uma vez.
  const [responderAberto, setResponderAberto] = useState<string | null>(null);
  if (responderId && responderId !== responderAberto) {
    const alvo = avaliacoes.find((a) => a.id === responderId);
    if (alvo) {
      setResponderAberto(responderId);
      setRespostaAvaliacao(alvo);
    }
  }

  function navigate(nextPage: number) {
    const href = buildAvaliacoesListagemUrl(avaliacoesPath, { page: nextPage });
    startTransition(() => {
      router.push(href);
    });
  }

  function handleToggleVisibilidade(avaliacaoId: string) {
    startTransition(async () => {
      const result = await alternarVisibilidadeAvaliacao(
        tenantSlug,
        avaliacaoId,
      );

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  function handleExcluir(avaliacaoId: string) {
    if (!confirm("Excluir esta avaliação permanentemente?")) {
      return;
    }

    startTransition(async () => {
      const result = await excluirAvaliacao(tenantSlug, avaliacaoId);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  function renderAcoes(avaliacao: AvaliacaoItem) {
    return (
      <RowMenu
        itens={[
          {
            label: avaliacao.visivel ? "Ocultar do site" : "Mostrar no site",
            disabled: isPending,
            onSelect: () => handleToggleVisibilidade(avaliacao.id),
          },
          {
            label: "Excluir",
            destrutivo: true,
            disabled: isPending,
            onSelect: () => handleExcluir(avaliacao.id),
          },
        ]}
      />
    );
  }

  function renderAvaliacaoCard(avaliacao: AvaliacaoItem) {
    return (
      <li
        key={avaliacao.id}
        className={cn("cartao mb-4 break-inside-avoid p-6", responderId === avaliacao.id && "ring-2 ring-foreground")}
      >
        <div className="flex items-start justify-between gap-3">
          <Estrelas nota={avaliacao.nota} />
          <span className="-mr-2 -mt-2">{renderAcoes(avaliacao)}</span>
        </div>
        <blockquote className={cn("mt-3 text-pretty text-[19px] leading-snug tracking-[-0.02em]", !avaliacao.visivel && "text-aco")}>{avaliacao.comentario || "Deu só a nota"}</blockquote>
        {avaliacao.resposta?.trim() ? (
          <button type="button" onClick={() => setRespostaAvaliacao(avaliacao)} className="mt-5 block w-full rounded-[20px] bg-[var(--trilho)] px-4 py-3.5 text-left text-[15px]" title="Editar a resposta">
            <span className="block font-medium">Sua resposta</span>
            <span className="mt-0.5 block text-aco">{avaliacao.resposta}</span>
          </button>
        ) : null}
        <div className="mt-5 flex items-center gap-3">
          <AvatarIniciais nome={avaliacao.autorNome} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium">{avaliacao.autorNome}</span>
            <span className="block truncate text-sm text-aco">
              {formatarData(avaliacao.criadaEm)}
              {avaliacao.visivel ? "" : ", fora do site"}
            </span>
          </span>
          {avaliacao.resposta?.trim() ? null : (
            <button type="button" onClick={() => setRespostaAvaliacao(avaliacao)} className="btn-suave">
              Responder
            </button>
          )}
        </div>
      </li>
    );
  }

  if (avaliacoes.length === 0 && totalItems === 0) {
    return (
      <Panel padded={false}>
            <EmptyState
              icone={<Star />}
              titulo="Nenhuma avaliação ainda"
              texto="Cadastre a primeira ou peça pros clientes avaliarem pelo site."
              acao={
                <Button href={resolveTenantHref(basePath, "/avaliacoes/novo")}>
                  Cadastrar primeira avaliação
                </Button>
              }
            />
      </Panel>
    );
  }

  const total = notas.reduce((t, n) => t + n.total, 0);
  const media = total ? notas.reduce((t, n) => t + n.nota * n.total, 0) / total : 0;
  const maior = Math.max(1, ...notas.map((n) => n.total));

  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section data-tom="noite" className="cartao p-7 text-center lg:sticky lg:top-24" aria-label="Nota geral">
          <p className="text-[88px] leading-none tracking-[-0.07em] tabular-nums">{media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</p>
          <div className="mt-3 flex justify-center">
            <Estrelas nota={Math.round(media)} grande />
          </div>
          <p className="cartao-apoio mt-3 text-[15px]">
            {total} {total === 1 ? "avaliação" : "avaliações"}
          </p>
          <ul className="mt-7 grid gap-2.5 text-[15px]">
            {[5, 4, 3, 2, 1].map((nota) => {
              const n = notas.find((x) => x.nota === nota)?.total ?? 0;
              return (
                <li key={nota} className="flex items-center gap-3 tabular-nums" aria-label={`${nota} estrelas: ${n}`}>
                  <span className="cartao-apoio w-3">{nota}</span>
                  <span className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
                    <span className="block h-full rounded-full bg-[var(--pop)]" style={{ width: `${(n / maior) * 100}%` }} />
                  </span>
                  <span className="cartao-apoio w-6 text-right">{n}</span>
                </li>
              );
            })}
          </ul>
          {semResposta > 0 ? (
            <p className="mt-7 rounded-[20px] bg-[var(--trilho)] px-4 py-3.5 text-[15px]">
              {semResposta} {semResposta === 1 ? "espera" : "esperam"} sua resposta
            </p>
          ) : null}
        </section>
        <div className={cn("min-w-0 transition-opacity", isPending && "opacity-60")}>
          <ul className="gap-4 md:columns-2">{avaliacoes.map((avaliacao) => renderAvaliacaoCard(avaliacao))}</ul>
          <PremiumPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            onPrevious={() => navigate(Math.max(1, page - 1))}
            onNext={() => navigate(Math.min(totalPages, page + 1))}
          />
        </div>
      </div>

      {respostaAvaliacao ? (
        <AvaliacaoRespostaModal
          tenantSlug={tenantSlug}
          avaliacao={respostaAvaliacao}
          onClose={() => setRespostaAvaliacao(null)}
        />
      ) : null}
    </>
  );
}
