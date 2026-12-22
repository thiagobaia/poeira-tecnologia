// Quem deixou o domínio para depois:  node definir-dominio.mjs seudominio.com.br
import fs from "node:fs";
import path from "node:path";

const MARCADOR = "seu-dominio" + ".invalid";
const PULAR = new Set(["node_modules", ".next", ".local", ".git", "generated"]);

export function definirDominio(dominio, raiz = ".") {
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(dominio)) throw new Error(`Domínio inválido: ${dominio}`);
  const escapado = MARCADOR.replace(".", "\\.");
  (function andar(pasta) {
    for (const e of fs.readdirSync(pasta, { withFileTypes: true })) {
      const alvo = path.join(pasta, e.name);
      if (e.isDirectory()) {
        if (!PULAR.has(e.name)) andar(alvo);
      } else if (/\.(tsx?|mjs|css|md|json|prisma|sh|example|env)$|(^|\/)\.env$/.test(alvo)) {
        const antes = fs.readFileSync(alvo, "utf8");
        const depois = antes.split(escapado).join(dominio.replace(/\./g, "\\.")).split(MARCADOR).join(dominio);
        if (depois !== antes) fs.writeFileSync(alvo, depois);
      }
    }
  })(raiz);
  const instalacao = path.join(raiz, "instalacao.json");
  if (fs.existsSync(instalacao)) {
    const j = JSON.parse(fs.readFileSync(instalacao, "utf8"));
    if (!j.dominio) fs.writeFileSync(instalacao, `${JSON.stringify({ ...j, dominio }, null, 2)}\n`);
  }
}

if (process.argv[1] && path.basename(process.argv[1]) === "definir-dominio.mjs") {
  try {
    definirDominio((process.argv[2] ?? "").trim().toLowerCase(), process.argv[3] ?? ".");
    console.log("Domínio definido.");
  } catch (erro) {
    console.error(erro.message);
    process.exit(1);
  }
}
