import { prisma } from "@/lib/prisma";

export type CatalogoTipo = "ferramenta" | "servico";

export type CatalogoItem = {
  id: string;
  tipo: CatalogoTipo;
  nome: string;
  slug: string;
  descricao: string | null;
  /** Preço formatável; `null` quando o valor é a combinar (serviços). */
  preco: string | null;
  imagemCapa: string | null;
  href: string;
};

/**
 * Vitrine do que o cliente ainda NÃO tem: ferramentas não compradas e
 * serviços ainda não contratados. Usado nas seções "Disponível pra você"
 * dos painéis do cliente.
 *
 * `tipos` limita o que volta: o painel de Ferramentas só mostra ferramentas
 * e o de Serviços só mostra serviços — misturar confunde o cliente.
 */
export async function getCatalogoDisponivel(
  accountId: string | null,
  tipos: readonly CatalogoTipo[] = ["ferramenta", "servico"],
): Promise<CatalogoItem[]> {
  const querFerramentas = tipos.includes("ferramenta");
  const querServicos = tipos.includes("servico");

  const [compras, contratos] = await Promise.all([
    accountId && querFerramentas
      ? prisma.compraFerramenta.findMany({
          where: { accountId, status: "PAGO" },
          select: { ferramentaId: true },
        })
      : Promise.resolve([]),
    accountId && querServicos
      ? prisma.contratoServico.findMany({
          where: { accountId },
          select: { servicoId: true },
        })
      : Promise.resolve([]),
  ]);

  const ferramentasCompradas = compras.map((c) => c.ferramentaId);
  const servicosContratados = contratos.map((c) => c.servicoId);

  const [ferramentas, servicos] = await Promise.all([
    querFerramentas
      ? prisma.ferramenta.findMany({
          where: { ativa: true, id: { notIn: ferramentasCompradas } },
          orderBy: [{ destaque: "desc" }, { nome: "asc" }],
          take: 6,
          select: {
            id: true,
            nome: true,
            slug: true,
            descricaoCurta: true,
            preco: true,
            imagemCapa: true,
          },
        })
      : Promise.resolve([]),
    querServicos
      ? prisma.servicoPlataforma.findMany({
          where: { ativo: true, id: { notIn: servicosContratados } },
          orderBy: [{ destaque: "desc" }, { ordem: "asc" }, { nome: "asc" }],
          take: 6,
          select: {
            id: true,
            nome: true,
            slug: true,
            descricaoCurta: true,
            imagemCapa: true,
          },
        })
      : Promise.resolve([]),
  ]);

  return [
    ...ferramentas.map((f): CatalogoItem => ({
      id: f.id,
      tipo: "ferramenta",
      nome: f.nome,
      slug: f.slug,
      descricao: f.descricaoCurta,
      preco: f.preco.toString(),
      imagemCapa: f.imagemCapa,
      href: `/ferramentas/${f.slug}`,
    })),
    ...servicos.map((s): CatalogoItem => ({
      id: s.id,
      tipo: "servico",
      nome: s.nome,
      slug: s.slug,
      descricao: s.descricaoCurta,
      preco: null,
      imagemCapa: s.imagemCapa,
      href: `/servicos/${s.slug}`,
    })),
  ];
}
