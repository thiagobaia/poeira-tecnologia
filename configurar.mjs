// O que ficou para depois:  node configurar.mjs   (Enter mantém o que está)
import fs from "node:fs";
import readline from "node:readline/promises";

const CAMPOS = [
  ["MP_ACCESS_TOKEN", "Mercado Pago: access token"],
  ["NEXT_PUBLIC_MP_PUBLIC_KEY", "Mercado Pago: public key"],
  ["MP_WEBHOOK_SECRET", "Mercado Pago: segredo do webhook"],
  ["RESEND_API_KEY", "Resend: API key (e-mails)"],
  ["NEXT_PUBLIC_HCAPTCHA_SITE_KEY", "hCaptcha: site key"],
  ["HCAPTCHA_SECRET_KEY", "hCaptcha: secret"],
  ["ANTHROPIC_API_KEY", "Claude: API key (IA, opcional)"],
  ["CLOUDFLARE_API_TOKEN", "Cloudflare for SaaS: API token (domínio próprio dos clientes, opcional)"],
  ["CLOUDFLARE_ZONE_ID", "Cloudflare for SaaS: Zone ID"],
  ["CLOUDFLARE_ACCOUNT_ID", "Cloudflare for SaaS: Account ID"],
  ["CLOUDFLARE_DCV_TARGET", "Cloudflare for SaaS: alvo de validação (….dcv.cloudflare.com)"],
];
// Vêm prontas com a compra: não se pergunta, só se leva junto.
const DA_COMPRA = [["ATUALIZACOES_URL"], ["ATUALIZACOES_ACESSO"]];
// Usado pelo instalador: leva as chaves novas para o .env que já está na VPS, sem tocar no resto.
if (process.argv[2] === "--aplicar") {
  const [de, para] = process.argv.slice(3);
  const novo = fs.readFileSync(de, "utf8");
  let alvo = fs.readFileSync(para, "utf8");
  for (const [chave] of [...CAMPOS, ...DA_COMPRA]) {
    const linha = novo.match(new RegExp(`^${chave}="?(?!re_configure)[^"\\s].*$`, "m"))?.[0];
    if (!linha) continue;
    // Ligada em Admin > Conexões: a do painel é a mais nova, não volta para a antiga.
    if (new RegExp(`^${chave}=.*# painel$`, "m").test(alvo)) continue;
    const existe = new RegExp(`^(# *)?${chave}=.*$`, "m");
    alvo = existe.test(alvo) ? alvo.replace(existe, () => linha) : `${alvo.replace(/\n*$/, "\n")}${linha}\n`;
  }
  fs.writeFileSync(para, alvo);
  process.exit(0);
}

const arquivo = [".env", "configuracao.env"].find((f) => fs.existsSync(f)) ?? ".env";
let texto = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, "utf8") : "";
const perguntar = readline.createInterface({ input: process.stdin, output: process.stdout });
const respostas = perguntar[Symbol.asyncIterator]();
for (const [chave, nome] of CAMPOS) {
  const tem = new RegExp(`^${chave}="?(?!re_configure)[^"\\s]`, "m").test(texto);
  process.stdout.write(`${nome}${tem ? " [já tem]" : ""}: `);
  const { value, done } = await respostas.next();
  if (done) break;
  const valor = value.trim().replace(/["'`$\\\s]/g, "");
  if (!valor) continue;
  const linha = `${chave}="${valor}"`;
  const existe = new RegExp(`^(# *)?${chave}=.*$`, "m");
  texto = existe.test(texto) ? texto.replace(existe, () => linha) : `${texto.replace(/\n*$/, "\n")}${linha}\n`;
}
perguntar.close();
fs.writeFileSync(arquivo, texto, { mode: 0o600 });
console.log("\nSalvo. Já está no ar? Rode node subir.mjs de novo: as chaves vão junto.");
