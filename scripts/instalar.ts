/**
 * npm run instalar: cria o .env, sobe o banco e cria o seu admin.
 * Pode rodar de novo: não troca segredo, senha nem plano que já existe.
 */
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { config, parse } from "dotenv";
import { MARCA } from "../src/marca";

const TESTE_LOCAL = process.env.TESTE_LOCAL === "1";

const INSTALACAO: { diasTrial: number; planos: { nome: string; preco: number }[] } = existsSync("instalacao.json")
  ? JSON.parse(readFileSync("instalacao.json", "utf8"))
  : { diasTrial: 7, planos: [] };

function criarEnv() {
  if (!existsSync(".env") && existsSync("configuracao.env")) {
    writeFileSync(".env", readFileSync("configuracao.env", "utf8"), { mode: 0o600 });
  }
  const jaExiste = existsSync(".env");
  const atual = jaExiste ? parse(readFileSync(".env")) : {};
  const banco = process.env.DATABASE_URL || atual.DATABASE_URL;
  if (!banco) {
    console.error("Diga onde está o banco:\n  DATABASE_URL=postgresql://usuario:senha@localhost:5432/banco npm run instalar\nOu, para testar no seu computador: node testar.mjs");
    process.exit(1);
  }
  const segredo = () => randomBytes(32).toString("hex");
  const url = process.env.APP_URL || `https://${MARCA.dominio}`;
  const valores: Record<string, string> = {
    ROOT_DOMAIN: process.env.ROOT_DOMAIN || MARCA.dominio,
    NEXT_PUBLIC_APP_URL: url,
    AUTH_URL: url,
    AUTH_URL_INTERNAL: process.env.AUTH_URL_INTERNAL || "http://localhost:3000",
    AUTH_TRUST_HOST: "true",
    AUTH_SECRET: segredo(),
    CRON_SECRET: segredo(),
    AFILIADO_IP_SALT: segredo(),
    PLATAFORMA_CRIPTO_CHAVE: randomBytes(32).toString("base64"),
  };
  // O banco do teste no computador não entra no .env que vai para a VPS.
  if (!TESTE_LOCAL) valores.DATABASE_URL = banco;

  const feitas = new Set<string>();
  const linhas = readFileSync(jaExiste ? ".env" : ".env.example", "utf8").split("\n").map((linha) => {
    const chave = linha.match(/^([A-Z0-9_]+)=/)?.[1];
    if (!chave) return linha;
    if (chave in valores && !atual[chave]) {
      feitas.add(chave);
      return `${chave}="${valores[chave]}"`;
    }
    // No teste o banco vem por fora: o endereço de exemplo não pode ficar no .env.
    if (TESTE_LOCAL && !jaExiste && chave === "DATABASE_URL") return `# ${linha}`;
    if (atual[chave]) feitas.add(chave);
    // Vazia não é o mesmo que ausente: vazia anula os padrões do código (`??`).
    return linha === `${chave}=` ? `# ${linha}` : linha;
  });
  for (const [chave, valor] of Object.entries(valores)) if (!feitas.has(chave)) linhas.push(`${chave}="${valor}"`);
  writeFileSync(".env", linhas.join("\n").replace(/\n*$/, "\n"), { mode: 0o600 });
}

