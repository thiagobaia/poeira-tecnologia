"use client";

import {
  excluirMovimentoManual,
  type MovimentoFinanceiroItem,
} from "@/actions/tenant/financeiro";
import { RowMenu } from "@/components/ui/row-menu";
import {
  PremiumPagination,
  usePremiumPagination,
} from "@/components/ui/premium-pagination";
import {
  FORMAS_PAGAMENTO,
  labelCategoriaMovimento,
  labelFormaPagamento,
  TODAS_CATEGORIAS_DESPESA,
  TIPOS_RECEITA,
} from "@/lib/financeiro-categorias";
import { formatarMoeda } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CalendarCheck, ChevronDown, Crown, Package, PenLine, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

const ORIGEM: Record<MovimentoFinanceiroItem["origem"], { rotulo: string; Icone: LucideIcon }> = {
  AGENDAMENTO: { rotulo: "Agenda", Icone: CalendarCheck },
  MANUAL: { rotulo: "Lançado à mão", Icone: PenLine },
  PRODUTO: { rotulo: "Venda de produto", Icone: Package },
  PLANO: { rotulo: "Clube", Icone: Crown },
};

const SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function tituloDoDia(dia: string) {
  const semana = SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()];
  return `${semana}, ${Number(dia.slice(8))} de ${MES[Number(dia.slice(5, 7)) - 1]}`;
}

