// Testa tudo no seu computador, com banco próprio e sem instalar Postgres:  node testar.mjs
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";

const WINDOWS = process.platform === "win32";
if (Number(process.versions.node.split(".")[0]) < 22) {
  console.error("Precisa do Node 22 ou mais novo: https://nodejs.org");
  process.exit(1);
}
const rodar = (cmd, args, env = process.env) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: WINDOWS, env });
  if (r.status !== 0) throw new Error(`Parou em: ${cmd} ${args.join(" ")}`);
};
const livre = (porta) => new Promise((resolve) => {
  const s = net.createServer().once("error", () => resolve(false)).once("listening", () => s.close(() => resolve(true)));
  s.listen(porta);
});
async function acharPorta(inicio) {
  for (let p = inicio; p < inicio + 100; p++) if (await livre(p)) return p;
  throw new Error("Nenhuma porta livre.");
}

console.log("1/4 Baixando as peças (só na primeira vez)");
if (!fs.existsSync("node_modules/next")) rodar("npm", ["ci", "--no-audit", "--no-fund"]);
const lib = path.resolve(".local/node_modules/embedded-postgres");
if (!fs.existsSync(lib)) {
  fs.mkdirSync(".local", { recursive: true });
  fs.writeFileSync(".local/package.json", '{"private":true}\n');
  rodar("npm", ["install", "--prefix", ".local", "--no-audit", "--no-fund", "embedded-postgres@17.12.0-beta.19"]);
}
console.log("2/4 Ligando o banco");
const { default: Postgres } = await import(pathToFileURL(path.join(lib, "dist/index.js")).href);

const portaBanco = await acharPorta(54329);
const porta = await acharPorta(3000);
const dados = path.resolve(".local/banco");
const pg = new Postgres({
  databaseDir: dados, user: "postgres", password: "teste", port: portaBanco, persistent: true,
  initdbFlags: ["--encoding=UTF8", ...(WINDOWS ? ["--locale=C"] : [])],
  onLog: () => {},
});
const novo = !fs.existsSync(path.join(dados, "PG_VERSION"));
if (novo) await pg.initialise();
await pg.start();

let app;
let saindo = false;
async function parar(codigo = 0) {
  if (saindo) return;
  saindo = true;
  app?.kill();
  await pg.stop().catch(() => {});
  process.exit(codigo);
}
process.on("SIGINT", () => parar());
process.on("SIGTERM", () => parar());
// A tela de instalação pede para parar por aqui (no Windows não existe sinal).
if (process.env.PELO_INSTALADOR) process.stdin.on("data", (d) => /parar/.test(String(d)) && parar());

try {
  if (novo) await pg.createDatabase("sistema");
  const url = `http://localhost:${porta}`;
  const env = {
    ...process.env, TESTE_LOCAL: "1", DATABASE_URL: `postgresql://postgres:teste@localhost:${portaBanco}/sistema`,
    ROOT_DOMAIN: "localhost", APP_URL: url, NEXT_PUBLIC_APP_URL: url, AUTH_URL: url, AUTH_URL_INTERNAL: url,
  };
  console.log("3/4 Criando o seu admin");
  rodar("npm", ["run", "instalar"], env);
  console.log("4/4 Abrindo o sistema");
  console.log(`\n  Seu sistema: ${url}\n  Seu admin:   ${url}/admin\n  Para parar:  Ctrl+C\n`);
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(porta)], { stdio: "inherit", env });
  app.on("exit", (codigo) => parar(codigo ?? 0));
} catch (erro) {
  console.error(erro.message);
  await parar(1);
}
