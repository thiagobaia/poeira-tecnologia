"use client";

import { useEffect, useState, type ReactNode } from "react";

type PainelWelcomeGateProps = {
  tenantSlug: string;
  welcome: ReactNode;
  completo: ReactNode;
};

function storageKey(tenantSlug: string) {
  return `plataforma:estetica-welcome-dismiss:${tenantSlug}`;
}

export function PainelWelcomeGate({
  tenantSlug,
  welcome,
  completo,
}: PainelWelcomeGateProps) {
  const [dispensado, setDispensado] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey(tenantSlug)) === "1") {
        setDispensado(true);
      }
    } catch {
      // ignore
    }
  }, [tenantSlug]);

  function dispensar() {
    try {
      localStorage.setItem(storageKey(tenantSlug), "1");
    } catch {
      // ignore
    }
    setDispensado(true);
  }

  if (dispensado) {
    return <>{completo}</>;
  }

  return (
    <div className="space-y-8" data-tour="primeiros-passos">
      {welcome}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={dispensar}
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-aco transition-colors hover:bg-concreto/5 hover:text-concreto"
        >
          Dispensar
        </button>
      </div>
    </div>
  );
}
