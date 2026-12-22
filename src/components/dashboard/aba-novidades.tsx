import { PremiumPageCard } from "@/components/ui/premium-card";
import { cn } from "@/lib/cn";

const NOVIDADES = [
  {
    data: "25/06/2026",
    tag: "Novo",
    tagCor: "bg-[#1F5C3F]/10 text-[#1F5C3F]",
    titulo: "Módulo financeiro completo",
    descricao:
      "Agora você pode registrar receitas, despesas, metas e acompanhar o fluxo de caixa direto no painel.",
  },
  {
    data: "20/06/2026",
    tag: "Melhoria",
    tagCor: "bg-emerald-500/10 text-emerald-600",
    titulo: "Agenda com encaixes inteligentes",
    descricao:
      "O sistema agora detecta horários disponíveis automaticamente e sugere encaixes para novos agendamentos.",
  },
  {
    data: "15/06/2026",
    tag: "Novo",
    tagCor: "bg-[#1F5C3F]/10 text-[#1F5C3F]",
    titulo: "WhatsApp integrado",
    descricao:
      "Conecte seu número e envie confirmações, lembretes e mensagens automáticas para seus clientes.",
  },
  {
    data: "10/06/2026",
    tag: "Correção",
    tagCor: "bg-amber-500/10 text-amber-600",
    titulo: "Melhorias de performance",
    descricao:
      "Carregamento do painel até 3x mais rápido. Otimizações gerais na agenda e na lista de clientes.",
  },
];

export function AbaNovidades() {
  return (
    <PremiumPageCard context="servicos" aria-label="Novidades">
      <div className="space-y-4">
        <div>
          <h3 className="font-semibold text-foreground">
            Novidades da plataforma
          </h3>
          <p className="mt-1 text-sm text-muted">
            Acompanhe as últimas atualizações e melhorias da Poeira Tecnologia.
          </p>
        </div>

        <div className="space-y-3">
          {NOVIDADES.map((novidade, i) => (
            <div
              key={i}
              className="rounded-2xl border border-border bg-surface p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                      novidade.tagCor,
                    )}
                  >
                    {novidade.tag}
                  </span>
                  <h4 className="font-semibold text-foreground">
                    {novidade.titulo}
                  </h4>
                </div>
                <span className="shrink-0 text-xs text-muted">
                  {novidade.data}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {novidade.descricao}
              </p>
            </div>
          ))}
        </div>

        <p className="pt-4 text-center text-xs text-muted">
          Mais atualizações em breve. Avisamos por e-mail quando sair novidade.
        </p>
      </div>
    </PremiumPageCard>
  );
}
