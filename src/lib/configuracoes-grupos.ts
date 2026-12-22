/** Grupos pelas perguntas do dono, não por assunto técnico. */
export type ConfiguracaoAba = "atendo" | "vendo" | "custa" | "acha" | "conta";

/** Links antigos (?tab=horario, ?tab=plano…) caem no grupo certo. */
export function grupoDaAba(aba: string | null | undefined): ConfiguracaoAba | undefined {
  switch (aba) {
    case "atendo":
    case "vendo":
    case "custa":
    case "acha":
    case "conta":
      return aba;
    case "horario":
    case "folgas":
      return "atendo";
    case "anamnese":
    case "termos":
      return "vendo";
    case "contas":
    case "comissoes":
      return "custa";
    case "negocio":
    case "whatsapp":
    case "faq":
      return "acha";
    case "modulos":
    case "plano":
      return "conta";
    default:
      return undefined;
  }
}
