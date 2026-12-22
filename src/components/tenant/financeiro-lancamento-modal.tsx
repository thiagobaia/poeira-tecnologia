"use client";

import {
  criarMovimentoManual,
  editarMovimentoManual,
  type FinanceiroActionState,
  type MovimentoFinanceiroItem,
} from "@/actions/tenant/financeiro";
import { Janela } from "@/components/ui/janela";
import { Switch } from "@/components/ui/switch";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import {
  CATEGORIAS_DESPESA_GRUPOS,
  FORMAS_PAGAMENTO,
  labelTipoReceita,
  TIPOS_RECEITA,
} from "@/lib/financeiro-categorias";
import { toDateKeyBR } from "@/lib/agenda-date";
import { formatarMoeda } from "@/lib/format";
import { mascaraCnpj, mascaraCpf } from "@/lib/document-mask";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const initialState: FinanceiroActionState = {
  success: false,
  message: "",
};

const FORMA_CHIP_LABELS: Record<string, string> = {
  DINHEIRO: "Dinheiro",
  PIX: "Pix",
  CARTAO_CREDITO: "Crédito",
  CARTAO_DEBITO: "Débito",
  OUTROS: "Outros",
};

type WizardData = {
  tipo: "RECEITA" | "DESPESA";
  tipoReceita: string;
  categoria: string;
  descricao: string;
  valorCentavos: number;
  profissionalId: string;
  fornecedor: string;
  formaPagamento: string;
  data: string;
  observacao: string;
  recorrente: boolean;
  diaRecorrente: number;
  numeroNF: string;
  cnpjFornecedor: string;
  cpfPrestador: string;
  dedutivel: boolean;
};

type FinanceiroLancamentoModalProps = {
  tenantSlug: string;
  profissionais: Array<{ value: string; label: string }>;
  movimento?: MovimentoFinanceiroItem;
  onClose: () => void;
  onSaved: () => void;
};

function valorParaCentavos(valor: string | number) {
  return Math.round(Number(valor) * 100);
}

function centavosParaInput(centavos: number) {
  return formatarMoeda(centavos / 100);
}

function parseMoedaDigitada(value: string) {
  const digits = value.replace(/\D/g, "");
  return Number(digits || "0");
}

function buildInitialData(movimento?: MovimentoFinanceiroItem): WizardData {
  const data = movimento?.dataInput ?? toDateKeyBR(new Date());
  const dia = Number(data.split("-")[2] ?? 1);

  return {
    tipo: movimento?.tipo ?? "DESPESA",
    tipoReceita: movimento?.tipoReceita ?? "",
    categoria: movimento?.categoria ?? "",
    descricao: movimento?.descricao ?? "",
    valorCentavos: movimento ? valorParaCentavos(movimento.valor) : 0,
    profissionalId: movimento?.profissionalId ?? "",
    fornecedor: movimento?.fornecedor ?? "",
    formaPagamento: movimento?.formaPagamento ?? "",
    data,
    observacao: movimento?.observacao ?? "",
    recorrente: false,
    diaRecorrente: dia,
    numeroNF: movimento?.numeroNF ?? "",
    cnpjFornecedor: movimento?.cnpjFornecedor
      ? mascaraCnpj(movimento.cnpjFornecedor)
      : "",
    cpfPrestador: movimento?.cpfPrestador
      ? mascaraCpf(movimento.cpfPrestador)
      : "",
    dedutivel:
      movimento?.dedutivel ??
      Boolean(
        movimento?.numeroNF ||
          movimento?.cnpjFornecedor ||
          movimento?.cpfPrestador,
      ),
  };
}

function temDadosPreenchidos(data: WizardData, isEdit: boolean) {
  if (isEdit) return true;
  return (
    data.descricao.length > 0 ||
    data.valorCentavos > 0 ||
    data.tipoReceita.length > 0 ||
    data.categoria.length > 0
  );
}