/** Botão que abre uma lista pra marcar (categorias, forma de pagamento). */
function FiltroLista({
  rotulo,
  opcoes,
  marcadas,
  onMudar,
}: {
  rotulo: string;
  opcoes: { valor: string; rotulo: string }[];
  marcadas: string[];
  onMudar: (marcadas: string[]) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={aberto} onClick={() => setAberto((a) => !a)} className="btn-suave inline-flex items-center gap-2">
        {rotulo}
        {marcadas.length > 0 ? <span className="grid size-5 place-items-center rounded-full bg-foreground text-xs text-background">{marcadas.length}</span> : null}
        <ChevronDown className="size-4" aria-hidden />
      </button>
      {aberto ? (
        <div className="absolute right-0 z-20 mt-2 max-h-72 w-60 overflow-y-auto rounded-[22px] bg-surface p-2 shadow-[0_12px_40px_-12px_rgb(16_28_36/0.35)] max-sm:left-0 max-sm:right-auto">
          {opcoes.map((o) => (
            <label key={o.valor} className="linha-folha flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px]">
              <input
                type="checkbox"
                checked={marcadas.includes(o.valor)}
                onChange={() => onMudar(marcadas.includes(o.valor) ? marcadas.filter((x) => x !== o.valor) : [...marcadas, o.valor])}
                className="size-4 accent-[var(--foreground)]"
              />
              {o.rotulo}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type FinanceiroMovimentosTableProps = {
  tenantSlug: string;
  movimentos: MovimentoFinanceiroItem[];
  onEditar: (movimento: MovimentoFinanceiroItem) => void;
};

const TODAS_CATEGORIAS_FILTRO = [
  ...TIPOS_RECEITA.map((t) => t.label),
  ...TODAS_CATEGORIAS_DESPESA,
];

const TIPO_FILTROS: Array<{ value: "TODOS" | "RECEITA" | "DESPESA"; label: string }> = [
  { value: "TODOS", label: "Tudo" },
  { value: "RECEITA", label: "Entrou" },
  { value: "DESPESA", label: "Saiu" },
];

export function FinanceiroMovimentosTable({
  tenantSlug,
  movimentos,
  onEditar,
}: FinanceiroMovimentosTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [filtroTipo, setFiltroTipo] = useState<"TODOS" | "RECEITA" | "DESPESA">("TODOS");
  const [filtroCategorias, setFiltroCategorias] = useState<string[]>([]);
  const [filtroFormasPagamento, setFiltroFormasPagamento] = useState<string[]>([]);
  const [itensPorPagina, setItensPorPagina] = useState(20);

  const movimentosFiltrados = useMemo(() => {
    return movimentos.filter((movimento) => {
      if (filtroTipo !== "TODOS" && movimento.tipo !== filtroTipo) {
        return false;
      }

      if (filtroCategorias.length > 0) {
        const categoriaLabel = labelCategoriaMovimento(
          movimento.tipo,
          movimento.categoria,
          movimento.tipoReceita,
        );
        if (!filtroCategorias.includes(categoriaLabel)) {
          return false;
        }
      }

      if (filtroFormasPagamento.length > 0) {
        if (
          !movimento.formaPagamento ||
          !filtroFormasPagamento.includes(movimento.formaPagamento)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [movimentos, filtroTipo, filtroCategorias, filtroFormasPagamento]);

  const paginacao = usePremiumPagination(movimentosFiltrados, itensPorPagina);

  useEffect(() => {
    paginacao.setPage(1);
  }, [filtroTipo, filtroCategorias, filtroFormasPagamento, paginacao.setPage]);

  function handleExcluir(movimentoId: string) {
    if (!confirm("Excluir este lançamento manual?")) {
      return;
    }

    startTransition(async () => {
      const result = await excluirMovimentoManual(tenantSlug, movimentoId);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  // Total do dia conta o dia inteiro do filtro, mesmo que a página corte no meio.
  const saldoDoDia = new Map<string, number>();
  for (const m of movimentosFiltrados) {
    saldoDoDia.set(m.dataInput, (saldoDoDia.get(m.dataInput) ?? 0) + (m.tipo === "RECEITA" ? Number(m.valor) : -Number(m.valor)));
  }
  const dias: { dia: string; itens: MovimentoFinanceiroItem[] }[] = [];
  for (const m of paginacao.paginatedItems) {
    if (dias.at(-1)?.dia === m.dataInput) dias.at(-1)!.itens.push(m);
    else dias.push({ dia: m.dataInput, itens: [m] });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="painel-abas flex" role="group" aria-label="Tipo">
          {TIPO_FILTROS.map((f) => (
            <button key={f.value} type="button" aria-pressed={filtroTipo === f.value} onClick={() => setFiltroTipo(f.value)} className="painel-aba">
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <FiltroLista
            rotulo="Categorias"
            opcoes={TODAS_CATEGORIAS_FILTRO.map((c) => ({ valor: c, rotulo: c }))}
            marcadas={filtroCategorias}
            onMudar={setFiltroCategorias}
          />
          <FiltroLista
            rotulo="Pagamento"
            opcoes={FORMAS_PAGAMENTO.map((f) => ({ valor: f.value, rotulo: f.label }))}
            marcadas={filtroFormasPagamento}
            onMudar={setFiltroFormasPagamento}
          />
        </div>
      </div>

      {movimentosFiltrados.length === 0 ? (
        <p className="py-16 text-center text-[15px] text-aco">
          {movimentos.length === 0 ? "Nada entrou nem saiu nesse período." : "Nada com esses filtros."}
        </p>
      ) : (
        <>
          {dias.map(({ dia, itens }) => {
            const saldo = saldoDoDia.get(dia) ?? 0;
            return (
              <section key={dia} className="mt-7" aria-label={tituloDoDia(dia)}>
                <h3 className="flex items-baseline justify-between gap-4 text-[15px] text-aco">
                  {tituloDoDia(dia)}
                  <span className="tabular-nums">
                    {saldo < 0 ? "− " : ""}
                    {formatarMoeda(Math.abs(saldo))}
                  </span>
                </h3>
                <ul className="mt-1.5">
                  {itens.map((m) => {
                    const entrou = m.tipo === "RECEITA";
                    const { rotulo, Icone } = ORIGEM[m.origem];
                    // "Corte — Caio Oliveira": o serviço em cima, a pessoa embaixo.
                    const [titulo, pessoa] = m.descricao.split(" — ");
                    const categoria = labelCategoriaMovimento(m.tipo, m.categoria, m.tipoReceita);
                    const apoio = pessoa ?? m.profissionalNome ?? (categoria === "—" ? rotulo : categoria);
                    return (
                      <li key={m.id} className="linha-folha -mx-3 flex items-center gap-4 rounded-2xl px-3 py-2.5">
                        <span
                          aria-hidden
                          className={cn("grid size-11 shrink-0 place-items-center rounded-full", entrou ? "bg-[var(--suave)]" : "bg-[var(--trilho)]")}
                        >
                          <Icone className="size-[18px]" strokeWidth={1.7} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{titulo}</span>
                          <span className="block truncate text-sm text-aco">
                            {apoio}
                            <span className="sm:hidden">{m.formaPagamento ? `, ${labelFormaPagamento(m.formaPagamento)}` : ""}</span>
                          </span>
                        </span>
                        <span className="hidden w-36 shrink-0 text-[15px] text-aco md:block">{rotulo}</span>
                        <span className="hidden w-28 shrink-0 text-[15px] text-aco sm:block">{m.formaPagamento ? labelFormaPagamento(m.formaPagamento) : ""}</span>
                        <span className={cn("shrink-0 text-right text-[17px] tabular-nums tracking-[-0.02em] sm:w-32", !entrou && "text-aco")}>
                          {entrou ? "+ " : "− "}
                          {formatarMoeda(m.valor)}
                        </span>
                        <span className="hidden w-9 shrink-0 sm:block has-[button]:block">
                          {m.origem === "MANUAL" ? (
                            <RowMenu
                              label={`Ações de ${m.descricao}`}
                              itens={[
                                { label: "Editar", disabled: isPending, onSelect: () => onEditar(m) },
                                { label: "Excluir", destrutivo: true, disabled: isPending, onSelect: () => handleExcluir(m.id) },
                              ]}
                            />
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-center gap-2 text-[15px] text-aco">
              Por página
              <select value={itensPorPagina} onChange={(e) => setItensPorPagina(Number(e.target.value))} className="btn-suave seletor-suave text-foreground">
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <PremiumPagination
              page={paginacao.page}
              totalPages={paginacao.totalPages}
              totalItems={paginacao.totalItems}
              onPrevious={paginacao.goToPrevious}
              onNext={paginacao.goToNext}
            />
          </div>
        </>
      )}
    </div>
  );
}
