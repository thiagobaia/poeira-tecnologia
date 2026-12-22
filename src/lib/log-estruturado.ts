/**
 * Log estruturado (JSON em uma linha) — erros e eventos operacionais.
 * Não inclui dados sensíveis (cartão, tokens, assinaturas).
 */

type NivelLog = "info" | "warn" | "error";

export type CamposLog = Record<
  string,
  string | number | boolean | null | undefined
>;

const CAMPOS_SENSIVEIS = new Set([
  "authorization",
  "card",
  "card_number",
  "cvv",
  "security_code",
  "token",
  "access_token",
  "secret",
  "x-signature",
  "assinatura",
  "senha",
  "password",
]);

function sanitizarCampos(campos?: CamposLog): CamposLog | undefined {
  if (!campos) return undefined;
  const out: CamposLog = {};
  for (const [k, v] of Object.entries(campos)) {
    if (CAMPOS_SENSIVEIS.has(k.toLowerCase())) continue;
    if (v === undefined) continue;
    out[k] = v;
  }
  return out;
}

export function logEstruturado(
  nivel: NivelLog,
  evento: string,
  campos?: CamposLog,
): void {
  const linha = JSON.stringify({
    ts: new Date().toISOString(),
    nivel,
    evento,
    ...sanitizarCampos(campos),
  });

  if (nivel === "error") {
    console.error(linha);
  } else if (nivel === "warn") {
    console.warn(linha);
  } else {
    console.log(linha);
  }
}

export function logInfo(evento: string, campos?: CamposLog): void {
  logEstruturado("info", evento, campos);
}

export function logWarn(evento: string, campos?: CamposLog): void {
  logEstruturado("warn", evento, campos);
}

export function logErro(evento: string, campos?: CamposLog): void {
  logEstruturado("error", evento, campos);
}

export function mensagemErroSegura(err: unknown): string {
  if (err instanceof Error) {
    return err.message.slice(0, 500);
  }
  return String(err).slice(0, 500);
}
