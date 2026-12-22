/**
 * Card "Dica da Poeira Tecnologia" do painel: uma dica por vez, a primeira regra que
 * bater (a ordem é a prioridade). Função pura — os números vêm prontos.
 */

export type DicaPlataformaEntrada = {
  /** Hora atual no fuso da barbearia (0–23). */
  horaAtual: number;
  atendimentosHoje: number;
  atendimentosOntem: number;
  /** Já tinha registro antes de hoje (conta nova não tem "ontem"). */
  registrouAntesDeHoje: boolean;
  receitaSemana: number;
  /** Receita da semana passada até o mesmo dia da semana. */
  receitaSemanaPassada: number;
  meta: { nome: string; valorTotal: number; acumulado: number } | null;
  clientesNaoVoltaram: number;
  servicoMaisLucrativo: string | null;
  /** Pet shop: textos com tutor e pet no lugar de cliente e barba. */
  pet?: boolean;
  /** Estética: antes e depois, pacotes e home care no lugar de barba. */
  estetica?: boolean;
};

export type DicaPlataforma = {
  texto: string;
  botao?: { rotulo: string; acao: "registrar-ontem" };
};

const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const reais = (v: number) => `R$ ${inteiro.format(Math.round(v))}`;

export function dicaPlataforma(e: DicaPlataformaEntrada): DicaPlataforma {
  // Conta sem nenhum registro: cria expectativa pro dia 7.
  if (e.atendimentosHoje === 0 && !e.registrouAntesDeHoje) {
    return {
      texto:
        "Dica: registre pelo menos 1 semana de atendimentos. No dia 7, o sistema te mostra qual dia da semana dá mais lucro.",
    };
  }

  if (e.atendimentosHoje === 0 && e.horaAtual >= 12) {
    return {
      texto:
        e.pet
          ? "Dia tranquilo? Posta um stories de um pet cheiroso que passou por aqui. Tutor vê e agenda."
          : e.estetica
            ? "Dia tranquilo? Posta um antes e depois no stories com o seu link. Cliente vê e agenda."
            : "Dia tranquilo? Posta um stories da barbearia — cliente vê e aparece.",
    };
  }

  if (e.atendimentosOntem === 0 && e.registrouAntesDeHoje) {
    return {
      texto:
        "Ontem foi folga? Se atendeu e não registrou, registra agora pra manter o controle.",
      ...(e.pet
        ? {}
        : { botao: { rotulo: "Registrar atendimento de ontem", acao: "registrar-ontem" as const } }),
    };
  }

  if (e.meta && e.meta.valorTotal > 0) {
    const falta = e.meta.valorTotal - e.meta.acumulado;
    if (falta > 0 && falta < e.meta.valorTotal * 0.2) {
      return { texto: `Faltam ${reais(falta)} pra ${e.meta.nome}. Tá quase!` };
    }
  }

  if (e.receitaSemanaPassada > 0 && e.receitaSemana > e.receitaSemanaPassada) {
    const pct = Math.round(
      ((e.receitaSemana - e.receitaSemanaPassada) / e.receitaSemanaPassada) * 100,
    );
    return { texto: `Essa semana tá ${pct}% acima da passada. Mantém o ritmo!` };
  }

  if (e.receitaSemanaPassada > 0 && e.receitaSemana < e.receitaSemanaPassada) {
    return {
      texto:
        e.pet
          ? "Semana um pouco mais lenta. Que tal oferecer hidratação junto com o banho pra aumentar o ticket?"
          : e.estetica
            ? "Semana um pouco mais lenta. Ofereça um pacote de sessões pra quem já é cliente: dinheiro adiantado e retorno garantido."
            : "Semana um pouco mais lenta. Que tal oferecer barba como combo pra aumentar o ticket?",
    };
  }

  if (e.clientesNaoVoltaram > 0) {
    const n = e.clientesNaoVoltaram;
    return {
      texto: e.pet
        ? `Tem ${n} ${n === 1 ? "tutor que veio uma vez e não voltou" : "tutores que vieram uma vez e não voltaram"}. Mandar mensagem pode trazer o pet de volta.`
        : `Tem ${n} ${n === 1 ? "cliente que veio uma vez e não voltou" : "clientes que vieram uma vez e não voltaram"}. Mandar mensagem pode trazer de volta.`,
    };
  }

  if (e.servicoMaisLucrativo) {
    return {
      texto: `Seu serviço mais lucrativo é ${e.servicoMaisLucrativo}. Divulgar ele aumenta seu ticket.`,
    };
  }

  return {
    texto:
      "Cada atendimento registrado é mais clareza sobre o seu negócio. Continua.",
  };
}
