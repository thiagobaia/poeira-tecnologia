"use client";

import { SessionProvider } from "next-auth/react";
import type { ReactNode } from "react";

/**
 * Único SessionProvider do app (root layout).
 * Componentes compartilham a mesma sessão via context — não montar outro provider.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus>
      {children}
    </SessionProvider>
  );
}
