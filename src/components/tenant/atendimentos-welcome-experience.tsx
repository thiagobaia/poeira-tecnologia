"use client";

import { iniciarAtendimentos } from "@/actions/tenant/atendimentos";
import type { AtendimentosWelcomeState } from "@/lib/atendimentos-welcome-config";
import { resolveTenantHref } from "@/lib/tenant-href";
import { cn } from "@/lib/cn";
import {
  ArrowRight,
  Check,
  ListOrdered,
  PawPrint,
  Scissors,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { toast } from "sonner";
import { copyWelcomePetshop, usarCopyPetshop } from "@/lib/petshop-modulos-copy";

type AtendimentosWelcomeExperienceProps = {
  basePath: string;
  state: Extract<AtendimentosWelcomeState, "bloqueado" | "desbloqueado">;
  temProfissional: boolean;
  temServico: boolean;
  tenantSlug: string;
  nicho?: string | null;
  subSegmento?: string | null;
};

type ChecklistItem = {
  id: "profissional" | "servico";
  label: string;
  done: boolean;
  href: string;
  icon: typeof UserRound;
};

function ChecklistIndicator({ done }: { done: boolean }) {
  return (
    <span
      className={cn(
        "agenda-welcome__checklist-mark",
        done && "agenda-welcome__checklist-mark--done",
      )}
      aria-hidden
    >
      {done ? (
        <Check className="h-4 w-4" strokeWidth={2.5} />
      ) : (
        <span className="agenda-welcome__checklist-mark-dot" />
      )}
    </span>
  );
}

export function AtendimentosWelcomeExperience({
  basePath,
  state,
  temProfissional,
  temServico,
  tenantSlug,
  nicho,
  subSegmento,
}: AtendimentosWelcomeExperienceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const bloqueado = state === "bloqueado";
  const petshopCopy = usarCopyPetshop(nicho)
    ? copyWelcomePetshop("atendimentos", subSegmento)
    : null;

  const servicoIcon =
    nicho === "PETSHOP" ? PawPrint : nicho === "ESTETICA" ? Sparkles : Scissors;

  const checklist: ChecklistItem[] = [
    {
      id: "profissional",
      label: "Cadastrar profissional",
      done: temProfissional,
      href: resolveTenantHref(basePath, "/profissionais/novo"),
      icon: UserRound,
    },
    {
      id: "servico",
      label: "Cadastrar serviço",
      done: temServico,
      href: resolveTenantHref(basePath, "/servicos/novo"),
      icon: servicoIcon,
    },
  ];

  const handleComecar = useCallback(() => {
    startTransition(async () => {
      const result = await iniciarAtendimentos(tenantSlug);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }, [router, tenantSlug]);

  return (
    <div
      className="servicos-welcome agenda-welcome atendimentos-welcome"
      data-accent-context="agenda"
    >
      <div className="servicos-welcome__atmosphere" aria-hidden>
        <div className="servicos-welcome__orb servicos-welcome__orb--a" />
        <div className="servicos-welcome__orb servicos-welcome__orb--b" />
        <div className="servicos-welcome__orb servicos-welcome__orb--c" />
        <div className="servicos-welcome__sheen" />
      </div>

      <div className="servicos-welcome__content">
        <header className="servicos-welcome__hero" data-reveal>
          <p className="servicos-welcome__eyebrow">Atendimentos</p>
          <h1 className="servicos-welcome__headline font-display">
            {petshopCopy
              ? petshopCopy.titulo
              : bloqueado
                ? "Sua fila de atendimento precisa de uma equipe e um catálogo"
                : "Tudo pronto para começar a atender"}
          </h1>
          <p className="servicos-welcome__subheadline">
            {petshopCopy
              ? petshopCopy.subtitulo
              : bloqueado
                ? "Para atender clientes e fazer encaixes, é necessário ter pelo menos um profissional e um serviço cadastrados na unidade."
                : "Profissional e serviço já estão configurados. Inicie a fila para acompanhar o dia operacional."}
          </p>
        </header>

        <section
          className="agenda-welcome__checklist"
          aria-label="Pré-requisitos dos atendimentos"
          data-reveal
          data-reveal-delay="1"
        >
          <ul className="agenda-welcome__checklist-list">
            {checklist.map((item) => {
              const Icon = item.icon;
              const content = (
                <div
                  className={cn(
                    "agenda-welcome__checklist-item",
                    item.done && "agenda-welcome__checklist-item--done",
                  )}
                >
                  <ChecklistIndicator done={item.done} />
                  <Icon
                    className="agenda-welcome__checklist-icon"
                    aria-hidden
                  />
                  <div className="agenda-welcome__checklist-body">
                    <div className="agenda-welcome__checklist-title-row">
                      <span className="agenda-welcome__checklist-label">{item.label}</span>
                      {item.done ? (
                        <span className="agenda-welcome__checklist-badge">Concluído</span>
                      ) : (
                        <span className="agenda-welcome__checklist-badge agenda-welcome__checklist-badge--pending">
                          Pendente
                        </span>
                      )}
                    </div>
                    {!item.done && bloqueado ? (
                      <p className="agenda-welcome__checklist-hint">Ir para o cadastro →</p>
                    ) : null}
                  </div>
                </div>
              );

              if (!item.done && bloqueado) {
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--premium-accent)]"
                    >
                      {content}
                    </Link>
                  </li>
                );
              }

              return (
                <li key={item.id}>
                  <div className="rounded-2xl">{content}</div>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="servicos-welcome__cta-wrap" data-reveal data-reveal-delay="2">
          {bloqueado ? (
            <div className="agenda-welcome__cta-actions">
              {!temProfissional ? (
                <Link
                  href={resolveTenantHref(basePath, "/profissionais/novo")}
                  className="servicos-welcome__cta servicos-welcome__cta--operacional"
                >
                  <span>Cadastrar profissional</span>
                  <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
                </Link>
              ) : null}
              {!temServico ? (
                <Link
                  href={resolveTenantHref(basePath, "/servicos/novo")}
                  className={cn(
                    "servicos-welcome__cta servicos-welcome__cta--operacional",
                    !temProfissional && "agenda-welcome__cta-secondary",
                  )}
                >
                  <span>Cadastrar serviço</span>
                  <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
                </Link>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              className="servicos-welcome__cta servicos-welcome__cta--operacional"
              onClick={handleComecar}
              disabled={isPending}
            >
              <ListOrdered className="h-4 w-4" aria-hidden />
              <span>{isPending ? "Iniciando…" : "Começar a atender"}</span>
              <ArrowRight className="servicos-welcome__cta-icon" aria-hidden />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
