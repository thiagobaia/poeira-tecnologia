import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { formatarDataHora } from "@/lib/format";
import { prisma } from "@/lib/prisma";

type Props = { searchParams: Promise<{ dias?: string }> };

const PERIODOS = [7, 30, 90] as const;

/** O que os donos procuram no Ctrl+K e a busca não resolve: vira sinônimo ou função nova. */
export default async function AdminBuscasPage({ searchParams }: Props) {
  await requireSuperAdmin();
  const { dias: diasParam } = await searchParams;
  const dias = PERIODOS.find((p) => String(p) === diasParam) ?? 30;
  const desde = new Date();
  desde.setDate(desde.getDate() - dias);

  const [termos, total] = await Promise.all([
    prisma.buscaSemResultado.groupBy({
      by: ["termo"],
      where: { createdAt: { gte: desde } },
      _count: { _all: true },
      _max: { createdAt: true },
      orderBy: { _count: { termo: "desc" } },
      take: 200,
    }),
    prisma.buscaSemResultado.count({ where: { createdAt: { gte: desde } } }),
  ]);
  const negociosPorTermo = await prisma.buscaSemResultado.groupBy({
    by: ["termo", "negocioId"],
    where: { createdAt: { gte: desde }, termo: { in: termos.map((t) => t.termo) } },
  });
  const negocios = new Map<string, number>();
  for (const n of negociosPorTermo) negocios.set(n.termo, (negocios.get(n.termo) ?? 0) + 1);

  return (
    <AdminPageShell
      eyebrow="Produto"
      title="Buscas sem resultado"
      description="Termos que o dono buscou no painel (Ctrl+K) e não achou nada, ou abriu um resultado e voltou em menos de 5 segundos."
      actions={
        <div className="flex gap-1">
          {PERIODOS.map((p) => (
            <a
              key={p}
              href={`/admin/buscas?dias=${p}`}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${p === dias ? "bg-[#1F5C3F] text-white" : "text-muted hover:text-foreground"}`}
            >
              {p} dias
            </a>
          ))}
        </div>
      }
    >
      <AdminCard static>
        <p className="mb-3 text-sm text-muted">
          {total} {total === 1 ? "registro" : "registros"} · {termos.length} {termos.length === 1 ? "termo" : "termos"}
        </p>
        {termos.length === 0 ? (
          <p className="py-6 text-center text-muted">Nenhuma busca sem resultado no período.</p>
        ) : (
          <table className="w-full text-left text-[15px]">
            <thead>
              <tr className="text-sm text-muted">
                <th className="py-2 font-medium">Termo</th>
                <th className="py-2 text-right font-medium">Vezes</th>
                <th className="py-2 text-right font-medium">Negócios</th>
                <th className="hidden py-2 text-right font-medium sm:table-cell">Última</th>
              </tr>
            </thead>
            <tbody>
              {termos.map((t) => (
                <tr key={t.termo} className="border-t border-border">
                  <td className="py-2 font-semibold text-foreground">{t.termo}</td>
                  <td className="py-2 text-right tabular-nums">{t._count._all}</td>
                  <td className="py-2 text-right tabular-nums">{negocios.get(t.termo) ?? 0}</td>
                  <td className="hidden py-2 text-right text-sm text-muted sm:table-cell">
                    {t._max.createdAt ? formatarDataHora(t._max.createdAt) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>
    </AdminPageShell>
  );
}
