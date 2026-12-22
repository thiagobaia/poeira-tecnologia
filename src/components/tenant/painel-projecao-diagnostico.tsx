import {
  KpiCard,
  KpiNota,
  KpiNumero,
  PainelSecaoTitulo,
} from "@/components/tenant/painel-kpi-card";
import {
  calcularDiagnostico,
  reais,
  reais1,
  type RespostasDiagnostico,
} from "@/lib/diagnostico-barbearia";
import { CircleDollarSign, Receipt, TrendingUp } from "lucide-react";

/**
 * Números estimados no diagnóstico da landing, até o painel ter dados reais
 * pra comparar. Mesmo cálculo da tela de resultado.
 */
export function PainelProjecaoDiagnostico({
  respostas,
  compacto = false,
  lucroReal = null,
}: {
  respostas: RespostasDiagnostico;
  /** Versão de coluna lateral (painel "dinheiro primeiro"). */
  compacto?: boolean;
  /**
   * Lucro real do mês (receitas − despesas). Só vem depois de 30 dias de conta
   * com movimento no mês; aí o card troca a projeção pelo número real.
   */
  lucroReal?: number | null;
}) {
  const c = calcularDiagnostico(respostas);

  if (compacto && lucroReal !== null) {
    const base = Math.abs(c.lucroEstimado);
    const diff = base > 0 ? Math.round(((lucroReal - c.lucroEstimado) / base) * 100) : null;
    return (
      <div className="text-center">
        <p className="plataforma-rotulo justify-center">Seu mês</p>
        <p className="mt-2 text-base text-aco">Seu lucro real este mês</p>
        <p
          className={`mt-1 text-3xl font-bold tabular-nums ${lucroReal < 0 ? "plataforma-texto-perigo" : "plataforma-texto-sucesso"}`}
        >
          {reais(lucroReal)}
        </p>
        {diff !== null ? (
          <p className="mt-1 text-sm text-aco">
            vs projeção:{" "}
            <strong
              className={`tabular-nums ${diff >= 0 ? "plataforma-texto-sucesso" : "plataforma-texto-perigo"}`}
            >
              {diff > 0 ? "+" : ""}
              {diff}%
            </strong>
          </p>
        ) : null}
        <p className="mt-3 text-xs text-aco">
          Projeção inicial: <span className="tabular-nums">{reais(c.lucroEstimado)}</span>
        </p>
      </div>
    );
  }

  if (compacto) {
    return (
      <div className="text-center">
        <p className="plataforma-rotulo justify-center">Seu diagnóstico</p>
        <p className="mt-2 text-xl font-bold leading-snug text-foreground">
          {c.lucroEstimado > 0 ? (
            <>
              Sua barbearia deveria lucrar{" "}
              <span className="tabular-nums plataforma-texto-sucesso">
                {reais(c.lucroEstimado)}/mês
              </span>
            </>
          ) : (
            <>
              Pelo que você informou, sua barbearia fecha o mês em{" "}
              <span className="tabular-nums plataforma-texto-perigo">
                {reais(c.lucroEstimado)}
              </span>
            </>
          )}
        </p>
        <p className="mt-1.5 text-sm text-aco">
          Baseado no que você informou. Registre atendimentos pra descobrir o
          número real.
        </p>
        <dl className="mt-4 space-y-2 text-left text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-aco">Faturamento/mês</dt>
            <dd className="font-semibold tabular-nums text-foreground">{reais(c.faturamentoMes)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-aco">Custos/mês</dt>
            <dd className="font-semibold tabular-nums text-foreground">{reais(c.custosTotais)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-aco">Lucro estimado</dt>
            <dd
              className={`font-semibold tabular-nums ${c.lucroEstimado < 0 ? "plataforma-texto-perigo" : "plataforma-texto-sucesso"}`}
            >
              {reais(c.lucroEstimado)}
            </dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <section aria-labelledby="painel-projecao-titulo" className="space-y-4">
      <PainelSecaoTitulo
        id="painel-projecao-titulo"
        eyebrow="Seu diagnóstico"
        titulo="Projeção do diagnóstico"
        descricao="O que você estimou antes de entrar. Registre os atendimentos e compare com o número real."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard icon={CircleDollarSign} rotulo="Faturamento estimado">
          <KpiNumero>{reais(c.faturamentoMes)}</KpiNumero>
          <KpiNota>
            {reais(c.faturamentoDia)}/dia × {respostas.diasSemana} dias × 4,3 semanas
          </KpiNota>
        </KpiCard>
        <KpiCard icon={Receipt} rotulo="Custos estimados">
          <KpiNumero>{reais(c.custosTotais)}</KpiNumero>
          <KpiNota>
            Aluguel {reais(respostas.aluguel)} + operacional{" "}
            {reais(c.custosOperacionais)}
          </KpiNota>
        </KpiCard>
        <KpiCard icon={TrendingUp} rotulo="Lucro estimado" destaque>
          <KpiNumero
            className={c.lucroEstimado < 0 ? "plataforma-texto-perigo" : "plataforma-texto-sucesso"}
          >
            {reais(c.lucroEstimado)}
          </KpiNumero>
          <KpiNota>{reais1(c.lucroPorHora)}/hora trabalhada</KpiNota>
        </KpiCard>
      </div>
    </section>
  );
}
