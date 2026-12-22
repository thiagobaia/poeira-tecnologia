import {
  mostraFichaClinicaEstetica,
  mostraSessoesPacoteEstetica,
  mostraTaxaRetornoEstetica,
} from "@/lib/estetica";
import type { PlataformaInsightSlot } from "@/lib/servicos-insights";

const MEDIA_RETORNO_SEGMENTO = 40;
const BONUS_RETORNO_ANAMNESE = 25;
const PCT_AGENDAMENTO_FORA_HORARIO = 40;
const ALERTA_CANCELAMENTO_PCT = 15;
const PORTFOLIO_POSITIVO_MIN = 3;

export type PainelEsteticaExtras = {
  clientesNovosMes: number;
  taxaRetorno: number | null;
  avaliacaoMedia: number | null;
  avaliacoes5EstrelasMes: number;
  atendimentosSemana: number;
  atendimentosMes: number;
  receitaSemana: number;
  receitaMes: number;
  taxaCancelamento: number | null;
  taxaCancelamentoMesAnterior: number | null;
  ticketMedio: number | null;
  portfolioPublico: number;
  pacotesVendidosMes: number;
  sessoesRestantes: number;
  sessoesVencendo15d: number;
  anamnesesPendentes: number;
  termosPendentes: number;
  clientesRetornoAgendado: number;
  clientesInativos60d: number;
  agendamentoOnlineAtivo: boolean;
  clientesAtivos: number;
  anamnesesPreenchidas: number;
};

export type EsteticaInsightTipo = "positivo" | "alerta" | "sugestao";

export type EsteticaInsight = PlataformaInsightSlot<{ href?: string }> & {
  tipoVisual: EsteticaInsightTipo;
  rotulo: string;
};

export type EsteticaInsightsData = {
  periodoLabel: string;
  insights: EsteticaInsight[];
};

function slot(
  tipoVisual: EsteticaInsightTipo,
  rotulo: string,
  titulo: string,
  metrica: string,
  explicacao: string,
  acaoSugerida: string,
  href: string,
): EsteticaInsight {
  return {
    modo: "inteligente",
    pronto: true,
    dados: { href },
    titulo,
    metrica,
    explicacao,
    acaoSugerida,
    tipoVisual,
    rotulo,
  };
}

