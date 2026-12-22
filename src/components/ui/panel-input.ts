/**
 * Padrão compartilhado de inputs normais do painel (claro / escuro / executivo).
 * Não usar em campos especiais: horário, range, color picker, upload, autocomplete, tabela compacta.
 */
export const PANEL_INPUT_CLASS =
  "w-full rounded-2xl border border-concreto/12 bg-surface px-4 py-3 text-[15px] text-foreground outline-none transition-colors placeholder:text-aco/50 focus:border-luz-servico/50 focus:ring-2 focus:ring-luz-servico/10 disabled:cursor-not-allowed disabled:opacity-60";

export const PANEL_TEXTAREA_CLASS = `${PANEL_INPUT_CLASS} resize-y`;

export const PANEL_SELECT_CLASS = `${PANEL_INPUT_CLASS} invalid:text-aco/50`;

export const PANEL_INPUT_READONLY_CLASS =
  "cursor-not-allowed bg-concreto/5 text-muted";
