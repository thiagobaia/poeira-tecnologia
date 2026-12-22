import {
  mostraFichaClinicaEstetica,
  mostraPacotesVendidosEstetica,
  mostraSessoesPacoteEstetica,
  mostraTaxaRetornoEstetica,
} from "@/lib/estetica";
import { formatarMoeda } from "@/lib/format";
import type { PainelDashboardData } from "@/lib/painel-data";
import {
  DiaCard,
  KpiCard,
  KpiNumero,
  KpiTexto,
  PainelKpiSecao,
  PainelSecaoTitulo,
  ReceitaHojeCard,
} from "@/components/tenant/painel-kpi-card";
import {
  CalendarClock,
  ClipboardList,
  Images,
  Package,
  Percent,
  Repeat,
  Star,
  Ticket,
  UserPlus,
} from "lucide-react";

export function PainelKpiEstetica({
  data,
  subSegmento,
  compacto = false,
}: {
  data: PainelDashboardData;
  subSegmento?: string | null;
  compacto?: boolean;
}) {
  const extras = data.estetica;
  const visivel = {
    taxaRetorno: mostraTaxaRetornoEstetica(subSegmento),
    pacotesVendidos: mostraPacotesVendidosEstetica(subSegmento),
    sessoesRestantes: mostraSessoesPacoteEstetica(subSegmento),
    fichaClinica: mostraFichaClinicaEstetica(subSegmento),
  };
  const pendentes = data.totalAgendamentosPendentes;
  const novas = extras?.clientesNovosMes ?? 0;
  const fichas =
    (extras?.anamnesesPendentes ?? 0) + (extras?.termosPendentes ?? 0);

  const dia = (
    <PainelKpiSecao>
      <DiaCard rotulo="Atendimentos hoje" total={data.hoje.total} hoje={data.hoje} />
      <ReceitaHojeCard receitaHoje={data.receitaHoje} />
      <KpiCard icon={CalendarClock} rotulo="Agendamentos pendentes">
        <KpiNumero vazio={pendentes === 0}>{pendentes}</KpiNumero>
        <KpiTexto>
          {pendentes === 1
            ? "horário confirmado aguardando"
            : "horários confirmados aguardando"}
        </KpiTexto>
      </KpiCard>
      <KpiCard icon={UserPlus} rotulo="Clientes novas no mês">
        <KpiNumero vazio={novas === 0}>{novas}</KpiNumero>
        <KpiTexto>primeiro atendimento neste mês</KpiTexto>
      </KpiCard>
    </PainelKpiSecao>
  );

  if (compacto) return dia;

  const mes = [
    <KpiCard key="semana" icon={CalendarClock} rotulo="Semana e mês">
      <KpiNumero compacto>{extras?.atendimentosMes ?? 0}</KpiNumero>
      <KpiTexto>
        atendimentos no mês · <strong>{extras?.atendimentosSemana ?? 0}</strong>{" "}
        na semana
      </KpiTexto>
    </KpiCard>,
    <KpiCard key="receita" icon={Ticket} rotulo="Receita do mês">
      <KpiNumero compacto>{formatarMoeda(extras?.receitaMes ?? 0)}</KpiNumero>
      <KpiTexto>
        <strong>{formatarMoeda(extras?.receitaSemana ?? 0)}</strong> na semana
        {extras?.ticketMedio != null ? (
          <>
            {" "}
            · ticket <strong>{formatarMoeda(extras.ticketMedio)}</strong>
          </>
        ) : null}
      </KpiTexto>
    </KpiCard>,
    <KpiCard key="avaliacao" icon={Star} rotulo="Avaliação média">
      <KpiNumero compacto vazio={extras?.avaliacaoMedia == null}>
        {extras?.avaliacaoMedia != null ? extras.avaliacaoMedia.toFixed(1) : "—"}
      </KpiNumero>
      <KpiTexto>
        {extras?.avaliacaoMedia != null
          ? "média das avaliações"
          : "sem avaliações ainda"}
      </KpiTexto>
    </KpiCard>,
    <KpiCard key="cancel" icon={Percent} rotulo="Cancelamentos">
      <KpiNumero
        compacto
        vazio={extras?.taxaCancelamento == null}
        className={(extras?.taxaCancelamento ?? 0) >= 15 ? "text-error" : undefined}
      >
        {extras?.taxaCancelamento != null ? `${extras.taxaCancelamento}%` : "—"}
      </KpiNumero>
      <KpiTexto>dos agendamentos do mês</KpiTexto>
    </KpiCard>,
    <KpiCard key="portfolio" icon={Images} rotulo="Portfolio público">
      <KpiNumero compacto vazio={(extras?.portfolioPublico ?? 0) === 0}>
        {extras?.portfolioPublico ?? 0}
      </KpiNumero>
      <KpiTexto>
        {(extras?.portfolioPublico ?? 0) === 0
          ? "nenhum trabalho publicado"
          : extras?.portfolioPublico === 1
            ? "trabalho no seu site"
            : "trabalhos no seu site"}
      </KpiTexto>
    </KpiCard>,
    visivel.taxaRetorno ? (
      <KpiCard key="retorno" icon={Repeat} rotulo="Taxa de retorno">
        <KpiNumero compacto vazio={extras?.taxaRetorno == null}>
          {extras?.taxaRetorno != null ? `${extras.taxaRetorno}%` : "—"}
        </KpiNumero>
        <KpiTexto>clientes que voltaram</KpiTexto>
      </KpiCard>
    ) : null,
    visivel.pacotesVendidos ? (
      <KpiCard key="pacotes" icon={Package} rotulo="Pacotes vendidos">
        <KpiNumero compacto vazio={(extras?.pacotesVendidosMes ?? 0) === 0}>
          {extras?.pacotesVendidosMes ?? 0}
        </KpiNumero>
        <KpiTexto>sessões e planos neste mês</KpiTexto>
      </KpiCard>
    ) : null,
    visivel.sessoesRestantes ? (
      <KpiCard key="sessoes" icon={Package} rotulo="Sessões a realizar">
        <KpiNumero compacto vazio={(extras?.sessoesRestantes ?? 0) === 0}>
          {extras?.sessoesRestantes ?? 0}
        </KpiNumero>
        <KpiTexto>receita já paga, ainda a realizar</KpiTexto>
      </KpiCard>
    ) : null,
    visivel.fichaClinica ? (
      <KpiCard key="fichas" icon={ClipboardList} rotulo="Fichas pendentes">
        <KpiNumero
          compacto
          vazio={fichas === 0}
          className={fichas > 0 ? "text-error" : undefined}
        >
          {fichas}
        </KpiNumero>
        <KpiTexto>
          {`${extras?.anamnesesPendentes ?? 0} anamnese${
            (extras?.anamnesesPendentes ?? 0) === 1 ? "" : "s"
          } · ${extras?.termosPendentes ?? 0} termo${
            (extras?.termosPendentes ?? 0) === 1 ? "" : "s"
          }`}
        </KpiTexto>
      </KpiCard>
    ) : null,
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      {dia}
      <section aria-labelledby="painel-kpi-mes-titulo" className="space-y-4">
        <PainelSecaoTitulo
          id="painel-kpi-mes-titulo"
          eyebrow="Este mês"
          titulo="Indicadores do mês"
        />
        <div className="painel-kpi-grid">{mes}</div>
      </section>
    </div>
  );
}
