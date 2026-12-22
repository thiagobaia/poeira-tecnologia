import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { MARCA } from "@/marca";

/** O que o dono liga e desliga no admin. Desligado some do menu, da one page e a página pública dá 404. */
export const RECURSOS = [
  { id: "afiliados", nome: "Afiliados", texto: "Painel do afiliado, página “Seja afiliado”, links, cupons e saques.", publico: "/afiliados", admin: "/admin/afiliados" },
  { id: "artigos", nome: "Artigos", texto: "Blog público com categorias e o editor de artigos no admin.", publico: "/artigos", admin: "/admin/artigos" },
  { id: "ferramentas", nome: "Ferramentas", texto: "Vitrine de ferramentas digitais com página, checkout e área do comprador.", publico: "/ferramentas", admin: "/admin/ferramentas" },
  { id: "servicos", nome: "Serviços", texto: "Serviços sob contrato com página pública, pedidos e contratos.", publico: "/servicos", admin: "/admin/servicos" },
  { id: "campanhas", nome: "Campanhas", texto: "Cupons e campanhas de desconto para os planos.", publico: null, admin: "/admin/campanhas" },
  { id: "aulas", nome: "Aulas", texto: "Aulas e conteúdo de aprendizado para os seus clientes.", publico: null, admin: "/admin/conteudo" },
  { id: "ia", nome: "IA e FAQ", texto: "Perguntas frequentes e respostas automáticas.", publico: null, admin: "/admin/ia" },
] as const;

export type RecursoId = (typeof RECURSOS)[number]["id"];
export type Recursos = Record<RecursoId, boolean>;

/** Veio no pacote e não foi desligado no admin. */
export async function recursosLigados(): Promise<Recursos> {
  let desligados: string[] = [];
  try {
    desligados = (await prisma.$queryRaw<{ id: string }[]>`select id from recursos_desligados`).map((r) => r.id);
  } catch {
    // Banco sem a tabela ainda: tudo que veio no pacote fica ligado.
  }
  return Object.fromEntries(RECURSOS.map((r) => [r.id, Boolean(MARCA.bonus[r.id]) && !desligados.includes(r.id)])) as Recursos;
}

export async function exigirRecurso(id: RecursoId) {
  if (!(await recursosLigados())[id]) notFound();
}
