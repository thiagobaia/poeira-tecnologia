import { PainelSecaoTitulo } from "@/components/tenant/painel-kpi-card";
import { resolveTenantHref } from "@/lib/tenant-href";
import type { PainelAlertas } from "@/lib/painel-data";
import type { EspelhoAlerta } from "@/lib/painel-espelho";
import { vocabDe } from "@/lib/nicho-vocabulario";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarX2,
  Star,
  TrendingDown,
  TrendingUp,
  UserRoundSearch,
  UserX,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

type PainelAlertasSectionProps = {
  basePath: string;
  alertas: PainelAlertas;
  /** Alertas inteligentes do Espelho (cliente sumido, horário vago…). */
  inteligentes?: EspelhoAlerta[];
  nicho?: string | null;
  subSegmento?: string | null;
};

type Tom = "critico" | "atencao" | "positivo" | "info";

type AlertaItem = {
  key: string;
  prioridade: number;
  tom: Tom;
  icon: LucideIcon;
  titulo: string;
  descricao: string;
  href: string;
  cta: string;
};

/** Mais que três vira ruído: o dono para de ler. */
const MAX_ALERTAS = 3;

const TOM_COR: Record<Tom, string> = {
  critico: "var(--painel-alert-danger, var(--error))",
  atencao: "var(--ember)",
  positivo: "var(--status-confirmado)",
  info: "var(--painel-alert-info, var(--luz-servico))",
};

const INTELIGENTES: Record<
  EspelhoAlerta["tipo"],
  { prioridade: number; tom: Tom; icon: LucideIcon }
> = {
  "cliente-sumido": { prioridade: 10, tom: "atencao", icon: UserRoundSearch },
  "horario-vago": { prioridade: 20, tom: "atencao", icon: CalendarX2 },
  "servico-queda": { prioridade: 40, tom: "atencao", icon: TrendingDown },
  pico: { prioridade: 70, tom: "positivo", icon: TrendingUp },
};

function plural(n: number, um: string, varios: string) {
  return n === 1 ? um : varios;
}

function buildAlertas(
  alertas: PainelAlertas,
  inteligentes: EspelhoAlerta[],
  basePath: string,
  nicho?: string | null,
  subSegmento?: string | null,
): AlertaItem[] {
  const v = vocabDe(nicho, subSegmento);
  const items: AlertaItem[] = inteligentes.map((a) => ({
    key: a.tipo,
    ...INTELIGENTES[a.tipo],
    titulo: a.titulo,
    descricao: a.descricao,
    href: resolveTenantHref(basePath, a.href),
    cta: a.cta,
  }));

  if (alertas.estoqueCritico > 0) {
    items.push({
      key: "estoque",
      prioridade: 30,
      tom: "critico",
      icon: AlertTriangle,
      titulo: `${alertas.estoqueCritico} ${plural(alertas.estoqueCritico, "produto está", "produtos estão")} no estoque mínimo`,
      descricao: "Reponha antes que falte na hora da venda.",
      href: resolveTenantHref(basePath, "/produtos"),
      cta: "Ver produtos",
    });
  }

  if (alertas.planosVencendo > 0) {
    items.push({
      key: "vencendo",
      prioridade: 50,
      tom: "info",
      icon: CalendarClock,
      titulo: `${alertas.planosVencendo} ${plural(alertas.planosVencendo, "assinatura vence", "assinaturas vencem")} nos próximos 7 dias`,
      descricao: "Um lembrete agora evita a renovação esquecida.",
      href: resolveTenantHref(basePath, "/planos"),
      cta: "Ver planos",
    });
  }

  if (alertas.planosVencidos > 0) {
    items.push({
      key: "vencidos",
      prioridade: 60,
      tom: "atencao",
      icon: UserX,
      titulo: `${alertas.planosVencidos} ${plural(alertas.planosVencidos, "plano vencido", "planos vencidos")} sem renovação`,
      descricao: `${v.clientes} que pagavam todo mês e pararam.`,
      href: resolveTenantHref(basePath, "/planos"),
      cta: "Ver planos",
    });
  }

  if (alertas.avaliacoesHoje > 0) {
    items.push({
      key: "avaliacoes",
      prioridade: 80,
      tom: "positivo",
      icon: Star,
      titulo: `${alertas.avaliacoesHoje} ${plural(alertas.avaliacoesHoje, "avaliação nova", "avaliações novas")} hoje`,
      descricao: "Responder rápido conta pontos com quem lê depois.",
      href: resolveTenantHref(basePath, "/avaliacoes"),
      cta: "Ver avaliações",
    });
  }

  return items.sort((a, b) => a.prioridade - b.prioridade).slice(0, MAX_ALERTAS);
}

export function PainelAlertasSection({
  basePath,
  alertas,
  inteligentes = [],
  nicho,
  subSegmento,
}: PainelAlertasSectionProps) {
  const items = buildAlertas(alertas, inteligentes, basePath, nicho, subSegmento);

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4" aria-labelledby="painel-alertas-titulo">
      <PainelSecaoTitulo
        id="painel-alertas-titulo"
        eyebrow="Alertas"
        titulo="Pra sua atenção"
      />
      <ul className="grid gap-3 lg:grid-cols-3">
        {items.map((alerta) => {
          const Icon = alerta.icon;
          const cor = TOM_COR[alerta.tom];

          return (
            <li key={alerta.key}>
              <Link
                href={alerta.href}
                className="painel-aviso group"
                style={{ "--painel-aviso-cor": cor } as CSSProperties}
              >
                <span className="painel-aviso-icone" aria-hidden>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.9375rem] font-semibold leading-snug text-concreto">
                    {alerta.titulo}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-aco">
                    {alerta.descricao}
                  </span>
                  <span className="painel-aviso-cta">
                    {alerta.cta}
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
