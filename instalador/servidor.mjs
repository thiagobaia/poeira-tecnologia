// A tela de instalação. Quem abre é o assistente.mjs. Só responde a este computador, e só com a senha do link.
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { Resolver } from "node:dns/promises";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";

const AQUI = path.resolve("instalador");
const IMAGENS = { "/fundo.webp": "public/inicio/fundo-topo.webp", "/foto.png": "public/marca/foto.png" };
const FONTES = { "/titulo.woff2": "public/fonts/bricolage-grotesque/800-normal.woff2", "/texto.woff2": "public/fonts/source-sans-3/400-normal.woff2" };
const TIPO = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".mp4": "video/mp4" };

/** Cada jeito de instalar: o comando e as etapas, com a linha que mostra que a etapa começou. */
const JEITOS = {
  computador: {
    comando: ["testar.mjs"],
    etapas: [["Baixar as peças", /^1\/4 /m], ["Ligar o banco de dados", /^2\/4 /m], ["Criar o seu admin", /^3\/4 /m], ["Abrir o sistema", /^4\/4 /m]],
  },
  docker: {
    comando: ["assistente.mjs", "--docker"],
    etapas: [["Conferir o Docker", /^1\/3 /m], ["Baixar as peças", /^2\/3 /m], ["Montar o sistema", /^3\/3 /m]],
  },
  vps: {
    comando: ["subir.mjs"],
    etapas: [
      ["Juntar os arquivos", /^1\/3 /m], ["Enviar para a VPS", /^2\/3 /m], ["Instalar os programas", /^1\/6 /m], ["Copiar o sistema", /^2\/6 /m],
      ["Criar o banco de dados", /^3\/6 /m], ["Montar o sistema", /^4\/6 /m], ["Ligar o sistema", /^5\/6 /m], ["Preparar o HTTPS", /^6\/6 /m],
    ],
  },
};

const ler = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
const IP = /^(\d{1,3}\.){3}\d{1,3}$/;
const DOMINIO = /^([a-z0-9-]+\.)+[a-z]{2,}$/;

/** A marca e o que já veio preenchido. Nunca manda o valor de uma chave, só se ela está lá. */
function resumo() {
  const marca = ler("src/marca.ts");
  const campo = (c) => marca.match(new RegExp(`"${c}":\\s*"([^"]*)"`))?.[1] ?? "";
  const env = ler(".env") || ler("configuracao.env");
  const tem = (k) => new RegExp(`^${k}="?(?!re_configure)[^"\\s]`, "m").test(env);
  let instalacao = {};
  try {
    instalacao = JSON.parse(ler("instalacao.json") || "{}");
  } catch {}
  const dominio = campo("dominio");
  return {
    empresa: campo("empresa") || "seu sistema", cor: campo("cor") || "#1a1a1a", email: campo("email"),
    dominio: dominio.endsWith(".invalid") ? "" : dominio, ip: IP.test(instalacao.vps ?? "") ? instalacao.vps : "",
    senha: tem("ADMIN_SENHA_HASH_B64"), pagamento: tem("MP_ACCESS_TOKEN") && tem("NEXT_PUBLIC_MP_PUBLIC_KEY"), envio: tem("RESEND_API_KEY"), ia: tem("ANTHROPIC_API_KEY"),
    jaTestou: fs.existsSync(".local/banco/PG_VERSION"), windows: process.platform === "win32",
    videos: fs.existsSync(path.join(AQUI, "videos")) ? fs.readdirSync(path.join(AQUI, "videos")).filter((v) => v.endsWith(".mp4")).map((v) => v.slice(0, -4)) : [],
  };
}

const bate = (ip, porta) => new Promise((ok) => {
  const s = net.connect({ host: ip, port: porta, timeout: 5000 });
  const fim = (v) => { s.destroy(); ok(v); };
  s.once("connect", () => fim(true)).once("error", () => fim(false)).once("timeout", () => fim(false));
});

/** Pergunta direto a um DNS público: o do computador pode estar com a resposta velha guardada. */
async function conferirDns(dominio, ip) {
  const dns = new Resolver({ timeout: 4000, tries: 1 });
  dns.setServers(["1.1.1.1", "8.8.8.8"]);
  const um = async (nome) => {
    const achados = await dns.resolve4(nome).catch(() => []);
    return { certo: achados.includes(ip), outro: achados[0] ?? "" };
  };
  const [raiz, clientes, vps] = await Promise.all([um(dominio), um(`teste-${crypto.randomBytes(3).toString("hex")}.${dominio}`), bate(ip, 22)]);
  return { raiz, clientes, vps };
}

