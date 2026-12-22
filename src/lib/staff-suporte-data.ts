import type { CargoPlataforma, ChamadoAreaDestino } from "@/generated/prisma/client";
import { areaDoCargo } from "@/lib/chamado-areas";
import { prisma } from "@/lib/prisma";
import { esperaEquipe } from "@/lib/suporte-chamados";
import { readFileSync } from "node:fs";
import path from "node:path";

let cachedVersao: string | null = null;

export function lerVersaoApp(): string {
  if (cachedVersao != null) return cachedVersao;
  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      version?: string;
    };
    cachedVersao = pkg.version ?? "0.0.0";
  } catch {
    cachedVersao = "0.0.0";
  }
  return cachedVersao;
}

export async function carregarChamadosStaff(opts: {
  cargo: CargoPlataforma;
  userId: string;
}) {
  const area = areaDoCargo(opts.cargo);
  const areaRecebidos: ChamadoAreaDestino | null =
    area && area !== "ADMIN" ? area : null;

  const [recebidosRaw, meusRaw] = await Promise.all([
    areaRecebidos
      ? prisma.chamado.findMany({
          where: {
            areaDestino: areaRecebidos,
            status: {
              in: [
                "ABERTO",
                "EM_ATENDIMENTO",
                "AGUARDANDO_CLIENTE",
                "AGUARDANDO_INTERNO",
              ],
            },
          },
          select: {
            id: true,
            titulo: true,
            status: true,
            prioridade: true,
            areaDestino: true,
            criadoEm: true,
            abertoPor: true,
            account: { select: { nome: true } },
            atendente: { select: { nome: true } },
            equipeLeuEm: true,
            mensagens: { orderBy: { criadoEm: "desc" }, take: 1, select: { autorTipo: true, criadoEm: true } },
            _count: { select: { mensagens: true } },
          },
          orderBy: [{ prioridade: "desc" }, { criadoEm: "asc" }],
          take: 100,
        })
      : Promise.resolve([]),
    prisma.chamado.findMany({
      where: { abertoPorUserId: opts.userId },
      select: {
        id: true,
        titulo: true,
        status: true,
        prioridade: true,
        areaDestino: true,
        criadoEm: true,
        abertoPor: true,
        account: { select: { nome: true } },
        atendente: { select: { nome: true } },
        equipeLeuEm: true,
            mensagens: { orderBy: { criadoEm: "desc" }, take: 1, select: { autorTipo: true, criadoEm: true } },
            _count: { select: { mensagens: true } },
      },
      orderBy: { criadoEm: "desc" },
      take: 50,
    }),
  ]);

  const mapItem = (c: (typeof meusRaw)[number]) => ({
    id: c.id,
    nova: c.status !== "RESOLVIDO" && c.status !== "FECHADO" && esperaEquipe(c),
    titulo: c.titulo,
    status: c.status,
    prioridade: c.prioridade,
    areaDestino: c.areaDestino,
    criadoEm: c.criadoEm,
    _count: c._count,
    nomeAbridor: c.account?.nome ?? c.abertoPor,
    atendenteNome: c.atendente?.nome ?? null,
  });

  return {
    // Quem está esperando vem primeiro.
    recebidos: recebidosRaw.map(mapItem).sort((a, b) => Number(b.nova) - Number(a.nova)),
    meus: meusRaw.map(mapItem),
    versao: lerVersaoApp(),
  };
}
