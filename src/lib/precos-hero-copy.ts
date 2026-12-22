import type { EstadoContaCanonico } from "@/lib/estado-conta-canonico";
import { formatarData } from "@/lib/format";

export type PrecosHeroCopy = {
  titulo: string;
  subtitulo: string;
  /** Pitch de trial — só visitante anônimo e TRIAL. */
  subtexto: string | null;
};

const SUBTEXTO_TRIAL =
  "Coloque sua operação no piloto automático e veja a diferença antes de assinar qualquer coisa.";

function rotuloDias(n: number): string {
  return n === 1 ? "1 dia" : `${n} dias`;
}

export type PrecosHeroCopyInput = {
  /** null = visitante não logado */
  estado: EstadoContaCanonico | null;
  diasTrial: number;
  diasRestantesTrial?: number | null;
  planoNome?: string | null;
  acessoAte?: Date | null;
};

/**
 * Título / subtítulo / subtexto do hero de /precos conforme estado canônico.
 */
export function copyHeroPrecos(input: PrecosHeroCopyInput): PrecosHeroCopy {
  const { estado, diasTrial } = input;

  if (estado == null) {
    return {
      titulo: "Escolha o plano ideal para o seu negócio",
      subtitulo: `Teste grátis por ${diasTrial} dias. Sem cartão. Só paga se gostar.`,
      subtexto: SUBTEXTO_TRIAL,
    };
  }

  switch (estado) {
    case "TRIAL": {
      const dias = input.diasRestantesTrial;
      const subtitulo =
        dias != null && dias >= 0
          ? `Você está no período de teste — faltam ${rotuloDias(dias)}. Escolha um plano para continuar após o trial.`
          : "Você está no período de teste. Escolha um plano para continuar após o trial.";
      return {
        titulo: "Escolha seu plano",
        subtitulo,
        subtexto: SUBTEXTO_TRIAL,
      };
    }
    case "ATIVO": {
      const nome = input.planoNome?.trim() || "atual";
      return {
        titulo: "Gerencie seu plano",
        subtitulo: `Você está no plano ${nome}. Veja o que cada plano oferece e faça upgrade quando quiser.`,
        subtexto: null,
      };
    }
    case "CANCELADO_COM_ACESSO": {
      const data = input.acessoAte ? formatarData(input.acessoAte) : null;
      return {
        titulo: "Reative seu plano",
        subtitulo: data
          ? `Seu plano foi cancelado mas você ainda tem acesso até ${data}. Escolha um plano para continuar sem interrupção.`
          : "Seu plano foi cancelado mas você ainda tem acesso. Escolha um plano para continuar sem interrupção.",
        subtexto: null,
      };
    }
    case "VENCIDO":
    case "CANCELADO":
    case "NENHUM_PLANO":
      return {
        titulo: "Volte para a Poeira Tecnologia",
        subtitulo: "Escolha um plano e retome sua operação de onde parou.",
        subtexto: null,
      };
    case "RECUSADO":
      return {
        titulo: "Escolha seu plano",
        subtitulo:
          "Houve um problema com seu pagamento anterior. Escolha um plano para tentar novamente.",
        subtexto: null,
      };
    case "AGUARDANDO_PIX":
    case "AGUARDANDO_CONFIRMACAO":
      return {
        titulo: "Pagamento em processamento",
        subtitulo:
          "Estamos aguardando a confirmação do seu pagamento. Você será notificado quando for aprovado.",
        subtexto: null,
      };
    case "PROVISORIO":
      return {
        titulo: "Escolha seu plano",
        subtitulo:
          "Seu acesso provisório está ativo enquanto processamos o pagamento.",
        subtexto: null,
      };
    default: {
      const _exhaustive: never = estado;
      void _exhaustive;
      return {
        titulo: "Escolha o plano ideal para o seu negócio",
        subtitulo: `Teste grátis por ${diasTrial} dias. Sem cartão. Só paga se gostar.`,
        subtexto: SUBTEXTO_TRIAL,
      };
    }
  }
}