export async function abrirInstalador({ conferir, achar, registrar, abrirNavegador }) {
  const senha = crypto.randomBytes(24).toString("base64url");
  const marca = resumo();
  let conferido = null;
  let filho = null;
  let estado = novo();

  function novo() {
    return { jeito: null, fase: "parado", etapa: -1, etapas: [], inicio: 0, enviado: null, texto: "", erro: null, resultado: null };
  }

  function linha(pedaco) {
    estado.texto = (estado.texto + pedaco).slice(-60_000);
    const { etapas } = JEITOS[estado.jeito];
    for (let i = etapas.length - 1; i > estado.etapa; i--) if (etapas[i][1].test(estado.texto)) { estado.etapa = i; break; }
    estado.enviado = Number(pedaco.match(/Enviado (\d+)%/g)?.pop()?.match(/\d+/)?.[0] ?? estado.enviado ?? 0) || estado.enviado;
    const r = (estado.resultado ??= {});
    r.url ??= estado.texto.match(/(?:Seu sistema|No ar|Pronto):\s+(https?:\/\/[^\s\x1b]+)/)?.[1];
    const acesso = estado.texto.match(/E-mail:\s+(\S+)\s+Senha:\s+([^\n]+)/);
    if (acesso) Object.assign(r, { email: acesso[1], senha: /a que você criou/.test(acesso[2]) ? "" : acesso[2].trim().split(/\s/)[0] });
  }

  async function acompanhar(daVez) {
    // No computador o sistema continua ligado: pronto é quando a tela de login responde.
    while (estado === daVez && daVez.fase === "indo") {
      const url = daVez.resultado?.url;
      if (url && daVez.jeito === "computador" && (await fetch(`${url}/login`, { signal: AbortSignal.timeout(90_000) }).then((r) => r.ok).catch(() => false))) {
        daVez.fase = "pronto";
        return;
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  function comecar({ jeito, ip, dominio, senhaVps }) {
    if (filho) return { erro: "Já tem uma instalação andando." };
    if (!Object.hasOwn(JEITOS, jeito)) return { erro: "Escolha um jeito." };
    const { comando } = JEITOS[jeito];
    const args = [...comando];
    if (jeito === "vps") {
      if (!IP.test(ip ?? "")) return { erro: "O IP tem este formato: 203.0.113.10" };
      const d = marca.dominio || String(dominio ?? "").trim().toLowerCase();
      if (!DOMINIO.test(d)) return { erro: "Escreva o domínio assim: suaempresa.com.br" };
      args.push(ip, d);
    }
    const daVez = (estado = { ...novo(), jeito, fase: "indo", etapas: JEITOS[jeito].etapas.map(([nome]) => nome), inicio: Date.now() });
    const p = (filho = spawn(process.execPath, args, {
      env: { ...process.env, PELO_INSTALADOR: "1", ...(senhaVps ? { SENHA_DA_VPS: String(senhaVps) } : {}) },
      // O ssh do Windows pede a senha na própria janela preta; nos outros ela vem da tela.
      stdio: ["pipe", "pipe", "pipe"],
    }));
    for (const s of [p.stdout, p.stderr]) {
      s.setEncoding("utf8");
      s.on("data", (d) => {
        registrar(d);
        if (estado === daVez) linha(d);
      });
    }
    p.on("close", (codigo) => {
      if (filho === p) filho = null;
      if (estado !== daVez) return;
      if (codigo === 0 && jeito !== "computador") daVez.fase = "pronto";
      else if (daVez.fase === "pronto" || daVez.parando) estado = novo();
      else Object.assign(daVez, { fase: "erro", erro: achar(daVez.texto) });
    });
    void acompanhar(daVez);
    return { ok: true };
  }

  async function parar() {
    if (!filho) return (estado = novo()), { ok: true };
    estado.parando = true;
    const p = filho;
    p.stdin.write("parar\n");
    const acabou = new Promise((r) => p.once("close", r));
    // Pede com educação; se travou, insiste; se ainda assim não sair, encerra.
    for (const sinal of ["SIGTERM", "SIGKILL", null]) {
      if (await Promise.race([acabou.then(() => true), new Promise((r) => setTimeout(() => r(false), sinal === "SIGTERM" ? 12_000 : 4_000))])) break;
      if (sinal) p.kill(sinal);
    }
    return { ok: true };
  }

  const ROTAS = {
    inicio: async () => ({ marca: resumo(), conferido: (conferido ??= await conferir()) }),
    conferir: async () => ({ conferido: (conferido = await conferir()) }),
    estado: () => ({ ...estado, texto: estado.texto.split(/\r?\n/).slice(-120).join("\n").replace(/\x1b\[[0-9;]*m/g, ""), agora: Date.now() }),
    comecar,
    parar,
    voltar: () => (filho ? { erro: "Espere terminar ou pare a instalação." } : ((estado = novo()), { ok: true })),
    dns: ({ dominio, ip }) => {
      const d = marca.dominio || String(dominio ?? "").trim().toLowerCase();
      return IP.test(ip ?? "") && DOMINIO.test(d) ? conferirDns(d, ip) : { erro: "Faltou o IP ou o domínio." };
    },
    https: async () => ({ ok: estado.resultado?.url ? await fetch(`${estado.resultado.url}/login`, { signal: AbortSignal.timeout(8000) }).then((r) => r.ok).catch(() => false) : false }),
  };

  function arquivo(req, res, caminho) {
    const tamanho = fs.statSync(caminho).size;
    const cab = { "Content-Type": TIPO[path.extname(caminho)] ?? "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes" };
    // O Safari só toca vídeo que aceita pedaço.
    const faixa = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if (faixa) {
      const de = Number(faixa[1]);
      const ate = Math.min(Number(faixa[2] || tamanho - 1), tamanho - 1);
      if (de > ate) return res.writeHead(416, { "Content-Range": `bytes */${tamanho}` }).end();
      res.writeHead(206, { ...cab, "Content-Range": `bytes ${de}-${ate}/${tamanho}`, "Content-Length": ate - de + 1 });
      return fs.createReadStream(caminho, { start: de, end: ate }).pipe(res);
    }
    res.writeHead(200, { ...cab, "Content-Length": tamanho });
    fs.createReadStream(caminho).pipe(res);
  }

  const servidor = http.createServer(async (req, res) => {
    const { port } = servidor.address();
    const url = new URL(req.url, "http://x");
    const json = (codigo, dados) => res.writeHead(codigo, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(dados));
    // Outro site aberto no navegador não pode mandar comando para cá: confere o endereço e a senha do link.
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return res.writeHead(403).end();
    if (req.method === "GET") {
      if (url.pathname === "/") {
        res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
        res.setHeader("Referrer-Policy", "no-referrer");
        return arquivo(req, res, path.join(AQUI, "tela.html"));
      }
      const video = url.pathname.match(/^\/videos\/([\w-]+)\.mp4$/)?.[1];
      const alvo = IMAGENS[url.pathname] ?? FONTES[url.pathname] ?? (video ? path.join(AQUI, "videos", `${video}.mp4`) : ["/tela.css", "/tela.js"].includes(url.pathname) ? path.join(AQUI, url.pathname.slice(1)) : "");
      return alvo && fs.existsSync(alvo) ? arquivo(req, res, alvo) : res.writeHead(404).end();
    }
    const dada = Buffer.from(String(req.headers["x-senha"] ?? ""));
    if (req.method !== "POST" || dada.length !== senha.length || !crypto.timingSafeEqual(dada, Buffer.from(senha))) return json(403, { erro: "Abra pelo link que apareceu na janela do instalador." });
    const rota = url.pathname.replace(/^\/api\//, "");
    if (!Object.hasOwn(ROTAS, rota)) return json(404, { erro: "Não existe." });
    let corpo = "";
    for await (const p of req) if ((corpo += p).length > 10_000) return json(413, { erro: "Grande demais." });
    try {
      json(200, await ROTAS[rota](corpo ? JSON.parse(corpo) : {}));
    } catch (e) {
      json(500, { erro: e.message });
    }
  });

  await new Promise((r) => servidor.listen(Number(process.env.PORTA_INSTALADOR) || 0, "127.0.0.1", r));
  process.on("SIGHUP", () => sair()); // fecharam a janela
  const link = `http://localhost:${servidor.address().port}/#${senha}`;
  console.log(`\n  Continue no navegador. Se ele não abriu, copie este endereço:\n\n    ${link}\n\n  Deixe esta janela aberta. Para fechar tudo: Ctrl+C\n`);
  if (process.env.SEM_NAVEGADOR !== "1") abrirNavegador(link);

  let saindo = false;
  const sair = async () => {
    if (saindo) return;
    saindo = true;
    if (filho) await parar();
    process.exit(0);
  };
  process.on("SIGINT", sair);
  process.on("SIGTERM", sair);
}
