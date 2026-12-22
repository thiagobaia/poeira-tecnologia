import { AdminFinanceiroTransacoes } from "@/components/admin/admin-financeiro-transacoes";
import { AdminPageShell } from "@/components/admin/admin-page-shell";
import {
  isTransacaoStatusUi,
  isTransacaoTipo,
  listarTransacoesAdmin,
} from "@/lib/admin-financeiro";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { getMesAtualRange, resolveFiltroPeriodo } from "@/lib/financeiro-periodo";

const PAGE_SIZE = 25;

function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

type Props = {
  searchParams: Promise<{
    inicio?: string;
    fim?: string;
    tipo?: string;
    status?: string;
    metodo?: string;
    page?: string;
  }>;
};

export default async function AdminFinanceiroTransacoesPage({ searchParams }: Props) {
  await requireSuperAdmin();
  const params = await searchParams;
  const mes = getMesAtualRange();
  const inicioStr = params.inicio ?? ymd(mes.inicio);
  const fimStr = params.fim ?? ymd(mes.fim);
  const range = resolveFiltroPeriodo({
    tipo: "custom",
    inicio: inicioStr,
    fim: fimStr,
  });
  const page = Math.max(1, Number(params.page ?? "1") || 1);
  const tipo = isTransacaoTipo(params.tipo) ? params.tipo : undefined;
  const status = isTransacaoStatusUi(params.status) ? params.status : undefined;
  const metodo =
    params.metodo === "PIX" || params.metodo === "CARTAO" ? params.metodo : undefined;

  const { itens, total } = await listarTransacoesAdmin({
    inicio: range.inicio,
    fim: range.fim,
    tipo,
    status,
    metodo,
    page,
    pageSize: PAGE_SIZE,
  });

  return (
    <AdminPageShell
      title="Transações"
      description="Todas as cobranças, inclusive tentativas recusadas pelo Mercado Pago."
    >
      <AdminFinanceiroTransacoes
        itens={itens}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        filtros={{
          inicio: inicioStr,
          fim: fimStr,
          tipo: tipo ?? "",
          status: status ?? "",
          metodo: metodo ?? "",
          page,
        }}
      />
    </AdminPageShell>
  );
}
