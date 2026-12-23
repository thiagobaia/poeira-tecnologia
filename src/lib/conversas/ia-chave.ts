/**
 * Quem paga a IA das conversas. O admin da plataforma escolhe:
 * - PLATAFORMA: a chave do admin atende todos os negócios (ele cobra no plano).
 * - CLIENTE: cada negócio cola a própria chave no painel (Conversas → Atendente com IA).
 * - DESLIGADA: ninguém usa IA nas conversas.
 *
 * A chave aberta só existe na memória do servidor durante a chamada.
 */
import "server-only";

import { cifrar, decifrar, ultimos4 } from "@/lib/ia/cofre";
import { chaveDoCliente, type Credencial } from "@/lib/ia/credencial";
import { ErroProvedor, testarChave } from "@/lib/ia/provedores";
import { CATALOGO_IA, ehProvedorIA, type ProvedorIA } from "@/lib/ia/provedores/catalogo";
import { prisma } from "@/lib/prisma";

export const MODOS_IA = ["PLATAFORMA", "CLIENTE", "DESLIGADA"] as const;
export type ModoIa = (typeof MODOS_IA)[number];

export const ehModoIa = (v: unknown): v is ModoIa => typeof v === "string" && (MODOS_IA as readonly string[]).includes(v);

const ID = "singleton";

async function linha() {
  return prisma.platformConfig.upsert({
    where: { id: ID },
    update: {},
    create: { id: ID },
    select: {
      iaConversasModo: true,
      iaConversasProvedor: true,
      iaConversasChaveCifrada: true,
      iaConversasUltimos4: true,
      iaConversasModelo: true,
    },
  });
}

export type IaPlataformaView = {
  modo: ModoIa;
  provedor: ProvedorIA | null;
  ultimos4: string | null;
  modelo: string | null;
};

export async function lerIaPlataforma(): Promise<IaPlataformaView> {
  const l = await linha();
  return {
    modo: ehModoIa(l.iaConversasModo) ? l.iaConversasModo : "CLIENTE",
    provedor: l.iaConversasProvedor,
    ultimos4: l.iaConversasUltimos4,
    modelo: l.iaConversasModelo,
  };
}

export async function salvarModoIa(modo: ModoIa) {
  await prisma.platformConfig.upsert({ where: { id: ID }, update: { iaConversasModo: modo }, create: { id: ID, iaConversasModo: modo } });
}

export type Resultado = { ok: boolean; mensagem: string };

const MODELO_VALIDO = /^[\w.\-:/@]{2,100}$/;

/** Testa a chave e, se passou, grava cifrada como a chave da plataforma. */
export async function salvarChavePlataforma(provedorBruto: unknown, chaveBruta: unknown, modeloBruto: unknown): Promise<Resultado> {
  if (!ehProvedorIA(provedorBruto)) return { ok: false, mensagem: "Escolha o provedor." };
  const chave = typeof chaveBruta === "string" ? chaveBruta.trim() : "";
  const modelo = typeof modeloBruto === "string" ? modeloBruto.trim() : "";
  if (chave.length < 10 || chave.length > 500 || /\s/.test(chave)) return { ok: false, mensagem: "Cole a chave inteira, sem espaços." };
  if (!MODELO_VALIDO.test(modelo)) return { ok: false, mensagem: "Escreva o modelo." };
  try {
    await testarChave(provedorBruto, chave, modelo);
  } catch (e) {
    return { ok: false, mensagem: e instanceof ErroProvedor ? e.message : "Não deu para testar agora. Tente de novo." };
  }
  const dados = {
    iaConversasProvedor: provedorBruto,
    iaConversasChaveCifrada: cifrar(chave),
    iaConversasUltimos4: ultimos4(chave),
    iaConversasModelo: modelo,
  };
  await prisma.platformConfig.upsert({ where: { id: ID }, update: dados, create: { id: ID, ...dados } });
  return { ok: true, mensagem: `Funcionou. As conversas usam ${CATALOGO_IA[provedorBruto].nome} com ${modelo}.` };
}

export async function apagarChavePlataforma() {
  await prisma.platformConfig.update({
    where: { id: ID },
    data: { iaConversasProvedor: null, iaConversasChaveCifrada: null, iaConversasUltimos4: null, iaConversasModelo: null },
  });
}

/** Por que a IA não responde nenhuma conversa da unidade. null = está pronta. */
export type IaParada = "SEM_IA" | "SEM_CHAVE" | "DESLIGADA";

export async function iaParada(accountId: string, unidadeId: string): Promise<IaParada | null> {
  const [l, config, chaves] = await Promise.all([
    linha(),
    prisma.conversaIaUnidade.findUnique({ where: { unidadeId }, select: { ligada: true } }),
    prisma.chaveIa.count({ where: { accountId, validaEm: { not: null } } }),
  ]);
  if (l.iaConversasModo === "DESLIGADA") return "SEM_IA";
  if (l.iaConversasModo === "PLATAFORMA" && !(l.iaConversasProvedor && l.iaConversasChaveCifrada && l.iaConversasModelo)) return "SEM_IA";
  if (l.iaConversasModo === "CLIENTE" && !chaves) return "SEM_CHAVE";
  return config?.ligada ? null : "DESLIGADA";
}

/** null = não há IA para esta conta agora (modo desligado ou sem chave). */
export async function credencialConversas(accountId: string): Promise<Credencial | null> {
  const l = await linha();
  if (l.iaConversasModo === "DESLIGADA") return null;
  if (l.iaConversasModo === "PLATAFORMA") {
    if (!l.iaConversasProvedor || !l.iaConversasChaveCifrada || !l.iaConversasModelo) return null;
    return { provedor: l.iaConversasProvedor, chave: decifrar(l.iaConversasChaveCifrada), modelo: l.iaConversasModelo, origem: "plataforma" };
  }
  return chaveDoCliente(accountId);
}
