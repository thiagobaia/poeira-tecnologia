import type { ReactNode } from "react";

/**
 * Layout raiz do Comercial. O shell (sidebar/header) vive em `(painel)/layout.tsx`.
 * Rotas de impressão (`/comercial/relatorios/print`) ficam fora do shell de
 * propósito — senão o PDF sai página branca (isolation CSS esconde o shell e
 * o conteúdo portaled demora a montar).
 */
export default function ComercialLayout({ children }: { children: ReactNode }) {
  return children;
}
