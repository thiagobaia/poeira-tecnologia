"use client";

import { Avatar, Cartao, Dinheiro, Selo } from "@/components/admin-novo/kit";
import { cn } from "@/lib/cn";
import { CalendarDays, Download, FileText, FileUp, Loader2 } from "lucide-react";
import { PremiumPagination } from "@/components/ui/premium-pagination";
import type { TransacaoAdmin } from "@/lib/admin-financeiro";
import { formatarDataHora } from "@/lib/format";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type Filtros = {
  inicio: string;
  fim: string;
  tipo: string;
  status: string;
  metodo: string;
  page: number;
};

function rotuloMetodo(m: string | null | undefined) {
  if (m === "PIX") return "Pix";
  if (m === "CARTAO") return "Cartão";
  if (m === "BOLETO") return "Boleto";
  return m === "OUTRO" ? "Outro" : (m ?? "—");
}

function rotuloTipo(tipo: TransacaoAdmin["tipo"]) {
  if (tipo === "NICHO") return "Assinatura";
  if (tipo === "FERRAMENTA") return "Ferramenta";
  return "Serviço";
}

function rotuloStatus(status: TransacaoAdmin["status"]) {
  if (status === "pago") return "Pago";
  if (status === "pendente") return "Aguardando";
  if (status === "reembolsado") return "Reembolsado";
  return "Recusado";
}

function transacaoTipoNf(tipo: TransacaoAdmin["tipo"]) {
  if (tipo === "NICHO") return "SUBSCRIPTION";
  if (tipo === "FERRAMENTA") return "FERRAMENTA";
  return "SERVICO";
}

