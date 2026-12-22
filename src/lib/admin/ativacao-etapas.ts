/** Etapas de ativação da conta, em ordem (sem dependência de servidor). */
export const ETAPAS_ATIVACAO = [
  "cadastrou",
  "servicos",
  "profissionais",
  "horarios",
  "primeiro_agendamento",
  "pagou",
] as const;

export type EtapaAtivacao = (typeof ETAPAS_ATIVACAO)[number];

export const ETAPA_ATIVACAO_LABEL: Record<EtapaAtivacao, string> = {
  cadastrou: "Cadastro",
  servicos: "Serviços",
  profissionais: "Profissionais",
  horarios: "Horários",
  primeiro_agendamento: "1º agendamento",
  pagou: "Pagou",
};

/** Etapas em que a conta ainda não configurou o básico. */
export const ETAPAS_SEM_CONFIGURACAO: readonly EtapaAtivacao[] = [
  "cadastrou",
  "servicos",
  "profissionais",
  "horarios",
];