export function computeEsteticaInsights(
  extras: PainelEsteticaExtras,
  subSegmento?: string | null,
): EsteticaInsightsData {
  const positivos: EsteticaInsight[] = [];
  const alertas: EsteticaInsight[] = [];
  const sugestoes: EsteticaInsight[] = [];

  if (
    mostraTaxaRetornoEstetica(subSegmento) &&
    extras.taxaRetorno != null &&
    extras.taxaRetorno >= MEDIA_RETORNO_SEGMENTO
  ) {
    positivos.push(
      slot(
        "positivo",
        "Retorno",
        `Sua taxa de retorno está em ${extras.taxaRetorno}% — acima da média do segmento`,
        `${extras.taxaRetorno}%`,
        `A média de referência do segmento é ${MEDIA_RETORNO_SEGMENTO}%.`,
        "Ver clientes",
        "/clientes",
      ),
    );
  }

  if (extras.avaliacoes5EstrelasMes > 0) {
    const y = extras.avaliacoes5EstrelasMes;
    positivos.push(
      slot(
        "positivo",
        "Avaliações",
        `Você recebeu ${y} ${y === 1 ? "avaliação" : "avaliações"} 5 estrelas este mês`,
        String(y),
        "Clientes satisfeitas fortalecem sua página pública.",
        "Ver avaliações",
        "/avaliacoes",
      ),
    );
  }

  if (extras.clientesRetornoAgendado > 0) {
    const z = extras.clientesRetornoAgendado;
    positivos.push(
      slot(
        "positivo",
        "Retornos",
        `${z} ${z === 1 ? "cliente já agendou" : "clientes já agendaram"} o retorno`,
        String(z),
        "Agenda futura com quem já passou por aqui.",
        "Ver agenda",
        "/agenda",
      ),
    );
  }

  if (extras.portfolioPublico >= PORTFOLIO_POSITIVO_MIN) {
    positivos.push(
      slot(
        "positivo",
        "Portfolio",
        `Seu portfolio tem ${extras.portfolioPublico} trabalhos — isso ajuda a atrair novas clientes`,
        String(extras.portfolioPublico),
        "Trabalhos públicos aparecem na one-page.",
        "Ver portfolio",
        "/catalogo?tab=portfolio",
      ),
    );
  }

  if (mostraFichaClinicaEstetica(subSegmento) && extras.anamnesesPendentes > 0) {
    const x = extras.anamnesesPendentes;
    alertas.push(
      slot(
        "alerta",
        "Anamnese",
        `${x} ${x === 1 ? "cliente não tem" : "clientes não têm"} anamnese preenchida — preencha antes do próximo atendimento`,
        String(x),
        "A ficha de saúde reduz risco e personaliza o cuidado.",
        "Ver clientes",
        "/clientes",
      ),
    );
  }

  if (mostraFichaClinicaEstetica(subSegmento) && extras.termosPendentes > 0) {
    const x = extras.termosPendentes;
    alertas.push(
      slot(
        "alerta",
        "Termos",
        `${x} ${x === 1 ? "cliente está" : "clientes estão"} sem termo assinado`,
        String(x),
        "O aceite com assinatura protege o atendimento.",
        "Ver clientes",
        "/clientes",
      ),
    );
  }

  if (extras.portfolioPublico === 0) {
    alertas.push(
      slot(
        "alerta",
        "Portfolio",
        "Nenhuma foto no portfolio público — adicione seus melhores trabalhos para atrair clientes",
        "0",
        "A vitrine da one-page fica vazia sem trabalhos publicados.",
        "Adicionar trabalho",
        "/catalogo?tab=portfolio",
      ),
    );
  }

  if (extras.clientesInativos60d >= 3) {
    const y = extras.clientesInativos60d;
    alertas.push(
      slot(
        "alerta",
        "Retorno",
        `${y} clientes não voltaram nos últimos 60 dias — que tal uma promoção de retorno?`,
        String(y),
        "Um toque no momento certo reconquista quem sumiu.",
        "Ver clientes",
        "/clientes",
      ),
    );
  }

  if (
    extras.taxaCancelamento != null &&
    extras.taxaCancelamento >= ALERTA_CANCELAMENTO_PCT &&
    (extras.taxaCancelamentoMesAnterior == null ||
      extras.taxaCancelamento > extras.taxaCancelamentoMesAnterior)
  ) {
    alertas.push(
      slot(
        "alerta",
        "Cancelamentos",
        `Taxa de cancelamento subiu para ${extras.taxaCancelamento}% este mês`,
        `${extras.taxaCancelamento}%`,
        "Confirmação e lembretes ajudam a reduzir faltas.",
        "Ver agenda",
        "/agenda",
      ),
    );
  }

  if (mostraSessoesPacoteEstetica(subSegmento) && extras.sessoesVencendo15d > 0) {
    const z = extras.sessoesVencendo15d;
    alertas.push(
      slot(
        "alerta",
        "Pacotes",
        `${z} ${z === 1 ? "sessão de pacote está" : "sessões de pacote estão"} vencendo nos próximos 15 dias`,
        String(z),
        "Receita já paga — vale lembrar a cliente de usar.",
        "Ver pacotes",
        "/clube",
      ),
    );
  }

  if (
    mostraFichaClinicaEstetica(subSegmento) &&
    extras.clientesAtivos >= 3 &&
    extras.anamnesesPreenchidas / extras.clientesAtivos < 0.3
  ) {
    sugestoes.push(
      slot(
        "sugestao",
        "Dica",
        `Dica: clientes que preenchem anamnese têm ${BONUS_RETORNO_ANAMNESE}% mais chance de voltar`,
        `${BONUS_RETORNO_ANAMNESE}%`,
        "Poucas fichas preenchidas ainda — comece pelas próximas atendidas.",
        "Ver clientes",
        "/clientes",
      ),
    );
  }

  if (extras.portfolioPublico === 0) {
    sugestoes.push(
      slot(
        "sugestao",
        "Dica",
        "Adicione antes/depois dos seus melhores trabalhos no portfolio",
        "—",
        "O comparativo visual é o que mais converte na one-page.",
        "Adicionar trabalho",
        "/catalogo?tab=portfolio",
      ),
    );
  }

  if (!extras.agendamentoOnlineAtivo) {
    sugestoes.push(
      slot(
        "sugestao",
        "Dica",
        `Ative o agendamento online na sua página — ${PCT_AGENDAMENTO_FORA_HORARIO}% dos negócios recebem agendamentos fora do horário comercial`,
        `${PCT_AGENDAMENTO_FORA_HORARIO}%`,
        "Com os serviços visíveis, a cliente agenda sozinha.",
        "Ativar na página",
        "/configuracoes?aba=negocio",
      ),
    );
  }

  const escolhidos: EsteticaInsight[] = [];
  for (const lista of [alertas, positivos, sugestoes]) {
    for (const item of lista) {
      if (escolhidos.length >= 4) break;
      if (!escolhidos.some((atual) => atual.titulo === item.titulo)) {
        escolhidos.push(item);
      }
    }
  }

  return { periodoLabel: "Este mês", insights: escolhidos };
}
