"use client";

import {
  salvarSiteConfig,
  type SiteConfigActionState,
} from "@/actions/admin/site-config";
import { AdminCard } from "@/components/admin/admin-page-shell";
import { Button } from "@/components/ui/button";
import type { SiteConfigData } from "@/lib/site-config";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: SiteConfigActionState = {
  success: false,
  message: "",
};

type SiteConfigFormProps = {
  config: SiteConfigData;
};

type BrandImageSlotConfig = {
  id: keyof Pick<
    SiteConfigData,
    | "logoTextoBranco"
    | "logoTextoPreto"
    | "iconeAzul"
    | "iconeBranco"
    | "iconePreto"
    | "favicon"
  >;
  label: string;
  isDarkSlot?: boolean;
};

const BRAND_IMAGE_SLOTS: BrandImageSlotConfig[] = [
  { id: "logoTextoBranco", label: "Logo — texto branco", isDarkSlot: true },
  { id: "logoTextoPreto", label: "Logo — texto preto" },
  { id: "iconeAzul", label: "Ícone — azul" },
  { id: "iconeBranco", label: "Ícone — branco", isDarkSlot: true },
  { id: "iconePreto", label: "Ícone — preto" },
  { id: "favicon", label: "Favicon" },
];

const LIGHT_LOGO_PREVIEW_STYLE = {
  background: "#1a1a1a",
  backgroundImage: "none",
} as const;

const DARK_LOGO_PREVIEW_STYLE = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='8' height='8' fill='%23ccc'/%3E%3Crect x='8' y='8' width='8' height='8' fill='%23ccc'/%3E%3Crect x='8' y='0' width='8' height='8' fill='%23fff'/%3E%3Crect x='0' y='8' width='8' height='8' fill='%23fff'/%3E%3C/svg%3E")`,
  backgroundSize: "16px 16px",
} as const;

function removeFieldName(
  id: BrandImageSlotConfig["id"],
): `remover${Capitalize<typeof id>}` {
  return `remover${id.charAt(0).toUpperCase()}${id.slice(1)}` as `remover${Capitalize<typeof id>}`;
}


type BrandImageSlotProps = {
  slot: BrandImageSlotConfig;
  currentUrl: string | null;
};

function BrandImageSlot({ slot, currentUrl }: BrandImageSlotProps) {
  const [remover, setRemover] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const removeName = removeFieldName(slot.id);

  useEffect(() => {
    return () => {
      if (previewUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      setPreviewUrl(null);
      return;
    }

    if (previewUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }

    setPreviewUrl(URL.createObjectURL(file));
    setRemover(false);
  }

  const displayUrl = remover ? null : (previewUrl ?? currentUrl);
  const isDarkSlot = slot.isDarkSlot ?? false;

  return (
    <div className="space-y-2">
      <label htmlFor={slot.id} className="block text-sm font-medium text-foreground">
        {slot.label}
      </label>

      {displayUrl ? (
        <div
          className="flex h-16 items-center justify-center rounded-lg border border-border"
          style={isDarkSlot ? LIGHT_LOGO_PREVIEW_STYLE : DARK_LOGO_PREVIEW_STYLE}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displayUrl} alt={slot.label} className="h-10 w-auto object-contain" />
        </div>
      ) : null}

      <input
        id={slot.id}
        name={slot.id}
        type="file"
        accept="image/png,image/webp,image/svg+xml"
        onChange={handleChange}
        className="block w-full text-sm text-muted file:mr-4 file:rounded-lg file:border-0 file:bg-background file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-accent/10"
      />

      {currentUrl ? (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            name={removeName}
            value="true"
            checked={remover}
            onChange={(event) => {
              setRemover(event.target.checked);
              if (event.target.checked) {
                if (previewUrl?.startsWith("blob:")) {
                  URL.revokeObjectURL(previewUrl);
                }
                setPreviewUrl(null);
              }
            }}
          />
          Remover
        </label>
      ) : (
        <input type="hidden" name={removeName} value="false" />
      )}
    </div>
  );
}

export function SiteConfigForm({
  config,
}: SiteConfigFormProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    salvarSiteConfig,
    initialState,
  );
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      setFormKey((current) => current + 1);
      router.refresh();
      return;
    }

    toast.error(state.message);
  }, [state, router]);

  return (
    <form action={formAction} className="space-y-4">
      <AdminCard static className="space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold text-foreground">Logos e ícones</h2>
          <p className="mt-1 text-sm text-muted">
            Variantes do logo e ícones usados no site. Formatos: PNG, WebP ou SVG
            (máx. 5 MB).
          </p>
        </div>

        <div key={formKey} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {BRAND_IMAGE_SLOTS.map((slot) => (
            <BrandImageSlot
              key={slot.id}
              slot={slot}
              currentUrl={config[slot.id]}
            />
          ))}
        </div>
      </AdminCard>

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : "Salvar configurações do site"}
        </Button>
      </div>
    </form>
  );
}
