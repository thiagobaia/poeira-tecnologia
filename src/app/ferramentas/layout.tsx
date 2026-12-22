import type { ReactNode } from "react";

import { exigirRecurso } from "@/lib/recursos";

export const dynamic = "force-dynamic";

/** Desligado em Admin > Recursos do site: a página pública some. */
export default async function Layout({ children }: { children: ReactNode }) {
  await exigirRecurso("ferramentas");
  return children;
}
