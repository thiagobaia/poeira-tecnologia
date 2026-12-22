"use client";

import { FormField } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import {
  FERRAMENTA_BADGES,
  FERRAMENTA_STATUS,
  type FerramentaBadge,
  type FerramentaStatus,
} from "@/lib/validations/ferramenta";

const STATUS_LABEL: Record<string, string> = {
  ATIVO: "Ativo",
  INATIVO: "Inativo",
  EM_BREVE: "Em breve",
};

const BADGE_LABEL: Record<string, string> = {
  "": "Sem badge",
  novo: "Novo",
  popular: "Popular",
  destaque: "Destaque",
  em_breve: "Em breve",
};

type Props = {
  gratuita: boolean;
  onGratuitaChange: (value: boolean) => void;
  precoDefault: string | undefined;
  precoError?: string;
  statusPublicacao: FerramentaStatus;
  onStatusChange: (value: FerramentaStatus) => void;
  badge: FerramentaBadge;
  onBadgeChange: (value: FerramentaBadge) => void;
  ativa: boolean;
  onAtivaChange: (value: boolean) => void;
  destaque: boolean;
  onDestaqueChange: (value: boolean) => void;
};

export function FerramentaFormPreco({
  gratuita,
  onGratuitaChange,
  precoDefault,
  precoError,
  statusPublicacao,
  onStatusChange,
  badge,
  onBadgeChange,
  ativa,
  onAtivaChange,
  destaque,
  onDestaqueChange,
}: Props) {
  return (
    <div className="space-y-4">
      <label className="flex items-start justify-between gap-4 rounded-lg border border-border bg-background px-4 py-3">
        <span>
          <span className="block text-sm font-medium text-foreground">
            Ferramenta gratuita
          </span>
          <span className="mt-0.5 block text-xs text-muted">
            Quando ativo, o preço fica R$ 0 e o badge &quot;Gratuito&quot;
            aparece automaticamente na vitrine.
          </span>
        </span>
        <Switch
          checked={gratuita}
          onCheckedChange={onGratuitaChange}
          aria-label="Ferramenta gratuita"
        />
      </label>

      {gratuita ? (
        <input type="hidden" name="preco" value="0" />
      ) : (
        <FormField
          id="preco"
          name="preco"
          type="number"
          label="Preço (R$) *"
          required={false}
          defaultValue={precoDefault}
          error={precoError}
          hint="Valor mínimo R$ 1,00. Para oferecer de graça, use o toggle acima."
        />
      )}

      <div>
        <label
          htmlFor="status-select"
          className="mb-1.5 block text-sm font-medium text-foreground"
        >
          Status de publicação
        </label>
        <select
          id="status-select"
          value={statusPublicacao}
          onChange={(e) => onStatusChange(e.target.value as FerramentaStatus)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
        >
          {FERRAMENTA_STATUS.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted">
          &quot;Em breve&quot; mostra o card mas sem botão de compra.
        </p>
      </div>

      {gratuita ? (
        <p className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-muted">
          Badge visual: <strong className="text-foreground">Gratuito</strong>{" "}
          (automático enquanto a ferramenta for gratuita).
        </p>
      ) : (
        <div>
          <label
            htmlFor="badge-select"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Badge visual
          </label>
          <select
            id="badge-select"
            value={badge}
            onChange={(e) => onBadgeChange(e.target.value as FerramentaBadge)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#1F5C3F]"
          >
            {FERRAMENTA_BADGES.map((b) => (
              <option key={b} value={b}>
                {BADGE_LABEL[b]}
              </option>
            ))}
          </select>
        </div>
      )}

      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={ativa}
          onChange={(e) => onAtivaChange(e.target.checked)}
          className="size-4"
        />
        Ativa na vitrine
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={destaque}
          onChange={(e) => onDestaqueChange(e.target.checked)}
          className="size-4"
        />
        Destacar no topo
      </label>
    </div>
  );
}
