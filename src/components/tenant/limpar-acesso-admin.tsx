"use client";

import { useEffect } from "react";

/** Cookie de "acessar como cliente" que não vale para esta sessão: apaga. */
export function LimparAcessoAdmin() {
  useEffect(() => {
    fetch("/api/admin/clientes/sair-acesso", { method: "POST", redirect: "manual" }).catch(
      () => undefined,
    );
  }, []);
  return null;
}
