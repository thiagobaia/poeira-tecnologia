"use client";

import {
  salvarNotificacoesComercial,
  type ConfigActionState,
} from "@/actions/comercial/configuracoes";
import {
  SettingCard,
  configPrimaryButtonClass,
} from "@/components/comercial/configuracoes/setting-card";
import type { PreferenciasComercial } from "@/lib/comercial-preferencias";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

const initial: ConfigActionState = { success: false, message: "" };

type NotificacoesTabProps = {
  preferencias: PreferenciasComercial;
  temProfissional: boolean;
};

function useToast(state: ConfigActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.success) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

type ToggleDef = {
  name: keyof PreferenciasComercial;
  label: string;
  descricao: string;
};

const TOGGLES_EMAIL: ToggleDef[] = [
  {
    name: "emailCampanhaAprovada",
    label: "Campanha aprovada por Admin",
    descricao: "Aviso quando o Admin aprovar uma campanha sua.",
  },
  {
    name: "emailRevisaoSolicitada",
    label: "Revisão solicitada em campanha sua",
    descricao: "Aviso quando o Admin pedir ajustes antes de aprovar.",
  },
  {
    name: "emailCampanhaAprovadaOutros",
    label: "Campanha aprovada por outro Comercial",
    descricao: "Cópia informativa quando outra pessoa do time entrega.",
  },
  {
    name: "emailRelatorioSemanal",
    label: "Relatório semanal",
    descricao: "Resumo às segundas com KPIs da semana anterior.",
  },
  {
    name: "emailChamadoEncaminhado",
    label: "Chamado de suporte encaminhado pra você",
    descricao: "Quando o Suporte encaminhar um chamado à área Comercial.",
  },
];

function Toggle({
  name,
  label,
  descricao,
  defaultChecked,
}: {
  name: string;
  label: string;
  descricao: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-transparent px-2 py-2 transition hover:border-border/70">
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-foreground">
          {label}
        </span>
        <span className="block text-[13px] text-muted">{descricao}</span>
      </span>
      <span className="relative inline-flex h-6 w-11 shrink-0 items-center">
        <input
          type="checkbox"
          name={name}
          value="1"
          defaultChecked={defaultChecked}
          className="peer sr-only"
        />
        <span
          className="pointer-events-none inline-block h-6 w-11 rounded-full bg-border transition-colors peer-checked:bg-[var(--accent)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent)]/30"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5"
          aria-hidden
        />
      </span>
    </label>
  );
}

export function NotificacoesTab({
  preferencias,
  temProfissional,
}: NotificacoesTabProps) {
  const [state, action, pending] = useActionState(
    salvarNotificacoesComercial,
    initial,
  );
  useToast(state);

  return (
    <div className="space-y-4">
      <SettingCard
        title="Por e-mail"
        description="Quais eventos disparam um e-mail para você."
        footer={
          temProfissional ? (
            <button
              type="submit"
              form="notif-form"
              disabled={pending}
              className={configPrimaryButtonClass}
            >
              {pending ? "Salvando…" : "Salvar preferências"}
            </button>
          ) : null
        }
      >
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-[color-mix(in_srgb,var(--accent)_20%,var(--border))] bg-[color-mix(in_srgb,var(--accent)_4%,transparent)] px-3 py-2.5 text-[13px] leading-relaxed text-foreground/85">
          <span aria-hidden className="mt-0.5 text-[var(--accent)]">•</span>
          <span>
            Suas escolhas são salvas agora. O envio automático de e-mails para
            cada evento entra em uma próxima release; até lá, este painel guarda
            a preferência.
          </span>
        </div>
        {temProfissional ? (
          <form id="notif-form" action={action} className="space-y-1.5">
            {TOGGLES_EMAIL.map((t) => (
              <Toggle
                key={t.name}
                name={t.name}
                label={t.label}
                descricao={t.descricao}
                defaultChecked={Boolean(preferencias[t.name])}
              />
            ))}
          </form>
        ) : (
          <p className="text-[13px] text-muted">
            Notificações de campanha aplicam-se a profissionais Comercial.
          </p>
        )}
      </SettingCard>

      <SettingCard
        title="No painel (in-app)"
        description="Alertas no sino do topo — em preparação."
      >
        <p className="text-[13px] text-muted">
          O sino do header já está no lugar. Assim que o backend de eventos em
          tempo real subir, aprovações, revisões e chamados encaminhados vão
          aparecer aqui automaticamente.
        </p>
      </SettingCard>
    </div>
  );
}
