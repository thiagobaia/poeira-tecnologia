import { PainelSecaoTitulo } from "@/components/tenant/painel-kpi-card";
import { isNichoEstetica, isNichoPetshop } from "@/lib/nicho";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  CalendarPlus,
  ChevronRight,
  DoorOpen,
  Images,
  Package,
  PawPrint,
  UserPlus,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

type PainelAcoesRapidasProps = {
  basePath: string;
  nicho?: string | null;
  subSegmento?: string | null;
};

type AcaoRapida = {
  href: string;
  label: string;
  subtexto: string;
  icon: LucideIcon;
  /** Âncora do tour de primeira vez. */
  tour?: string;
};

function acoesDoNicho(
  nicho?: string | null,
  subSegmento?: string | null,
): AcaoRapida[] {
  const v = vocabDe(nicho, subSegmento);
  const petshop = isNichoPetshop(nicho);
  const estetica = isNichoEstetica(nicho);

  // Quem trabalha por fila vive de cliente que chega na porta: vem primeiro.
  return [
    {
      href: "/atendimentos?chegou=1",
      label: "Chegou sem horário",
      subtexto: `Pôr ${v.cliente.toLowerCase()} na fila`,
      icon: DoorOpen,
      tour: "encaixe",
    },
    {
      href: "/agenda",
      label: "Nova agenda",
      subtexto: "Marcar horário",
      icon: CalendarPlus,
    },
    {
      href: "/clientes/novo",
      label: v.novoCliente,
      subtexto: `Cadastrar ${v.cliente.toLowerCase()}`,
      icon: UserPlus,
    },
    {
      href: "/financeiro",
      label: "Lançamento",
      subtexto: "Receita ou despesa",
      icon: Wallet,
    },
    petshop
      ? {
          href: "/pets/novo",
          label: "Novo pet",
          subtexto: "Cadastrar pet",
          icon: PawPrint,
        }
      : estetica
        ? {
            href: "/catalogo?tab=portfolio",
            label: "Novo portfolio",
            subtexto: "Antes e depois",
            icon: Images,
          }
        : {
            href: "/produtos",
            label: "Vender produto",
            subtexto: "Estoque e vendas",
            icon: Package,
          },
  ];
}

export function PainelAcoesRapidas({
  basePath,
  nicho,
  subSegmento,
}: PainelAcoesRapidasProps) {
  const acoes = acoesDoNicho(nicho, subSegmento);

  return (
    <section aria-labelledby="painel-acoes-titulo" className="space-y-4">
      <PainelSecaoTitulo
        id="painel-acoes-titulo"
        eyebrow="Atalhos"
        titulo="Ações rápidas"
      />
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {acoes.map((acao) => {
          const Icon = acao.icon;

          return (
            <Link
              key={acao.href}
              href={resolveTenantHref(basePath, acao.href)}
              data-tour={acao.tour}
              className="painel-acao group"
            >
              <span className="painel-acao-icone" aria-hidden>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[0.9375rem] font-semibold leading-snug text-concreto">
                  {acao.label}
                </span>
                <span className="mt-0.5 block truncate text-sm leading-snug text-aco">
                  {acao.subtexto}
                </span>
              </span>
              <ChevronRight className="painel-acao-seta h-4 w-4" aria-hidden />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
