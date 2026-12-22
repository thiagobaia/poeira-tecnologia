"use client";

import type { ApresentacaoBillingUi } from "@/lib/apresentacao-billing";
import { formatarMoeda } from "@/lib/format";
import type { ReactNode } from "react";
import { CreditCard, History, Wallet } from "lucide-react";

type HeroResumoBillingProps = {
  apresentacao: ApresentacaoBillingUi;
  valorMensal: number;
  nomePlano?: string | null;
  dataRenovacao?: string | null;
  metodoPagamento?: "CARTAO" | "PIX" | "BOLETO" | null;
  onIrParaPlano: () => void;
  /** Botão principal ao lado (ex.: "Escolher plano" no teste). */
  acao?: ReactNode;
};

/**
 * Resumo do topo do dashboard (Início) — mesma precedência do Meu Plano.
 */
export function HeroResumoBilling({
  apresentacao,
  valorMensal,
  nomePlano,
  dataRenovacao,
  metodoPagamento,
  onIrParaPlano,
  acao,
}: HeroResumoBillingProps) {
  let titulo = "Escolha um plano";
  let metrica: string | undefined;
  let contexto = "Ver planos disponíveis";
  let rotulo = "Plano";

  switch (apresentacao.modo) {
    case "tentativa_em_curso":
      rotulo = "Pagamento";
      titulo = "Estamos processando seu pagamento";
      contexto = "Ver detalhes em Meu Plano";
      break;
    case "plano_ativo": {
      rotulo = "Assinatura";
      titulo = nomePlano?.trim() || "Plano ativo";
      metrica = `${formatarMoeda(valorMensal)}/mês`;
      const metodo =
        metodoPagamento === "PIX"
          ? "Pix"
          : metodoPagamento === "BOLETO"
            ? "boleto"
            : "cartão";
      contexto = dataRenovacao
        ? `Próxima cobrança em ${new Date(dataRenovacao).toLocaleDateString("pt-BR")} · ${metodo}`
        : `Cobrança via ${metodo}`;
      break;
    }
    case "trial":
      rotulo = "Teste";
      titulo =
        apresentacao.diasRestantes === 1
          ? "1 dia restante"
          : `${apresentacao.diasRestantes} dias restantes`;
      metrica =
        apresentacao.diasRestantes === 1
          ? "1 dia"
          : `${apresentacao.diasRestantes} dias`;
      contexto = `Expira em ${new Date(apresentacao.trialExpiraEm).toLocaleDateString("pt-BR")}`;
      break;
    case "cancelado_com_acesso":
      rotulo = "Acesso";
      titulo = "Assinatura cancelada";
      metrica =
        apresentacao.diasRestantes === 1
          ? "1 dia"
          : `${apresentacao.diasRestantes} dias`;
      contexto = `Acesso ao ${apresentacao.planoAnterior.nome} até ${new Date(apresentacao.acessoAte).toLocaleDateString("pt-BR")}. Ver detalhes em Meu Plano`;
      break;
    case "tentativa_falhou_com_acesso":
      rotulo = "Acesso";
      titulo = "Última tentativa falhou";
      metrica =
        apresentacao.diasRestantes === 1
          ? "1 dia"
          : `${apresentacao.diasRestantes} dias`;
      contexto = "Ver detalhes em Meu Plano";
      break;
    case "sem_plano":
      rotulo = "Plano";
      titulo = "Escolha um plano";
      contexto = "Comece escolhendo um plano em Meu Plano";
      break;
  }

  const Icone =
    apresentacao.modo === "plano_ativo"
      ? Wallet
      : apresentacao.modo === "tentativa_em_curso"
        ? History
        : CreditCard;

  return (
    <section
      className="conta-cartao flex flex-wrap items-center gap-x-5 gap-y-4 p-5 sm:p-6"
      aria-label="Resumo da assinatura"
      data-apresentacao-modo={apresentacao.modo}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground/[0.06] text-foreground" aria-hidden>
        <Icone className="size-5" />
      </span>
      <div className="min-w-[min(100%,14rem)] flex-1">
        <p className="text-sm text-muted">{rotulo}</p>
        <p className="font-semibold text-foreground">
          {titulo}
          {metrica && metrica !== titulo && !titulo.startsWith(metrica) ? (
            <span className="font-normal text-muted"> · {metrica}</span>
          ) : null}
        </p>
        <p className="mt-0.5 text-sm text-muted">{contexto}</p>
      </div>
      {acao}
      <button type="button" onClick={onIrParaPlano} className="conta-botao conta-botao--claro">
        Ver meu plano
      </button>
    </section>
  );
}
