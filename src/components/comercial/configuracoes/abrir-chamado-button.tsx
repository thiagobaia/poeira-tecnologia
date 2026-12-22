"use client";

import { abrirChamadoStaff } from "@/actions/staff-chamado";
import {
  configPrimaryButtonClass,
  configSecondaryButtonClass,
} from "@/components/comercial/configuracoes/setting-card";
import { Sheet } from "@/components/ui/sheet";
import type { CargoPlataforma, ChamadoAreaDestino } from "@/generated/prisma/client";
import { areasParaAbrirChamado } from "@/lib/chamado-areas";
import { cn } from "@/lib/cn";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type AbrirChamadoButtonProps = {
  versao: string;
  cargo: CargoPlataforma;
  /** Destino após criar (ex: /comercial/suporte). */
  basePath: string;
  painelLabel?: string;
  variant?: "primary" | "secondary";
  label?: string;
};

export function AbrirChamadoButton({
  versao,
  cargo,
  basePath,
  painelLabel = "Staff",
  variant = "primary",
  label = "Novo chamado",
}: AbrirChamadoButtonProps) {
  const router = useRouter();
  const areas = useMemo(() => areasParaAbrirChamado(cargo), [cargo]);
  const defaultArea = areas[0]?.value ?? "SUPORTE";

  const [open, setOpen] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [area, setArea] = useState<ChamadoAreaDestino>(defaultArea);
  const [showContexto, setShowContexto] = useState(false);
  const [pending, startTransition] = useTransition();

  function reset() {
    setTitulo("");
    setDescricao("");
    setArea(defaultArea);
    setShowContexto(false);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();

    const contexto: Record<string, unknown> = {
      painel: painelLabel,
      versao,
      userAgent:
        typeof navigator !== "undefined" ? navigator.userAgent : "desconhecido",
      idioma: typeof navigator !== "undefined" ? navigator.language : "pt-BR",
      urlOrigem:
        typeof window !== "undefined" ? window.location.href : undefined,
    };

    startTransition(async () => {
      const res = await abrirChamadoStaff({
        titulo,
        descricao,
        areaDestino: area,
        contexto,
        revalidateBase: basePath,
      });

      if (!res.success) {
        toast.error(res.message);
        return;
      }

      toast.success("Chamado criado");
      reset();
      setOpen(false);
      router.refresh();
      if (res.chamadoId) {
        router.push(`${basePath}/${res.chamadoId}`);
      }
    });
  }

  const inputClass =
    "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-[15px] text-foreground outline-none transition-colors placeholder:text-muted/60 focus:border-[var(--accent)]/60 focus:ring-2 focus:ring-[var(--accent)]/15 disabled:opacity-60";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          variant === "primary"
            ? configPrimaryButtonClass
            : configSecondaryButtonClass,
          "gap-1.5",
        )}
      >
        {variant === "primary" ? (
          <Plus className="h-4 w-4" aria-hidden />
        ) : null}
        {label}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Novo chamado"
        description="Descreva o problema. Contexto técnico é anexado automaticamente."
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label
              htmlFor="chamado-titulo"
              className="mb-1.5 block text-[13px] font-medium text-muted"
            >
              Assunto
            </label>
            <input
              id="chamado-titulo"
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Resumo curto do problema"
              maxLength={120}
              disabled={pending}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="chamado-descricao"
              className="mb-1.5 block text-[13px] font-medium text-muted"
            >
              Descrição
            </label>
            <textarea
              id="chamado-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="O que você tentou fazer? O que aconteceu?"
              rows={6}
              disabled={pending}
              required
              className={cn(inputClass, "resize-y")}
            />
          </div>

          <div>
            <label
              htmlFor="chamado-area"
              className="mb-1.5 block text-[13px] font-medium text-muted"
            >
              Encaminhar para
            </label>
            <select
              id="chamado-area"
              value={area}
              onChange={(e) => setArea(e.target.value as ChamadoAreaDestino)}
              disabled={pending}
              className={inputClass}
            >
              {areas.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[12px] text-muted">
              Não é possível abrir chamado para a sua própria área.
            </p>
          </div>

          <div className="rounded-lg border border-border/70 bg-[color-mix(in_srgb,var(--muted)_4%,transparent)]">
            <button
              type="button"
              onClick={() => setShowContexto((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[12px] font-medium text-muted"
            >
              Informações técnicas
              <span aria-hidden>{showContexto ? "−" : "+"}</span>
            </button>
            {showContexto ? (
              <ul className="space-y-0.5 border-t border-border/60 px-3 py-2.5 text-[12px] text-muted/85">
                <li>Painel: {painelLabel}</li>
                <li>Versão: {versao}</li>
                <li>Navegador · idioma · URL · horário (anexados ao abrir)</li>
              </ul>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-border/70 pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className={configSecondaryButtonClass}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={pending || areas.length === 0}
              className={configPrimaryButtonClass}
            >
              {pending ? "Criando…" : "Criar chamado"}
            </button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
