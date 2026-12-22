"use client";

import { alternarStatusProfissional, excluirProfissional } from "@/actions/tenant/profissionais";
import { ProfissionalCard } from "@/components/tenant/profissionais/profissional-card";
import styles from "@/components/tenant/profissionais/profissionais.module.css";
import type { ProfissionalItem } from "@/components/tenant/profissionais/types";
import { resolveTenantHref } from "@/lib/tenant-href";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Plus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type ProfissionaisPageProps = {
  tenantSlug: string;
  basePath: string;
  profissionais: ProfissionalItem[];
  nicho?: string | null;
  subSegmento?: string | null;
};

export function ProfissionaisPage({
  tenantSlug,
  basePath,
  profissionais,
  nicho,
  subSegmento,
}: ProfissionaisPageProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const faturouEquipe = profissionais.reduce((t, p) => t + (p.faturouMes ?? 0), 0);

  function handleToggleStatus(profissionalId: string) {
    startTransition(async () => {
      const result = await alternarStatusProfissional(tenantSlug, profissionalId);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  function handleExcluir(profissionalId: string, nome: string) {
    if (!confirm(`Excluir "${nome}" permanentemente? Esta ação não pode ser desfeita.`)) return;

    startTransition(async () => {
      const result = await excluirProfissional(tenantSlug, profissionalId);

      if (result.success) {
        toast.success(result.message);
        router.refresh();
        return;
      }

      toast.error(result.message);
    });
  }

  return (
    <div className={styles.wrapper}>
      <PageHeader
        title="Equipe"
        actions={
          <Link
            href={resolveTenantHref(basePath, "/profissionais/novo")}
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            Novo profissional
          </Link>
        }
      />

      {profissionais.length === 0 ? (
        <section className="cartao">
          <EmptyState
            icone={<Users />}
            titulo="Ninguém na equipe ainda"
            texto="Cadastre quem atende, mesmo que seja só você."
            acao={<Button href={resolveTenantHref(basePath, "/profissionais/novo")}>Cadastrar profissional</Button>}
          />
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...profissionais]
            .sort((a, b) => Number(b.ativo) - Number(a.ativo) || (b.faturouMes ?? 0) - (a.faturouMes ?? 0))
            .map((profissional) => (
              <ProfissionalCard
                key={profissional.id}
                profissional={profissional}
                parte={faturouEquipe > 0 ? (profissional.faturouMes ?? 0) / faturouEquipe : 0}
                editHref={resolveTenantHref(basePath, `/profissionais/${profissional.id}/editar`)}
                onToggleStatus={() => handleToggleStatus(profissional.id)}
                onExcluir={() => handleExcluir(profissional.id, profissional.nome)}
                togglePending={isPending}
              />
            ))}
        </ul>
      )}
    </div>
  );
}
