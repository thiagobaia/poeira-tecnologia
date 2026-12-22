export type DensidadePainel = "compacto" | "confortavel" | "espacoso";

export type PreferenciasComercial = {
  emailCampanhaAprovada: boolean;
  emailRevisaoSolicitada: boolean;
  /** Copia informativa quando outro Comercial aprova / é notificado. */
  emailCampanhaAprovadaOutros: boolean;
  emailRelatorioSemanal: boolean;
  /** Aviso quando um chamado é encaminhado para o meu balcão. */
  emailChamadoEncaminhado: boolean;
  idioma: string;
  densidade: DensidadePainel;
};

export const PREFS_COMERCIAL_DEFAULT: PreferenciasComercial = {
  emailCampanhaAprovada: true,
  emailRevisaoSolicitada: true,
  emailCampanhaAprovadaOutros: false,
  emailRelatorioSemanal: false,
  emailChamadoEncaminhado: true,
  idioma: "pt-BR",
  densidade: "confortavel",
};

function isDensidade(value: unknown): value is DensidadePainel {
  return value === "compacto" || value === "confortavel" || value === "espacoso";
}

export function parsePreferenciasComercial(
  raw: unknown,
): PreferenciasComercial {
  if (!raw || typeof raw !== "object") return { ...PREFS_COMERCIAL_DEFAULT };
  const o = raw as Record<string, unknown>;
  return {
    emailCampanhaAprovada:
      typeof o.emailCampanhaAprovada === "boolean"
        ? o.emailCampanhaAprovada
        : PREFS_COMERCIAL_DEFAULT.emailCampanhaAprovada,
    emailRevisaoSolicitada:
      typeof o.emailRevisaoSolicitada === "boolean"
        ? o.emailRevisaoSolicitada
        : PREFS_COMERCIAL_DEFAULT.emailRevisaoSolicitada,
    emailCampanhaAprovadaOutros:
      typeof o.emailCampanhaAprovadaOutros === "boolean"
        ? o.emailCampanhaAprovadaOutros
        : PREFS_COMERCIAL_DEFAULT.emailCampanhaAprovadaOutros,
    emailRelatorioSemanal:
      typeof o.emailRelatorioSemanal === "boolean"
        ? o.emailRelatorioSemanal
        : PREFS_COMERCIAL_DEFAULT.emailRelatorioSemanal,
    emailChamadoEncaminhado:
      typeof o.emailChamadoEncaminhado === "boolean"
        ? o.emailChamadoEncaminhado
        : PREFS_COMERCIAL_DEFAULT.emailChamadoEncaminhado,
    idioma:
      typeof o.idioma === "string" && o.idioma.trim()
        ? o.idioma
        : PREFS_COMERCIAL_DEFAULT.idioma,
    densidade: isDensidade(o.densidade)
      ? o.densidade
      : PREFS_COMERCIAL_DEFAULT.densidade,
  };
}