export function AdminFinanceiroTransacoes({
  itens,
  total,
  page,
  pageSize,
  filtros,
}: {
  itens: TransacaoAdmin[];
  total: number;
  page: number;
  pageSize: number;
  filtros: Filtros;
}) {
  const router = useRouter();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  function aplicar(next: Partial<Filtros>) {
    const merged = { ...filtros, ...next, page: next.page ?? 1 };
    const params = new URLSearchParams();
    params.set("inicio", merged.inicio);
    params.set("fim", merged.fim);
    if (merged.tipo) params.set("tipo", merged.tipo);
    if (merged.status) params.set("status", merged.status);
    if (merged.metodo) params.set("metodo", merged.metodo);
    if (merged.page > 1) params.set("page", String(merged.page));
    router.push(`/admin/financeiro/transacoes?${params.toString()}`);
  }

  const csvHref = `/api/admin/financeiro/transacoes?${new URLSearchParams({
    inicio: filtros.inicio,
    fim: filtros.fim,
    ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
    ...(filtros.status ? { status: filtros.status } : {}),
    ...(filtros.metodo ? { metodo: filtros.metodo } : {}),
    format: "csv",
  }).toString()}`;

  async function anexarNf(item: TransacaoAdmin, file: File, numero: string) {
    setUploadingId(item.id);
    try {
      const body = new FormData();
      body.set("arquivo", file);
      body.set("transacaoTipo", transacaoTipoNf(item.tipo));
      body.set("transacaoId", item.id);
      body.set("accountId", item.accountId);
      if (numero.trim()) body.set("numero", numero.trim());
      const res = await fetch("/api/admin/financeiro/notas", {
        method: "POST",
        body,
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Não foi possível anexar a NF.");
        return;
      }
      toast.success("Nota fiscal anexada.");
      router.refresh();
    } catch {
      toast.error("Falha no upload da NF.");
    } finally {
      setUploadingId(null);
    }
  }

  const pagos = itens.filter((t) => t.status === "pago").reduce((a, t) => a + Number(t.valor), 0);
  const recusados = itens.filter((t) => t.status === "recusado").length;

  return (
    <div className="space-y-4">
      <form
        className="admin-cartao flex flex-wrap items-center gap-2 rounded-[22px] p-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          aplicar({
            inicio: (form.elements.namedItem("inicio") as HTMLInputElement).value,
            fim: (form.elements.namedItem("fim") as HTMLInputElement).value,
            tipo: (form.elements.namedItem("tipo") as HTMLSelectElement).value,
            status: (form.elements.namedItem("status") as HTMLSelectElement).value,
            metodo: (form.elements.namedItem("metodo") as HTMLSelectElement).value,
            page: 1,
          });
        }}
      >
        <span className="flex w-full items-center gap-1.5 pl-2 sm:w-auto">
          <CalendarDays className="size-4 text-muted" aria-hidden />
          <input name="inicio" type="date" aria-label="De" defaultValue={filtros.inicio} className="min-w-0 flex-1 h-10 rounded-full border border-border bg-surface px-3.5 text-sm" />
          <span className="text-sm text-muted">até</span>
          <input name="fim" type="date" aria-label="Até" defaultValue={filtros.fim} className="min-w-0 flex-1 h-10 rounded-full border border-border bg-surface px-3.5 text-sm" />
        </span>
        <select name="tipo" aria-label="Tipo" defaultValue={filtros.tipo} className="h-10 rounded-full border border-border bg-surface px-3.5 text-sm">
          <option value="">Tudo</option>
          <option value="NICHO">Assinaturas</option>
          <option value="FERRAMENTA">Ferramentas</option>
          <option value="SERVICO">Serviços</option>
        </select>
        <select name="status" aria-label="Situação" defaultValue={filtros.status} className="h-10 rounded-full border border-border bg-surface px-3.5 text-sm">
          <option value="">Qualquer situação</option>
          <option value="pago">Pago</option>
          <option value="pendente">Aguardando</option>
          <option value="recusado">Recusado</option>
          <option value="reembolsado">Reembolsado</option>
        </select>
        <select name="metodo" aria-label="Forma de pagamento" defaultValue={filtros.metodo} className="h-10 rounded-full border border-border bg-surface px-3.5 text-sm">
          <option value="">Pix e cartão</option>
          <option value="PIX">Pix</option>
          <option value="CARTAO">Cartão</option>
        </select>
        <span className="ml-auto flex gap-2">
          <a href={csvHref} className="admin-pilula inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-foreground">
            <Download className="size-4" aria-hidden /> Planilha
          </a>
          <button type="submit" className="h-10 rounded-full bg-foreground px-5 text-sm font-semibold text-background">Filtrar</button>
        </span>
      </form>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Cartao escuro className="col-span-2 sm:col-span-1">
          <p className="text-sm font-medium">Entrou no período</p>
          <p className="mt-3 font-display text-3xl font-bold"><Dinheiro valor={pagos} /></p>
        </Cartao>
        <Cartao>
          <p className="text-sm font-medium text-foreground">Cobranças</p>
          <p className="mt-3 font-display text-3xl font-bold text-foreground">{total}</p>
        </Cartao>
        <Cartao>
          <p className="text-sm font-medium text-foreground">Recusadas</p>
          <p className={cn("mt-3 font-display text-3xl font-bold", recusados ? "text-red-600" : "text-foreground")}>{recusados}</p>
        </Cartao>
      </div>

      <div className="admin-cartao relative overflow-x-auto rounded-[22px] p-2 sm:p-3">
        {itens.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-semibold text-foreground">Nenhuma cobrança nesse período</p>
            <p className="mt-1 text-sm text-muted">Mude as datas ou os filtros acima.</p>
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="px-3 py-2.5 font-medium">Cliente</th>
                <th className="px-3 py-2.5 font-medium">O que pagou</th>
                <th className="px-3 py-2.5 font-medium">Situação</th>
                <th className="px-3 py-2.5 font-medium">Quando</th>
                <th className="px-3 py-2.5 text-right font-medium">Valor</th>
                <th className="px-3 py-2.5 text-right font-medium">Nota</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item) => (
                <tr key={`${item.tipo}-${item.id}`} className="border-t border-[var(--color-border-subtle,var(--border))]">
                  <td className="px-3 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar nome={item.clienteNome} tamanho={32} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">{item.clienteNome}</span>
                        <span className="block truncate text-xs text-muted">{item.clienteEmail}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="block text-foreground">{item.descricao}</span>
                    <span className="block text-xs text-muted" title={item.mpId ? `Mercado Pago ${item.mpId}` : undefined}>{rotuloTipo(item.tipo)} · {rotuloMetodo(item.metodo)}</span>
                  </td>
                  <td className="px-3 py-3">
                    <Selo tom={item.status === "pago" ? "verde" : item.status === "pendente" ? "ambar" : item.status === "reembolsado" ? "cinza" : "vermelho"}>{rotuloStatus(item.status)}</Selo>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{formatarDataHora(item.data)}</td>
                  <td className={cn("whitespace-nowrap px-3 py-3 text-right font-semibold", item.status === "pago" ? "text-emerald-600" : "text-muted")}>
                    {item.status === "pago" ? "+" : ""}<Dinheiro valor={Number(item.valor)} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    {item.notaArquivo ? (
                      <a href={item.notaArquivo} target="_blank" rel="noreferrer" title="Ver nota fiscal" aria-label="Ver nota fiscal"
                        className="inline-grid size-9 place-items-center rounded-full bg-foreground/[0.05] text-foreground">
                        <FileText className="size-4" aria-hidden />
                      </a>
                    ) : (
                      <label title="Anexar nota fiscal (PDF)" className="inline-grid size-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-foreground/[0.05] hover:text-foreground">
                        {uploadingId === item.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
                        <span className="sr-only">Anexar nota fiscal</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          className="hidden"
                          disabled={uploadingId === item.id}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const numero = window.prompt("Número da NF (opcional)") ?? "";
                            void anexarNf(item, file, numero);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {totalPages > 1 ? (
          <div className="p-3">
            <PremiumPagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              onPrevious={() => aplicar({ page: Math.max(1, page - 1) })}
              onNext={() => aplicar({ page: Math.min(totalPages, page + 1) })}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
