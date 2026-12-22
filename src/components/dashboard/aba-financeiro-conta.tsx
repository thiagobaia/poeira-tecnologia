"use client";

import { PremiumPageCard } from "@/components/ui/premium-card";
import { formatarData, formatarMoeda } from "@/lib/format";

export type PagamentoClienteItem = {
  id: string;
  data: string;
  descricao: string;
  valor: string;
  status: string;
  tipo: string;
};

export type NotaClienteItem = {
  id: string;
  transacaoId: string;
  transacaoTipo: string;
  numero: string | null;
  arquivo: string;
  criadoEm: string;
};

type Props = {
  proximaCobranca: string | null;
  valorProxima: string | null;
  pagamentos: PagamentoClienteItem[];
  notas: NotaClienteItem[];
};

export function AbaFinanceiroConta({
  proximaCobranca,
  valorProxima,
  pagamentos,
  notas,
}: Props) {
  return (
    <div className="space-y-6">
      <PremiumPageCard context="financeiro" aria-label="Pagamentos Poeira Tecnologia">
        <h2 className="text-xl font-bold text-foreground">Pagamentos Poeira Tecnologia</h2>
        <p className="mt-1 text-[15px] text-muted">
          Histórico da sua conta, próxima cobrança e notas fiscais anexadas.
        </p>
        <div className="mt-5 rounded-2xl border border-border bg-foreground/[0.03] p-4">
          <p className="text-[15px] text-muted">Próxima cobrança</p>
          <p className="mt-1 text-lg font-semibold text-foreground">
            {proximaCobranca
              ? `${formatarData(proximaCobranca)}${valorProxima ? ` · ${formatarMoeda(valorProxima)}` : ""}`
              : "Nenhuma cobrança agendada"}
          </p>
        </div>
      </PremiumPageCard>

      <PremiumPageCard context="financeiro" aria-label="Histórico de pagamentos">
        <h3 className="text-lg font-semibold text-foreground">Histórico</h3>
        {pagamentos.length === 0 ? (
          <p className="mt-3 text-[15px] text-muted">Nenhum pagamento ainda.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-border text-muted">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Descrição</th>
                  <th className="py-2 pr-3 font-medium">Valor</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium">NF</th>
                </tr>
              </thead>
              <tbody>
                {pagamentos.map((p) => (
                  <tr key={`${p.tipo}-${p.id}`} className="border-b border-border/70">
                    <td className="py-3 pr-3 whitespace-nowrap">{formatarData(p.data)}</td>
                    <td className="py-3 pr-3">{p.descricao}</td>
                    <td className="py-3 pr-3">{formatarMoeda(p.valor)}</td>
                    <td className="py-3 pr-3">{p.status}</td>
                    <td className="py-3">
                      <NotaLink notas={notas} tipo={p.tipo} transacaoId={p.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PremiumPageCard>
    </div>
  );
}

function NotaLink({
  notas,
  tipo,
  transacaoId,
}: {
  notas: NotaClienteItem[];
  tipo: string;
  transacaoId: string;
}) {
  const encontrada = notas.find(
    (n) => n.transacaoTipo === tipo && n.transacaoId === transacaoId,
  );
  if (!encontrada) return <span className="text-muted">—</span>;
  return (
    <a
      href={encontrada.arquivo}
      className="font-medium text-[#1F5C3F] underline"
      target="_blank"
      rel="noreferrer"
    >
      {encontrada.numero ? `NF ${encontrada.numero}` : "Baixar PDF"}
    </a>
  );
}