export function FinanceiroLancamentoModal({
  tenantSlug,
  profissionais,
  movimento,
  onClose,
  onSaved,
  tipoInicial,
}: FinanceiroLancamentoModalProps & {
  /** "Lançar despesa" do cabeçalho: abre direto nos detalhes da despesa. */
  tipoInicial?: "RECEITA" | "DESPESA";
}) {
  const router = useRouter();
  const isEdit = Boolean(movimento);
  const formRef = useRef<HTMLFormElement>(null);
  const action = isEdit
    ? editarMovimentoManual.bind(null, tenantSlug)
    : criarMovimentoManual.bind(null, tenantSlug);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [data, setData] = useState<WizardData>(() => ({
    ...buildInitialData(movimento),
    ...(tipoInicial && !movimento ? { tipo: tipoInicial } : {}),
  }));
  const [erros, setErros] = useState<Record<string, string>>({});

  const handleClose = useCallback(() => {
    if (temDadosPreenchidos(data, isEdit)) {
      if (!confirm("Descartar o lançamento em andamento?")) return;
    }
    onClose();
  }, [data, isEdit, onClose]);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      onSaved();
      router.refresh();
      onClose();
      return;
    }

    toast.error(state.message);
    if (state.fieldErrors) {
      const mapped: Record<string, string> = {};
      for (const [key, msgs] of Object.entries(state.fieldErrors)) {
        if (msgs?.[0]) mapped[key] = msgs[0];
      }
      setErros(mapped);
    }
  }, [state, onClose, onSaved, router]);

  function validar(): boolean {
    const novosErros: Record<string, string> = {};

    if (data.valorCentavos < 1) {
      novosErros.valor = "Informe um valor maior que zero.";
    }
    if (data.descricao.trim().length === 1) {
      novosErros.descricao = "Descrição deve ter pelo menos 2 caracteres.";
    }
    if (!data.data) {
      novosErros.data = "Selecione uma data.";
    }
    if (data.tipo === "RECEITA" && !data.tipoReceita) {
      novosErros.tipoReceita = "Selecione o tipo de receita.";
    }
    if (data.tipo === "DESPESA" && !data.categoria) {
      novosErros.categoria = "Selecione uma categoria.";
    }
    if (data.recorrente && data.tipo === "DESPESA") {
      if (data.diaRecorrente < 1 || data.diaRecorrente > 31) {
        novosErros.diaRecorrente = "Dia deve ser entre 1 e 31.";
      }
    }

    setErros(novosErros);
    return Object.keys(novosErros).length === 0;
  }

  function dataParaEnvio() {
    if (data.tipo === "DESPESA" && data.recorrente && !isEdit) {
      const [ano, mes] = data.data.split("-");
      const dia = String(data.diaRecorrente).padStart(2, "0");
      return `${ano}-${mes}-${dia}`;
    }
    return data.data;
  }

  function handleConfirmar() {
    const form = formRef.current;
    if (!form) return;

    const valor = (data.valorCentavos / 100).toFixed(2);
    const set = (name: string, value: string) => {
      const input = form.elements.namedItem(name) as HTMLInputElement | null;
      if (input) input.value = value;
    };

    set("tipo", data.tipo);
    // Sem descrição, vale o nome da categoria/tipo ("Aluguel", "Gorjeta").
    set(
      "descricao",
      data.descricao.trim() ||
        (data.tipo === "DESPESA" ? data.categoria : labelTipoReceita(data.tipoReceita)) ||
        "Lançamento",
    );
    set("valor", valor);
    set("data", dataParaEnvio());
    set("profissionalId", data.profissionalId);
    set("categoria", data.tipo === "DESPESA" ? data.categoria : "");
    set("tipoReceita", data.tipo === "RECEITA" ? data.tipoReceita : "");
    set("fornecedor", data.tipo === "DESPESA" ? data.fornecedor : "");
    set("formaPagamento", data.formaPagamento);
    set("observacao", data.observacao);

    const setFiscal = (name: string, value: string) => {
      const input = form.elements.namedItem(name) as HTMLInputElement | null;
      if (input) input.value = value;
    };

    setFiscal("numeroNF", data.numeroNF);
    setFiscal("cnpjFornecedor", data.cnpjFornecedor);
    setFiscal("cpfPrestador", data.cpfPrestador);

    const dedutivelInput = form.elements.namedItem("dedutivel") as HTMLInputElement;
    if (dedutivelInput) {
      dedutivelInput.value = data.dedutivel ? "on" : "";
    }

    const recorrenteInput = form.elements.namedItem("recorrente") as HTMLInputElement;
    if (recorrenteInput) {
      recorrenteInput.value =
        data.tipo === "DESPESA" && data.recorrente && !isEdit ? "on" : "";
    }

    form.requestSubmit();
  }

  const isReceita = data.tipo === "RECEITA";
  const mudar = (parte: Partial<WizardData>) => {
    setErros({});
    setData((prev) => ({ ...prev, ...parte }));
  };
  // Preencher um dado fiscal já marca a despesa como dedutível.
  const mudarFiscal = (parte: Partial<WizardData>) =>
    setData((prev) => {
      const novo = { ...prev, ...parte };
      return { ...novo, dedutivel: Boolean(novo.numeroNF || novo.cnpjFornecedor || novo.cpfPrestador) || novo.dedutivel };
    });

  return (
    <Janela titulo={isEdit ? "Editar lançamento" : "Novo lançamento"} onClose={handleClose}>
      <div className="grid gap-5">
        <div role="group" aria-label="Entrou ou saiu" className="grid grid-cols-2 gap-2">
          {(
            [
              ["RECEITA", "Entrou"],
              ["DESPESA", "Saiu"],
            ] as const
          ).map(([tipo, nome]) => (
            <button key={tipo} type="button" aria-pressed={data.tipo === tipo} onClick={() => mudar({ tipo })} className="escolha justify-center">
              {nome}
            </button>
          ))}
        </div>

        <div className="text-center">
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            aria-label="Valor"
            value={data.valorCentavos > 0 ? centavosParaInput(data.valorCentavos) : ""}
            onChange={(e) => mudar({ valorCentavos: parseMoedaDigitada(e.target.value) })}
            placeholder="R$ 0,00"
            className="busca-lisa numero-grande w-full bg-transparent py-2 text-center leading-none tracking-[-0.05em] tabular-nums outline-none placeholder:text-aco/50"
          />
          <Erro texto={erros.valor} />
        </div>

        <div>
          <div role="group" aria-label={isReceita ? "De onde veio" : "Com o quê"} className="flex max-h-[13.25rem] flex-wrap justify-center gap-2 overflow-y-auto">
            {isReceita
              ? TIPOS_RECEITA.map((tipo) => (
                  <button key={tipo.value} type="button" aria-pressed={data.tipoReceita === tipo.value} onClick={() => mudar({ tipoReceita: tipo.value })} className="escolha">
                    {tipo.label}
                  </button>
                ))
              : CATEGORIAS_DESPESA_GRUPOS.flatMap((grupo) => grupo.categorias).map((cat) => (
                  <button key={cat} type="button" aria-pressed={data.categoria === cat} onClick={() => mudar({ categoria: cat })} className="escolha">
                    {cat}
                  </button>
                ))}
          </div>
          <Erro texto={erros.tipoReceita ?? erros.categoria} />
        </div>

        <div>
          <input type="text" value={data.descricao} onChange={(e) => mudar({ descricao: e.target.value })} placeholder="Descrição, se quiser" aria-label="Descrição" className={PANEL_INPUT_CLASS} />
          <Erro texto={erros.descricao} />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <input type="date" value={data.data} onChange={(e) => mudar({ data: e.target.value })} aria-label="Data" className={PANEL_INPUT_CLASS} />
            <Erro texto={erros.data} />
          </div>
          <select value={data.formaPagamento} onChange={(e) => mudar({ formaPagamento: e.target.value })} aria-label="Forma de pagamento" className={PANEL_INPUT_CLASS}>
            <option value="">Como pagou</option>
            {FORMAS_PAGAMENTO.map((forma) => (
              <option key={forma.value} value={forma.value}>
                {FORMA_CHIP_LABELS[forma.value]}
              </option>
            ))}
          </select>
        </div>

        {!isReceita && !isEdit ? (
          <div className="rounded-[22px] bg-[var(--trilho)] px-5 py-4">
            <label className="flex cursor-pointer items-center justify-between gap-4 text-[15px]">
              Repete todo mês
              <Switch checked={data.recorrente} onCheckedChange={(recorrente) => mudar({ recorrente })} />
            </label>
            {data.recorrente ? (
              <label className="mt-3 flex items-center justify-between gap-4 text-[15px]">
                Vence no dia
                <input type="number" min="1" max="31" value={data.diaRecorrente} onChange={(e) => mudar({ diaRecorrente: Number(e.target.value) })} className="conta-campo sem-setas w-20 text-center tabular-nums" />
              </label>
            ) : null}
            <Erro texto={erros.diaRecorrente} />
          </div>
        ) : null}

        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1.5 text-[15px] text-aco hover:text-foreground">
            Mais detalhes
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-2 grid gap-2">
            {isReceita ? (
              <select value={data.profissionalId} onChange={(e) => mudar({ profissionalId: e.target.value })} aria-label="Profissional" className={PANEL_INPUT_CLASS}>
                <option value="">Sem profissional</option>
                {profissionais.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input type="text" value={data.fornecedor} onChange={(e) => mudar({ fornecedor: e.target.value })} placeholder="Fornecedor" aria-label="Fornecedor" className={PANEL_INPUT_CLASS} />
                <input type="text" value={data.numeroNF} onChange={(e) => mudarFiscal({ numeroNF: e.target.value })} placeholder="Número da nota" aria-label="Número da nota" className={PANEL_INPUT_CLASS} />
                <input type="text" inputMode="numeric" value={data.cnpjFornecedor} onChange={(e) => mudarFiscal({ cnpjFornecedor: mascaraCnpj(e.target.value) })} placeholder="CNPJ do fornecedor" aria-label="CNPJ do fornecedor" className={PANEL_INPUT_CLASS} />
                <input type="text" inputMode="numeric" value={data.cpfPrestador} onChange={(e) => mudarFiscal({ cpfPrestador: mascaraCpf(e.target.value) })} placeholder="CPF do prestador" aria-label="CPF do prestador" className={PANEL_INPUT_CLASS} />
                <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 px-1 text-[15px]">
                  Desconta no imposto de renda
                  <Switch checked={data.dedutivel} onCheckedChange={(dedutivel) => mudar({ dedutivel })} />
                </label>
              </>
            )}
            <input type="text" value={data.observacao} onChange={(e) => mudar({ observacao: e.target.value })} placeholder="Observação" aria-label="Observação" className={PANEL_INPUT_CLASS} />
          </div>
        </details>

        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            if (validar()) handleConfirmar();
          }}
          className="btn-tinta w-full justify-center"
        >
          {isPending ? "Salvando…" : isEdit ? "Salvar" : isReceita ? "Lançar entrada" : "Lançar saída"}
        </button>
      </div>

      <form ref={formRef} action={formAction} className="hidden">
        {isEdit && movimento ? <input type="hidden" name="id" value={movimento.id} /> : null}
        <input type="hidden" name="tipo" />
        <input type="hidden" name="descricao" />
        <input type="hidden" name="valor" />
        <input type="hidden" name="data" />
        <input type="hidden" name="profissionalId" />
        <input type="hidden" name="categoria" />
        <input type="hidden" name="tipoReceita" />
        <input type="hidden" name="fornecedor" />
        <input type="hidden" name="formaPagamento" />
        <input type="hidden" name="observacao" />
        <input type="hidden" name="recorrente" />
        <input type="hidden" name="numeroNF" />
        <input type="hidden" name="cnpjFornecedor" />
        <input type="hidden" name="cpfPrestador" />
        <input type="hidden" name="dedutivel" />
      </form>
    </Janela>
  );
}

function Erro({ texto }: { texto?: string }) {
  return texto ? <p className="mt-2 text-center text-[15px] text-error">{texto}</p> : null;
}
