// Assistente de instalação. Abra pelo instalar.cmd (Windows) ou bash instalar.sh (Mac e Linux).
//   node assistente.mjs              → abre a instalação no navegador
//   node assistente.mjs --terminal   → a mesma coisa, só com texto
//   node assistente.mjs --conferir   → só confere
//   node assistente.mjs --testar | --docker | --vps IP | --chaves
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";

process.chdir(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")));
const WINDOWS = process.platform === "win32";
const MAC = process.platform === "darwin";
const GUIA = path.resolve("GUIA-DE-INSTALACAO.html");
const LOG = "instalacao.log";
const cor = (n, t) => (process.stdout.isTTY ? `\x1b[${n}m${t}\x1b[0m` : t);
let itens = [];
const anotar = (estado, texto) => itens.push({ estado, texto });
const ok = (t) => (anotar("ok", t), console.log(`  ${cor(32, "✓")} ${t}`));
const aviso = (t) => (anotar("aviso", t), console.log(`  ${cor(33, "!")} ${t}`));
const falha = (t) => (anotar("falha", t), console.log(`  ${cor(31, "✗")} ${t}`));
// O registro vai para o suporte: senha e chave não podem ir junto.
const SEGREDOS = /\b(?:APP_USR|TEST)-[\w-]{8,}|\bre_[\w-]{8,}|\bsk-ant-[\w-]+|\bES_[\w-]{8,}|\b0x[0-9a-f]{40}\b|\b[0-9a-f]{64}\b|(?<=postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+/gi;
const registrar = (d) => fs.appendFileSync(LOG, String(d).replace(/(Senha:\s+)(?!a que)\S+/g, "$1••••••").replace(SEGREDOS, "••••••").replace(/(ƒ \w+)\(.*\)/g, "$1()"));
const titulo = (t) => console.log(`\n  ${cor(1, t)}`);
fs.appendFileSync(LOG, `\n=== ${new Date().toISOString()} ${process.platform} ${os.release()} node ${process.version}\n`);

function saida(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", shell: WINDOWS, timeout: 20000 });
  return r.status === 0 ? `${r.stdout}`.trim() : null;
}
const maior = (a, b) => {
  const [x, y] = [a, b].map((v) => v.replace(/^v/, "").split(".").map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};
const livre = (porta) => new Promise((ok) => {
  const s = net.createServer().once("error", () => ok(false)).once("listening", () => s.close(() => ok(true)));
  s.listen(porta);
});

/** Erros conhecidos: o que aconteceu, em português, e o que fazer. */
const ERROS = [
  [/EADDRINUSE|address already in use|port is already allocated/i, "porta-ocupada", "A porta já está em uso por outro programa.", "Feche o outro sistema que estiver rodando (ou reinicie o computador) e tente de novo. No Docker: PORTA=3001 docker compose up -d"],
  [/ENOSPC|no space left on device/i, "sem-espaco", "Acabou o espaço em disco.", "Libere pelo menos 5 GB e rode de novo. No Docker: docker system prune"],
  [/heap out of memory|ENOMEM|Killed\b|exit code 137/i, "sem-memoria", "Faltou memória para montar o sistema.", "Feche programas pesados. Na VPS, use 4 GB de RAM ou mais (o instalador cria memória extra sozinho). No Docker Desktop: Settings → Resources → Memory 6 GB."],
  [/ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN|network|registry\.npmjs\.org/i, "sem-internet", "Não consegui baixar da internet.", "Confira a conexão (e VPN/proxy da empresa) e rode de novo: ele continua de onde parou."],
  [/Permission denied \((?:publickey|password)|Permission denied, please try again|Connection refused|Could not resolve hostname|Connection timed out/i, "ssh", "Não consegui entrar na VPS.", "Confira o IP e a senha. São os mesmos que você usa para entrar em root no painel do provedor."],
  [/EPERM|EBUSY|operation not permitted/i, "permissao", "O Windows bloqueou um arquivo.", "Tire a pasta do OneDrive/Área de Trabalho sincronizada (ex.: C:\\sistemas\\meu-sistema), pause o antivírus por um instante e rode de novo."],
  [/EACCES|permission denied/i, "permissao", "Sem permissão para mexer em um arquivo ou pasta.", "Não use uma pasta de sistema. Mova o projeto para dentro da sua pasta de usuário. No Linux, o Docker pede: sudo usermod -aG docker $USER (e entre de novo)."],
  [/Cannot connect to the Docker daemon|docker daemon is not running|error during connect|pipe\/docker_engine/i, "docker-parado", "O Docker está instalado, mas não está ligado.", MAC ? "Abra o Docker Desktop (ou rode: colima start) e espere ficar verde." : "Abra o Docker Desktop e espere ficar 'Engine running'."],
  [/P1001|Can't reach database server|ECONNREFUSED.*5432/i, "banco", "O sistema não achou o banco de dados.", "No teste do computador, rode de novo (o banco sobe junto). Na VPS/Docker: confira o DATABASE_URL no .env."],
  [/REMOTE HOST IDENTIFICATION HAS CHANGED|Host key verification failed/i, "ssh", "Esta VPS foi reinstalada e o seu computador estranhou.", "No terminal, rode ssh-keygen -R com o IP da VPS e tente de novo."],
  [/Este pacote foi montado para/, "vps", "O domínio é diferente do que está no pacote.", "Use o domínio que você escolheu na montagem, ou baixe de novo com o domínio novo."],
  [/Este instalador é para Ubuntu 24\.04/, "ubuntu", "A VPS não é Ubuntu 24.04.", "Reinstale a VPS com Ubuntu 24.04 no painel do provedor, ou use o caminho Docker (funciona em qualquer Linux)."],
];

function achar(texto) {
  const [, ancora, oque, fazer] = ERROS.find(([re]) => re.test(texto)) ?? [];
  return oque ? { ancora, oque, fazer } : { ancora: "", oque: "Parou com um erro que não reconheci.", fazer: "Tente de novo. Se parar no mesmo lugar, mande o registro para o suporte." };
}

function explicar(texto) {
  const { ancora, oque, fazer } = achar(texto);
  console.log();
  if (ancora) {
    falha(oque);
    console.log(`    O que fazer: ${fazer}`);
    console.log(`    Passo a passo: abra ${GUIA} (parte "${ancora}")`);
  } else {
    falha("Parou com um erro que não reconheci.");
  }
  console.log(`    O registro completo ficou em ${path.resolve(LOG)}: mande esse arquivo no suporte.`);
}

/** Roda mostrando tudo na tela e guardando o fim, para explicar o erro se parar. */
function rodar(cmd, args, { env } = {}) {
  return new Promise((resolve) => {
    let fim = "";
    const p = spawn(cmd, args, { shell: WINDOWS, env: { ...process.env, ...env }, stdio: ["inherit", "pipe", "pipe"] });
    const guardar = (d, onde) => {
      onde.write(d);
      registrar(d);
      fim = (fim + d).slice(-20000);
    };
    p.stdout.on("data", (d) => guardar(d, process.stdout));
    p.stderr.on("data", (d) => guardar(d, process.stderr));
    p.on("close", (codigo) => {
      if (codigo) explicar(fim);
      resolve(codigo === 0);
    });
  });
}

async function conferir() {
  titulo("Conferindo o seu computador");
  itens = [];
  const problemas = [];
  ok(`Node ${process.version}`);
  const npm = saida("npm", ["-v"]);
  if (!npm) problemas.push("npm"), falha("Falta o npm (vem com o Node: reinstale o Node LTS).");
  else if (!maior(npm, "9.99.0")) {
    aviso(`npm ${npm} é antigo; atualizando para o mais novo`);
    if (await rodar("npm", ["install", "-g", "npm@latest", "--no-audit", "--no-fund"])) ok(`npm ${saida("npm", ["-v"])}`);
  } else ok(`npm ${npm}`);

  const memoria = os.totalmem() / 2 ** 30;
  if (memoria < 4) aviso(`${memoria.toFixed(1)} GB de memória: funciona, mas o build pode demorar. O ideal é 8 GB.`);
  else ok(`${memoria.toFixed(0)} GB de memória`);
  try {
    const d = fs.statfsSync(".");
    const gb = (d.bavail * d.bsize) / 2 ** 30;
    if (gb < 5) problemas.push("espaco"), falha(`Só ${gb.toFixed(1)} GB livres no disco: precisa de 5 GB.`);
    else ok(`${gb.toFixed(0)} GB livres no disco`);
  } catch {}
  const pasta = process.cwd();
  if (/OneDrive|Dropbox|iCloud/i.test(pasta)) aviso("A pasta está numa nuvem (OneDrive/Dropbox/iCloud): mova para fora, ela trava a instalação.");
  if (WINDOWS && pasta.length > 120) aviso("O caminho da pasta é muito longo: mova para algo como C:\\sistemas\\meu-sistema.");

  const docker = saida("docker", ["--version"]);
  const dockerLigado = docker && saida("docker", ["info", "--format", "{{.ServerVersion}}"]);
  if (!docker) console.log(`  ${cor(2, "·")} Docker não instalado (só precisa se for usar o caminho Docker)`);
  else if (!dockerLigado) aviso("Docker instalado, mas desligado (abra o Docker Desktop se for usar)");
  else ok(`Docker ${docker.match(/[\d.]+/)?.[0]} ligado`);
  const git = saida("git", ["--version"]);
  console.log(git ? `  ${cor(32, "✓")} ${git}` : `  ${cor(2, "·")} Git não instalado (opcional)`);
  if (!(await livre(3000))) aviso("A porta 3000 está ocupada: o teste usa a próxima livre.");
  if (!fs.existsSync("src/marca.ts")) problemas.push("pasta"), falha("Rode o assistente de dentro da pasta do sistema.");
  return { problemas, docker: Boolean(docker), dockerLigado: Boolean(dockerLigado), itens };
}

async function viaDocker(estado) {
  console.log("1/3 Conferindo o Docker");
  if (!estado.docker) {
    falha("Para este caminho, instale o Docker:");
    console.log(WINDOWS ? "    winget install Docker.DockerDesktop   (depois reinicie e abra o Docker Desktop)"
      : MAC ? "    https://www.docker.com/products/docker-desktop  (ou: brew install colima docker docker-compose && colima start)"
      : "    curl -fsSL https://get.docker.com | sudo sh");
    return false;
  }
  if (!estado.dockerLigado) return explicar("docker daemon is not running"), false;
  // A porta que o sistema já usa (se já subiu antes), a pedida (PORTA=...) ou a primeira livre.
  const jaUsa = Number(saida("docker", ["compose", "port", "sistema", "3000"])?.split(":").pop()) || 0;
  let porta = Number(process.env.PORTA) || jaUsa;
  if (!porta) for (porta = 3000; porta < 3100 && !(await livre(porta)); porta++);
  console.log("\n2/3 Baixando as peças e subindo os contêineres (a primeira vez leva alguns minutos)");
  if (!(await rodar("docker", ["compose", "up", "-d", "--build"], { env: { PORTA: String(porta) } }))) return false;
  console.log("\n3/3 Montando o sistema");
  const limite = Date.now() + 20 * 60000;
  while (Date.now() < limite) {
    const logs = saida("docker", ["compose", "logs", "--no-color", "--no-log-prefix", "sistema"]) ?? "";
    const senha = logs.match(/E-mail:\s+\S+\s+Senha:\s+.+/);
    if (/Pronto: /.test(logs) && (await fetch(`http://localhost:${porta}/login`).then((r) => r.ok).catch(() => false))) {
      ok(`No ar: http://localhost:${porta}`);
      if (senha) console.log(`\n    ${senha[0].replace(/\s+Senha:/, "\n    Senha:")}\n`);
      else console.log("    Entre com o e-mail e a senha que apareceram na primeira instalação.\n    Esqueceu? Use \"Esqueci minha senha\" no login (precisa da chave de e-mail: node configurar.mjs).\n");
      return true;
    }
    if (/exited with code|Error:/.test(saida("docker", ["compose", "ps", "-a", "--format", "{{.Status}}"]) ?? "")) break;
    await new Promise((r) => setTimeout(r, 5000));
  }
  explicar(saida("docker", ["compose", "logs", "--no-color", "--no-log-prefix", "--tail", "80", "sistema"]) ?? "");
  return false;
}

function abrirNavegador(link) {
  const [cmd, args] = WINDOWS ? ["cmd", ["/c", "start", "", link]] : MAC ? ["open", [link]] : ["xdg-open", [link]];
  spawn(cmd, args, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

const args = process.argv.slice(2);
if (!args.length) {
  const { abrirInstalador } = await import("./instalador/servidor.mjs");
  await abrirInstalador({ conferir, achar, registrar, abrirNavegador });
  await new Promise(() => {});
}
const estado = await conferir();
if (estado.problemas.length) {
  console.log(`\n  Resolva o que está com ${cor(31, "✗")} e rode de novo. Guia: ${GUIA}`);
  process.exit(1);
}
if (args[0] === "--conferir") process.exit(0);

let escolha = { "--testar": "1", "--docker": "2", "--vps": "3", "--chaves": "4" }[args[0]];
if (!escolha) {
  titulo("O que você quer fazer?");
  console.log("    1  Testar no meu computador (o banco vem junto)");
  console.log(`    2  Rodar com Docker${estado.docker ? "" : cor(2, " (precisa instalar o Docker)")}`);
  console.log("    3  Subir na minha VPS (Ubuntu 24.04)");
  console.log("    4  Colar ou trocar as chaves (Mercado Pago, e-mail, IA)");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  escolha = (await rl.question("\n  Número: ")).trim();
  rl.close();
}
const feito =
  escolha === "1" ? await rodar(process.execPath, ["testar.mjs"])
  : escolha === "2" ? await viaDocker(estado)
  : escolha === "3" ? await rodar(process.execPath, ["subir.mjs", ...(args[0] === "--vps" ? args.slice(1, 2) : [])])
  : escolha === "4" ? await rodar(process.execPath, ["configurar.mjs"])
  : (falha("Escolha 1, 2, 3 ou 4."), false);
process.exit(feito ? 0 : 1);
