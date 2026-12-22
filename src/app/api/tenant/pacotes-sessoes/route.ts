import { resolvePlanosTenant } from "@/lib/planos-api-server";
import { prisma } from "@/lib/prisma";
import { resolvePetshopUnidade } from "@/lib/petshop-scope";
import {
  cancelarPacoteSessoes,
  criarPacoteSessoes,
  listarPacotesSessoes,
} from "@/lib/pacotes-sessoes-server";
import { criarPacoteSessoesSchema } from "@/lib/validations/pacote-sessoes";
import { getTenantAppPath } from "@/lib/tenant-app-path";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function resolvePetshop(request: Request) {
  const auth = await resolvePlanosTenant(request);
  if (!auth) return { error: NextResponse.json({ error: "Acesso negado." }, { status: 401 }) };
  const { account } = auth;
  const unidade = await resolvePetshopUnidade(account.id);
  if (!unidade) {
    return { error: NextResponse.json({ error: "Unidade petshop não encontrada." }, { status: 404 }) };
  }
  const tenant = new URL(request.url).searchParams.get("tenant")?.trim() ?? "";
  return { account, unidade, tenant };
}

export async function GET(request: Request) {
  const ctx = await resolvePetshop(request);
  if ("error" in ctx && ctx.error) return ctx.error;

  const [pacotes, servicos] = await Promise.all([
    listarPacotesSessoes(ctx.unidade.id),
    prisma.servico.findMany({
      where: {
        accountId: ctx.account.id,
        ativo: true,
        OR: [{ unidadeId: ctx.unidade.id }, { unidadeId: null }],
      },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, preco: true, duracaoMinutos: true },
    }),
  ]);

  return NextResponse.json({
    pacotes,
    servicos: servicos.map((s) => ({
      id: s.id,
      nome: s.nome,
      preco: Number(s.preco),
      duracaoMinutos: s.duracaoMinutos,
    })),
  });
}

export async function POST(request: Request) {
  const ctx = await resolvePetshop(request);
  if ("error" in ctx && ctx.error) return ctx.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const parsed = criarPacoteSessoesSchema.safeParse(body);
  if (!parsed.success) {
    const first = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0];
    return NextResponse.json({ error: first ?? "Dados inválidos." }, { status: 400 });
  }

  const petId = parsed.data.petId?.trim() ?? "";
  if (!petId) {
    return NextResponse.json({ error: "Selecione o pet." }, { status: 400 });
  }

  const result = await criarPacoteSessoes({
    accountId: ctx.account.id,
    unidadeId: ctx.unidade.id,
    clienteId: parsed.data.clienteId,
    petId,
    servicoId: parsed.data.servicoId,
    totalSessoes: parsed.data.totalSessoes,
    precoTotal: parsed.data.precoTotal,
    validadePreset: parsed.data.validadePreset ?? "none",
    permiteUsarExpirado: parsed.data.permiteUsarExpirado ?? false,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  if (ctx.tenant) {
    revalidatePath(getTenantAppPath(ctx.tenant, "/planos"));
    revalidatePath(getTenantAppPath(ctx.tenant, "/clientes"));
    revalidatePath(getTenantAppPath(ctx.tenant, "/pets"));
  }

  return NextResponse.json({ pacote: result.pacote });
}

export async function PATCH(request: Request) {
  const ctx = await resolvePetshop(request);
  if ("error" in ctx && ctx.error) return ctx.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const id = typeof (body as { id?: unknown }).id === "string"
    ? (body as { id: string }).id
    : "";
  const acao = (body as { acao?: unknown }).acao;
  if (!id || acao !== "cancelar") {
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  }

  const result = await cancelarPacoteSessoes(ctx.unidade.id, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  if (ctx.tenant) {
    revalidatePath(getTenantAppPath(ctx.tenant, "/planos"));
    revalidatePath(getTenantAppPath(ctx.tenant, "/clientes"));
    revalidatePath(getTenantAppPath(ctx.tenant, "/pets"));
  }

  return NextResponse.json({ ok: true });
}
