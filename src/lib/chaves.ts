import "server-only";

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * As chaves que o dono liga pelo painel (Admin > Conexões). Moram no .env e valem na hora, sem reinstalar.
 * O nome vem por variável de propósito: escrito direto, o Next trocaria as NEXT_PUBLIC_ pelo valor do build.
 */
const PERMITIDAS = [
  "MP_ACCESS_TOKEN", "NEXT_PUBLIC_MP_PUBLIC_KEY", "MP_WEBHOOK_SECRET", "RESEND_API_KEY", "ANTHROPIC_API_KEY",
  "NEXT_PUBLIC_HCAPTCHA_SITE_KEY", "HCAPTCHA_SECRET_KEY",
  "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_DCV_TARGET",
] as const;
export type NomeChave = (typeof PERMITIDAS)[number];

const DE_EXEMPLO = /^(re_configure|10000000-ffff|0x0+$)/;

export function chave(nome: NomeChave): string {
  const v = process.env[nome]?.trim() ?? "";
  return DE_EXEMPLO.test(v) ? "" : v;
}

/** Grava no .env e passa a valer já. A marca "# painel" avisa o instalador para não trocar numa atualização. */
export function salvarChaves(novas: Partial<Record<NomeChave, string>>) {
  const atalho = path.join(process.cwd(), ".env");
  // No Docker o .env é um atalho para o volume: escreve no arquivo de verdade.
  const arquivo = existsSync(atalho) ? realpathSync(atalho) : atalho;
  let texto = existsSync(arquivo) ? readFileSync(arquivo, "utf8") : "";
  const limpas: [NomeChave, string][] = [];
  for (const [nome, bruto] of Object.entries(novas) as [NomeChave, string][]) {
    if (!PERMITIDAS.includes(nome)) throw new Error("Chave desconhecida.");
    const valor = bruto.trim();
    if (!/^[\w.:/+=-]{0,400}$/.test(valor)) throw new Error("A chave tem caractere que não devia.");
    limpas.push([nome, valor]);
    const linha = valor ? `${nome}="${valor}" # painel` : `# ${nome}=`;
    const existe = new RegExp(`^(# *)?${nome}=.*$`, "m");
    texto = existe.test(texto) ? texto.replace(existe, () => linha) : `${texto.replace(/\n*$/, "\n")}${linha}\n`;
  }
  writeFileSync(arquivo, texto, { mode: 0o600 });
  for (const [nome, valor] of limpas) {
    if (valor) process.env[nome] = valor;
    else delete process.env[nome];
  }
}
