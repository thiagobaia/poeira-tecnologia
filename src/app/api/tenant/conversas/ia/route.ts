import { acessoConversas, erro } from "@/lib/conversas/acesso";
import { ehPermissao, PERMISSOES } from "@/lib/conversas/acoes";
import { temTranscricao } from "@/lib/conversas/midia";
import { lerIaPlataforma } from "@/lib/conversas/ia-chave";
import { apagarChave, listarChaves, salvarChave } from "@/lib/ia/chaves-conta";
import { CATALOGO_IA, PROVEDORES_IA } from "@/lib/ia/provedores/catalogo";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Atendente com IA da unidade. O modo vem do admin da plataforma:
 * PLATAFORMA (já vem incluso), CLIENTE (o negócio cola a própria chave) ou DESLIGADA.
 */
export async function GET(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const [plataforma, config, chaves, ouveAudio] = await Promise.all([
    lerIaPlataforma(),
    prisma.conversaIaUnidade.findUnique({ where: { unidadeId: a.unidadeId } }),
    listarChaves(a.accountId),
    temTranscricao(a.accountId),
  ]);
  const ativa = chaves.find((c) => c.ativa) ?? null;
  return NextResponse.json(
    {
      modo: plataforma.modo,
      // No modo PLATAFORMA a chave é do admin: o negócio só vê se está pronta.
      prontaNaPlataforma: plataforma.modo === "PLATAFORMA" && Boolean(plataforma.provedor),
      ligada: config?.ligada ?? false,
      instrucoes: config?.instrucoes ?? "",
      ouveAudio,
      permissoes: PERMISSOES.map((p) => ({ id: p.id, rotulo: p.rotulo, ligada: !(config?.acoesDesligadas ?? []).includes(p.id) })),
      chave: plataforma.modo === "CLIENTE" && ativa ? { provedor: ativa.provedor, nome: CATALOGO_IA[ativa.provedor].nome, ultimos4: ativa.ultimos4, modelo: ativa.modelo } : null,
      provedores: PROVEDORES_IA.map((p) => ({ id: p, nome: CATALOGO_IA[p].nome, modelo: CATALOGO_IA[p].modeloPadrao, ondePegar: CATALOGO_IA[p].ondePegar })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const ajuste = z.object({
  ligada: z.boolean(),
  instrucoes: z.string().max(4000),
  acoesDesligadas: z.array(z.string()).max(20).transform((l) => [...new Set(l.filter(ehPermissao))]).optional(),
});

export async function PUT(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const lido = ajuste.safeParse(await request.json().catch(() => null));
  if (!lido.success) return erro("Dados inválidos.", 400);
  if ((await lerIaPlataforma()).modo === "DESLIGADA" && lido.data.ligada) return erro("A IA está desligada nesta plataforma.", 400);
  await prisma.conversaIaUnidade.upsert({
    where: { unidadeId: a.unidadeId },
    create: { unidadeId: a.unidadeId, ...lido.data },
    update: lido.data,
  });
  return NextResponse.json({ ok: true });
}

const chave = z.object({ provedor: z.string(), chave: z.string(), modelo: z.string() });

/** Negócio cola a própria chave (só no modo CLIENTE). Testa antes de guardar. */
export async function POST(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  if ((await lerIaPlataforma()).modo !== "CLIENTE") return erro("Nesta plataforma a chave de IA não é do negócio.", 400);
  const lido = chave.safeParse(await request.json().catch(() => null));
  if (!lido.success) return erro("Dados inválidos.", 400);
  const r = await salvarChave(a.accountId, lido.data.provedor, lido.data.chave, lido.data.modelo);
  const nome = CATALOGO_IA[lido.data.provedor as keyof typeof CATALOGO_IA]?.nome;
  const ligada = (await prisma.conversaIaUnidade.findUnique({ where: { unidadeId: a.unidadeId }, select: { ligada: true } }))?.ligada;
  return NextResponse.json(
    r.ok ? { ok: true, mensagem: ligada ? `Funcionou. O atendente já usa ${nome}.` : `A chave do ${nome} funciona. Agora ligue "IA responde as conversas" e clique em Salvar.` } : r,
    { status: r.ok ? 200 : 400 },
  );
}

export async function DELETE(request: Request) {
  const a = await acessoConversas(request);
  if (!a) return erro("Acesso negado.", 401);
  const provedor = new URL(request.url).searchParams.get("provedor");
  const r = await apagarChave(a.accountId, provedor);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
