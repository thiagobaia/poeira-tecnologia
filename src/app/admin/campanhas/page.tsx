import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { Vazio } from "@/components/admin-novo/kit";
import type { CampanhaStatus } from "@/generated/prisma/client";
import { CAMPANHA_STATUS_LABELS } from "@/lib/campanhas-shared";
import { cn } from "@/lib/cn";
import { prisma } from "@/lib/prisma";
import { ArrowUpRight, CalendarRange, Megaphone, Plus, Users } from "lucide-react";
import Link from "next/link";

const FILTROS: { value: CampanhaStatus | ""; label: string }[] = [
  { value: "", label: "Todas" },
  { value: "RASCUNHO", label: "Rascunho" },
  { value: "EM_REVISAO", label: "Aguardando" },
  { value: "REVISAO_SOLICITADA", label: "Revisão" },
  { value: "APROVADA", label: "Aprovada" },
  { value: "CANCELADA", label: "Cancelada" },
];
const STATUS_VALIDOS = FILTROS.map((f) => f.value).filter(Boolean) as CampanhaStatus[];
const TOM: Record<CampanhaStatus, string> = {
  RASCUNHO: "border-border text-muted",
  EM_REVISAO: "border-amber-500/30 text-amber-700",
  REVISAO_SOLICITADA: "border-orange-500/30 text-orange-700",
  APROVADA: "border-emerald-500/25 text-emerald-700",
  CANCELADA: "border-red-500/25 text-red-600",
};
const FMT = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

type PageProps = { searchParams: Promise<{ status?: string }> };

export default async function AdminCampanhasPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const statusFiltro = params.status && STATUS_VALIDOS.includes(params.status as CampanhaStatus) ? (params.status as CampanhaStatus) : null;

  const [campanhas, porStatus] = await Promise.all([
    prisma.campanha.findMany({
      where: statusFiltro ? { status: statusFiltro } : {},
      orderBy: { atualizadaEm: "desc" },
      include: { _count: { select: { alvos: true } } },
    }),
    prisma.campanha.groupBy({ by: ["status"], _count: true }),
  ]);
  const contagem = Object.fromEntries(porStatus.map((s) => [s.status, s._count])) as Record<string, number>;
  const total = porStatus.reduce((a, s) => a + s._count, 0);
  const agora = new Date();

  const novo = (
    <Link href="/admin/campanhas/nova" className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-white shadow-sm hover:opacity-90">
      <Plus className="size-4" aria-hidden /> Nova campanha
    </Link>
  );

  return (
    <AdminPageShell title="Campanhas" description="Promoções com começo e fim, pro público certo. Você cria, revisa e acompanha aqui." actions={novo}>
      {total === 0 ? (
        <Vazio
          icone={<Megaphone className="size-5" aria-hidden />}
          titulo="Sua primeira campanha"
          texto="Uma campanha é uma promoção com prazo: um desconto de inauguração, um mês com plano mais barato, um bônus pra quem indicar."
          passos={["Dê um nome e escolha o período", "Escolha quem recebe: todos ou só alguns clientes", "Mande pra revisão e aprove quando estiver certo"]}
          acao={{ href: "/admin/campanhas/nova", rotulo: "Criar campanha" }}
        />
      ) : (
        <div className="space-y-4">
          <nav className="admin-pilula inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1" aria-label="Filtrar campanhas">
            {FILTROS.map((f) => {
              const ativo = (statusFiltro ?? "") === f.value;
              const qtd = f.value ? contagem[f.value] ?? 0 : total;
              return (
                <Link key={f.value || "todas"} href={f.value ? `/admin/campanhas?status=${f.value}` : "/admin/campanhas"}
                  className={cn("inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium", ativo ? "bg-foreground text-background" : "text-muted hover:text-foreground")}>
                  {f.label}
                  <span className={cn("rounded-full px-1.5 text-[11px] font-semibold", ativo ? "bg-background/20" : "bg-foreground/[0.06]")}>{qtd}</span>
                </Link>
              );
            })}
          </nav>
          {campanhas.length === 0 ? (
            <div className="admin-cartao rounded-[22px] px-6 py-12 text-center text-sm text-muted">Nenhuma campanha nessa situação.</div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {campanhas.map((c) => {
                const no = c.inicioEm <= agora && c.fimEm >= agora && c.status === "APROVADA";
                const dur = Math.max(1, c.fimEm.getTime() - c.inicioEm.getTime());
                const pct = Math.min(100, Math.max(0, ((agora.getTime() - c.inicioEm.getTime()) / dur) * 100));
                return (
                  <li key={c.id}>
                    <Link href={`/admin/campanhas/${c.id}`} className={cn("group flex h-full flex-col rounded-[22px] p-5 transition-transform hover:-translate-y-0.5", no ? "admin-cartao-escuro" : "admin-cartao")}>
                      <div className="flex items-start justify-between gap-3">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium", no ? "border-white/20 text-white" : TOM[c.status])}>
                          {no ? <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" /> : null}
                          {no ? "No ar" : CAMPANHA_STATUS_LABELS[c.status]}
                        </span>
                        <ArrowUpRight className={cn("size-5", no ? "text-white/60" : "text-muted")} aria-hidden />
                      </div>
                      <p className="mt-4 text-lg font-semibold leading-snug">{c.nome}</p>
                      <div className={cn("mt-auto space-y-3 pt-6 text-sm", no ? "text-white/70" : "text-muted")}>
                        <p className="flex items-center gap-2"><CalendarRange className="size-4" aria-hidden /> {FMT.format(c.inicioEm)} — {FMT.format(c.fimEm)}</p>
                        <p className="flex items-center gap-2"><Users className="size-4" aria-hidden /> {c._count.alvos} {c._count.alvos === 1 ? "cliente" : "clientes"}</p>
                        <div className={cn("h-1.5 overflow-hidden rounded-full", no ? "bg-white/10" : "bg-foreground/[0.07]")}>
                          <div className="admin-barra-ativa h-full rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </AdminPageShell>
  );
}
