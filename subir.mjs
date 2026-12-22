// Sobe e instala na VPS com um comando:  node subir.mjs [IP ou usuario@IP] [dominio]
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { definirDominio } from "./definir-dominio.mjs";

const parar = (motivo) => {
  console.error(motivo);
  process.exit(1);
};
const config = fs.existsSync("instalacao.json") ? JSON.parse(fs.readFileSync("instalacao.json", "utf8")) : {};
let alvo = process.argv[2] || config.vps || "";
const pedido = (process.argv[3] ?? "").trim().toLowerCase();
let dominio = config.dominio || fs.readFileSync("src/marca.ts", "utf8").match(/"dominio":\s*"([^"]+)"/)?.[1] || "";
const semDominio = !dominio || dominio.endsWith(".invalid");
if (pedido && !semDominio && pedido !== dominio) parar(`Este pacote foi montado para ${dominio}.`);
if (pedido && semDominio) dominio = pedido;
if (!alvo || !dominio || dominio.endsWith(".invalid")) {
  const perguntar = readline.createInterface({ input: process.stdin, output: process.stdout });
  if (!alvo) alvo = (await perguntar.question("IP da sua VPS: ")).trim();
  if (!dominio || dominio.endsWith(".invalid")) dominio = (await perguntar.question("Seu domínio (ex.: suaempresa.com.br): ")).trim().toLowerCase();
  perguntar.close();
}
if (alvo && !alvo.includes("@")) alvo = `root@${alvo}`;
if (!/^[a-z_][\w-]*@[a-z0-9][a-z0-9.-]*$/i.test(alvo) || !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(dominio)) parar("Uso: node subir.mjs IP-DA-VPS");
if (semDominio) definirDominio(dominio);

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "subir-"));
const pacote = path.join(pasta, "sistema.tgz");
const env = { ...process.env, COPYFILE_DISABLE: "1" };
const SSH = ["-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=20", "-o", "ServerAliveInterval=30"];
// A senha veio da tela de instalação: o ssh busca nela em vez de perguntar no terminal.
if (process.env.SENHA_DA_VPS && process.platform !== "win32") {
  const responde = path.join(pasta, "senha.sh");
  fs.writeFileSync(responde, '#!/bin/sh\nprintf "%s\\n" "$SENHA_DA_VPS"\n', { mode: 0o700 });
  Object.assign(env, { SSH_ASKPASS: responde, SSH_ASKPASS_REQUIRE: "force", DISPLAY: process.env.DISPLAY || ":0" });
  SSH.push("-o", "NumberOfPasswordPrompts=1");
} else if (process.env.PELO_INSTALADOR && process.platform !== "win32") SSH.push("-o", "BatchMode=yes");

const rodar = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", env });
  if (r.status !== 0) throw new Error(`Parou em: ${cmd}`);
};
const PREPARA = "mkdir -p -m 700 sistema-instalador";
let codigo = 0;
try {
  console.log("1/3 Compactando");
  rodar("tar", ["-czf", pacote, "--exclude=./node_modules", "--exclude=./.next", "--exclude=./.local", "--exclude=./instalacao.log", "."]);
  console.log(`2/3 Enviando para ${alvo}`);
  if (alvo.startsWith("root@")) {
    // Uma conexão só: manda o arquivo e instala nela, então a senha é pedida uma vez.
    const tamanho = fs.statSync(pacote).size;
    codigo = await new Promise((fim) => {
      const ssh = spawn("ssh", [...SSH, alvo, `${PREPARA} && tar -xzf - -C sistema-instalador && cd sistema-instalador && echo "3/3 Instalando" && bash instalar-vps.sh ${dominio}`], { env, stdio: ["pipe", "inherit", "inherit"] });
      let foi = 0;
      let ultimo = 0;
      const arquivo = fs.createReadStream(pacote);
      arquivo.on("data", (d) => {
        foi += d.length;
        const p = Math.floor((foi / tamanho) * 100);
        if (p >= ultimo + 5 || (p === 100 && ultimo < 100)) console.log(`Enviado ${(ultimo = p)}%`);
      });
      ssh.stdin.on("error", () => arquivo.destroy());
      arquivo.pipe(ssh.stdin);
      ssh.on("error", () => fim(1));
      ssh.on("close", (c) => fim(c ?? 1));
    });
  } else {
    // Usuário comum: o sudo pode pedir senha, então precisa do terminal.
    rodar("scp", [...SSH, pacote, `${alvo}:sistema.tgz`]);
    console.log("3/3 Instalando");
    rodar("ssh", [...SSH, "-t", alvo, `${PREPARA} && tar -xzf sistema.tgz -C sistema-instalador && rm sistema.tgz && cd sistema-instalador && sudo bash instalar-vps.sh ${dominio}`]);
  }
} catch (erro) {
  console.error(erro.message);
  codigo = 1;
} finally {
  fs.rmSync(pasta, { recursive: true, force: true });
}
process.exit(codigo);
