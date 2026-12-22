/** Código estável para o frontend (HTTP 409). */
export const PROCESSO_FINANCEIRO_ABERTO = "PROCESSO_FINANCEIRO_ABERTO" as const;

/** Toast / mensagem pt-BR quando já existe processo aberto. */
export const MSG_PROCESSO_FINANCEIRO_ABERTO =
  "Você já tem um pagamento em andamento. Aguarde a confirmação ou use Atualizar.";

/**
 * Idade mínima do claim ABERTO **sem** payment/preapproval no MP para liberar
 * como órfão abandonado (`liberarSemRecursoMp`).
 *
 * Com recurso cobrável (payment/preapproval), a reconciliação via GET roda
 * sempre — terminal encerra na hora, independente desta idade.
 * Nunca libera só por tempo: exige GET confirmando terminal / inexistente.
 */
export const CLAIM_ORFAO_IDADE_MINUTOS = 30;
