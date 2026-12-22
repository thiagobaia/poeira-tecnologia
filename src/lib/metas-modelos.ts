import { isDogWalker, isHotelCreche } from "@/lib/nicho-vocabulario";

/** Tipos, fontes e modelos de meta (servidor e cliente). */

export type TipoMeta = "CAIXINHA" | "FATURAMENTO" | "CLIENTES";
export type FonteMeta = "LUCRO" | "PRODUTOS" | "CLUBE" | "SERVICO" | "SEMANAL";
export type RegraMeta = {
  fonte: FonteMeta;
  /** PERCENTUAL: % do que a fonte rendeu na semana. FIXO: R$ por venda/assinatura/atendimento (SEMANAL e LUCRO: R$ por semana). */
  tipo: "PERCENTUAL" | "FIXO";
  valor: number;
  servicoId?: string | null;
};

export const FONTES_META: Array<{ id: FonteMeta; rotulo: string; fixo: string }> = [
  { id: "LUCRO", rotulo: "Lucro da semana", fixo: "R$ por semana" },
  { id: "PRODUTOS", rotulo: "Venda de produtos", fixo: "R$ por venda" },
  { id: "CLUBE", rotulo: "Assinaturas do clube", fixo: "R$ por assinatura" },
  { id: "SERVICO", rotulo: "Um serviço específico", fixo: "R$ por atendimento" },
  { id: "SEMANAL", rotulo: "Valor fixo por semana", fixo: "R$ por semana" },
];

export function parseRegras(valor: unknown): RegraMeta[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((r) => {
    const fonte = r?.fonte;
    if (!FONTES_META.some((f) => f.id === fonte)) return [];
    const tipo = r?.tipo === "FIXO" || fonte === "SEMANAL" ? "FIXO" : "PERCENTUAL";
    const v = Number(r?.valor);
    if (!Number.isFinite(v) || v <= 0) return [];
    return [{ fonte, tipo, valor: v, servicoId: typeof r?.servicoId === "string" ? r.servicoId : null }];
  });
}

export type ModeloMeta = { id: string; nome: string; valor: number };

/** Metas sugeridas do nicho (o dono pode criar qualquer outra). */
export function modelosDeMeta(nicho: string | null | undefined, subSegmento: string | null | undefined): ModeloMeta[] {
  if (nicho === "PETSHOP" && isHotelCreche(subSegmento)) {
    return [
      { id: "mais-baias", nome: "Mais baias", valor: 4000 },
      { id: "camera-tutores", nome: "Câmera pros tutores", valor: 800 },
      { id: "area-externa", nome: "Área externa", valor: 10000 },
    ];
  }
  if (nicho === "PETSHOP" && isDogWalker(subSegmento)) {
    return [
      { id: "carro-moto", nome: "Carro ou moto", valor: 25000 },
      { id: "seguro", nome: "Seguro", valor: 1500 },
      { id: "equipamento-passeio", nome: "Equipamento de passeio", valor: 600 },
    ];
  }
  if (nicho === "PETSHOP") {
    return [
      { id: "secador-soprador", nome: "Secador soprador", valor: 1200 },
      { id: "banheira-nova", nome: "Banheira nova", valor: 2500 },
      { id: "van-leva-traz", nome: "Van de leva-e-traz", valor: 45000 },
      { id: "reforma-tosa", nome: "Reforma da tosa", valor: 6000 },
    ];
  }
  if (nicho === "ESTETICA") {
    return [
      { id: "maca-nova", nome: "Maca nova", valor: 1800 },
      { id: "equipamento", nome: "Equipamento (laser/radiofrequência)", valor: 15000 },
      { id: "curso", nome: "Curso de especialização", valor: 3000 },
      { id: "reforma-sala", nome: "Reforma da sala", valor: 8000 },
    ];
  }
  return [
    { id: "cadeira-nova", nome: "Cadeira nova", valor: 2500 },
    { id: "maquina-profissional", nome: "Máquina profissional", valor: 900 },
    { id: "reforma-salao", nome: "Reforma do salão", valor: 8000 },
    { id: "segunda-cadeira", nome: "Segunda cadeira / contratar barbeiro", valor: 3000 },
  ];
}

/**
 * "Corte" → "cortes", "Design de sobrancelha" → "designs de sobrancelha";
 * nome composto sem "de" vira "atendimentos de passeio individual (30 min)".
 */
export function pluralServico(nome: string, n: number): string {
  const baixo = nome.trim().toLowerCase();
  if (n === 1) return baixo;
  const [primeira, segunda, ...resto] = baixo.split(" ");
  if (segunda && segunda !== "de" && segunda !== "da" && segunda !== "do") return `atendimentos de ${baixo}`;
  const plural = /[rz]$/.test(primeira)
    ? `${primeira}es`
    : /s$/.test(primeira)
      ? primeira
      : /m$/.test(primeira)
        ? `${primeira.slice(0, -1)}ns`
        : `${primeira}s`;
  return [plural, ...(segunda ? [segunda] : []), ...resto].join(" ");
}
