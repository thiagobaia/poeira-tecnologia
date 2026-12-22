import type { TipoAlvo, TipoDesconto } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type OrigemPrecoVigente =
  | "campanha"
  | "promocional_avulso"
  | "normal";

export type PrecoVigente = {
  precoFinal: number;
  precoOriginal: number;
  origem: OrigemPrecoVigente;
  campanhaId?: string;
  nomeCampanha?: string;
};

export type AlvoComPreco = {
  id: string;
  preco: number | string | { toString(): string };
  precoPromocional?: number | string | { toString(): string } | null;
  precoPromocionalInicio?: Date | null;
  precoPromocionalFim?: Date | null;
};

type CampanhaAlvoCandidato = {
  campanhaId: string;
  nomeCampanha: string;
  tipoDesconto: TipoDesconto;
  valorDesconto: number | string | { toString(): string };
};

function toNumber(value: number | string | { toString(): string }): number {
  if (typeof value === "number") return value;
  return Number(value.toString());
}

function arredondar2(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Aplica desconto de alvo de campanha sobre o preço original. */
export function calcularPrecoComDesconto(
  precoOriginal: number,
  tipoDesconto: TipoDesconto,
  valorDesconto: number,
): number {
  if (tipoDesconto === "PRECO_FIXO") {
    return arredondar2(Math.max(0, valorDesconto));
  }
  // PERCENTUAL: 10.00 = 10% off
  const final = precoOriginal * (1 - valorDesconto / 100);
  return arredondar2(Math.max(0, final));
}

function precoAvulsoVigente(
  alvo: AlvoComPreco,
  agora: Date,
): number | null {
  if (
    alvo.precoPromocional == null ||
    !alvo.precoPromocionalInicio ||
    !alvo.precoPromocionalFim
  ) {
    return null;
  }
  const inicio = new Date(alvo.precoPromocionalInicio).getTime();
  const fim = new Date(alvo.precoPromocionalFim).getTime();
  const t = agora.getTime();
  if (t < inicio || t > fim) return null;
  return arredondar2(Math.max(0, toNumber(alvo.precoPromocional)));
}

/**
 * Resolve entre candidatos de campanha + avulso + normal.
 * Maior desconto (menor preço final) ganha. Empate: campanha > avulso > normal.
 */
export function escolherPrecoVigente(
  precoOriginal: number,
  candidatosCampanha: CampanhaAlvoCandidato[],
  precoAvulso: number | null,
): PrecoVigente {
  const original = arredondar2(precoOriginal);

  let melhorCampanha: {
    precoFinal: number;
    campanhaId: string;
    nomeCampanha: string;
  } | null = null;

  for (const c of candidatosCampanha) {
    const final = calcularPrecoComDesconto(
      original,
      c.tipoDesconto,
      toNumber(c.valorDesconto),
    );
    if (!melhorCampanha || final < melhorCampanha.precoFinal) {
      melhorCampanha = {
        precoFinal: final,
        campanhaId: c.campanhaId,
        nomeCampanha: c.nomeCampanha,
      };
    }
  }

  type Opcao = {
    precoFinal: number;
    origem: OrigemPrecoVigente;
    campanhaId?: string;
    nomeCampanha?: string;
  };

  const opcoes: Opcao[] = [{ precoFinal: original, origem: "normal" }];

  if (melhorCampanha) {
    opcoes.push({
      precoFinal: melhorCampanha.precoFinal,
      origem: "campanha",
      campanhaId: melhorCampanha.campanhaId,
      nomeCampanha: melhorCampanha.nomeCampanha,
    });
  }

  if (precoAvulso != null) {
    opcoes.push({
      precoFinal: precoAvulso,
      origem: "promocional_avulso",
    });
  }

  opcoes.sort((a, b) => {
    if (a.precoFinal !== b.precoFinal) return a.precoFinal - b.precoFinal;
    const peso: Record<OrigemPrecoVigente, number> = {
      campanha: 0,
      promocional_avulso: 1,
      normal: 2,
    };
    return peso[a.origem] - peso[b.origem];
  });

  const vencedor = opcoes[0]!;

  return {
    precoFinal: vencedor.precoFinal,
    precoOriginal: original,
    origem: vencedor.origem,
    ...(vencedor.campanhaId
      ? {
          campanhaId: vencedor.campanhaId,
          nomeCampanha: vencedor.nomeCampanha,
        }
      : {}),
  };
}

/**
 * Fonte de verdade de preço para /precos, /checkout e APIs de cobrança.
 * Campanha APROVADA vigente + promocional avulso; o menor preço ganha.
 * Campanhas vencidas (fimEm < agora) são ignoradas sem cron.
 */
export async function resolverPrecoVigente(
  tipoAlvo: TipoAlvo,
  alvo: AlvoComPreco,
  agora: Date = new Date(),
): Promise<PrecoVigente> {
  const precoOriginal = toNumber(alvo.preco);

  const alvos = await prisma.campanhaAlvo.findMany({
    where: {
      tipoAlvo,
      alvoId: alvo.id,
      campanha: {
        status: "APROVADA",
        inicioEm: { lte: agora },
        fimEm: { gte: agora },
      },
    },
    select: {
      tipoDesconto: true,
      valorDesconto: true,
      campanha: { select: { id: true, nome: true } },
    },
  });

  const candidatos: CampanhaAlvoCandidato[] = alvos.map((a) => ({
    campanhaId: a.campanha.id,
    nomeCampanha: a.campanha.nome,
    tipoDesconto: a.tipoDesconto,
    valorDesconto: a.valorDesconto,
  }));

  return escolherPrecoVigente(
    precoOriginal,
    candidatos,
    precoAvulsoVigente(alvo, agora),
  );
}

/** Versão em lote para /precos — uma query de campanhas vigentes. */
export async function resolverPrecosVigentesEmLote(
  tipoAlvo: TipoAlvo,
  alvos: AlvoComPreco[],
  agora: Date = new Date(),
): Promise<Map<string, PrecoVigente>> {
  const resultado = new Map<string, PrecoVigente>();
  if (alvos.length === 0) return resultado;

  const ids = alvos.map((a) => a.id);

  const alvosCampanha = await prisma.campanhaAlvo.findMany({
    where: {
      tipoAlvo,
      alvoId: { in: ids },
      campanha: {
        status: "APROVADA",
        inicioEm: { lte: agora },
        fimEm: { gte: agora },
      },
    },
    select: {
      alvoId: true,
      tipoDesconto: true,
      valorDesconto: true,
      campanha: { select: { id: true, nome: true } },
    },
  });

  const porAlvo = new Map<string, CampanhaAlvoCandidato[]>();
  for (const a of alvosCampanha) {
    const lista = porAlvo.get(a.alvoId) ?? [];
    lista.push({
      campanhaId: a.campanha.id,
      nomeCampanha: a.campanha.nome,
      tipoDesconto: a.tipoDesconto,
      valorDesconto: a.valorDesconto,
    });
    porAlvo.set(a.alvoId, lista);
  }

  for (const alvo of alvos) {
    resultado.set(
      alvo.id,
      escolherPrecoVigente(
        toNumber(alvo.preco),
        porAlvo.get(alvo.id) ?? [],
        precoAvulsoVigente(alvo, agora),
      ),
    );
  }

  return resultado;
}