async function semear() {
  const { prisma } = await import("../src/lib/prisma");
  const { serializePlanoFeatures } = await import("../src/lib/plan-features");
  const { NIVEIS_COMISSAO_PADRAO } = await import("../src/lib/afiliados/niveis-padrao");
  const { default: bcrypt } = await import("bcryptjs");

  await prisma.platformConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      cadastrosAbertosNichos: true,
      diasTrial: INSTALACAO.diasTrial,
      nichosDisponiveis: [...MARCA.nichos],
      cadastrosAbertosFerramentas: MARCA.bonus.ferramentas,
      cadastrosAbertosServicos: MARCA.bonus.servicos,
      fundadorEncerrado: true,
    },
  });

  const { TEMA_SLUGS } = await import("../src/lib/tenant-site-themes");
  const ELITE = "Domínio próprio, temas e até 5 unidades.";
  // Versões antigas criavam o Elite sem liberar os temas que ele promete.
  // Só mexe se nenhum plano libera tema: o que você marcou no admin fica como está.
  if (!(await prisma.plan.count({ where: { temasLiberados: { isEmpty: false } } }))) {
    await prisma.plan.updateMany({ where: { descricao: ELITE }, data: { temasLiberados: [...TEMA_SLUGS] } });
  }

  if ((await prisma.plan.count()) === 0) {
    await prisma.plan.create({ data: { nome: "Trial", preco: 0, descricao: "Período de teste", oculto: true } });
    const planos = [
      { nome: "Básico", preco: 49.9, maxUnidades: 1, descricao: "Agenda, clientes e financeiro para começar.", features: ["Agenda e atendimentos", "Clientes", "Financeiro", "Produtos e estoque", "Site próprio"] },
      { nome: "Profissional", preco: 89.9, maxUnidades: 2, destaque: true, temCrmWhatsapp: true, descricao: "Para quem cresce: relatórios, comissões e WhatsApp.", features: ["Tudo do Básico", "Relatórios completos", "Comissão da equipe", "Até 2 unidades"] },
      { nome: "Elite", preco: 149.9, maxUnidades: 5, temDominioCustom: true, temCrmWhatsapp: true, descricao: ELITE, temasLiberados: [...TEMA_SLUGS], features: ["Tudo do Profissional", "Todos os modelos de site", "Domínio próprio", "Até 5 unidades"] },
    ];
    for (const [i, { features, ...plano }] of planos.entries()) {
      const meu = INSTALACAO.planos[i];
      const dados = { ...plano, nome: meu?.nome ?? plano.nome, preco: meu?.preco ?? plano.preco };
      // "Tudo do Básico" acompanha o nome que o dev deu ao plano anterior.
      const itens = features.map((f) => (f.startsWith("Tudo do ") && INSTALACAO.planos[i - 1] ? `Tudo do ${INSTALACAO.planos[i - 1].nome}` : f));
      await prisma.plan.create({ data: { ...dados, features: serializePlanoFeatures(itens) } });
    }
  }

  if (MARCA.instagram && !(await prisma.siteConfig.findUnique({ where: { id: "singleton" }, select: { id: true } }))) {
    await prisma.siteConfig.create({
      data: {
        id: "singleton", heroLinha1: MARCA.titulo, heroLinha2: "", heroLinha3: "", heroTextoApoio: MARCA.apoio,
        heroProvaSocial: "", redesSociais: [{ rede: "instagram", usuario: MARCA.instagram }],
      },
    });
  }

  for (const nivel of NIVEIS_COMISSAO_PADRAO) {
    await prisma.nivelComissao.upsert({ where: { nivel: nivel.nivel }, update: {}, create: { ...nivel } });
  }

  if (!(await prisma.user.findFirst({ where: { role: "SUPER_ADMIN" }, select: { id: true } }))) {
    const hashPronto = process.env.ADMIN_SENHA_HASH_B64 && Buffer.from(process.env.ADMIN_SENHA_HASH_B64, "base64").toString("utf8");
    const senha = process.env.ADMIN_SENHA ?? randomBytes(9).toString("base64url");
    await prisma.user.create({
      data: {
        nome: MARCA.responsavel,
        email: MARCA.email.toLowerCase(),
        senha: hashPronto || (await bcrypt.hash(senha, 12)),
        fotoPerfil: MARCA.foto,
        role: "SUPER_ADMIN",
      },
    });
    console.log(`\n  Seu admin:  ${process.env.NEXT_PUBLIC_APP_URL}/admin\n  E-mail:     ${MARCA.email}\n  Senha:      ${hashPronto ? "a que você criou" : `${senha}  (guarde agora, não aparece de novo)`}\n`);
  }
  await prisma.$disconnect();
}

criarEnv();
if (process.env.DATABASE_URL === "") delete process.env.DATABASE_URL;
config({ path: ".env", quiet: true });
const shell = process.platform === "win32";
execFileSync("npx", ["prisma", "generate"], { stdio: "inherit", shell });
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", shell });
semear().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
