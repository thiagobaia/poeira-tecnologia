import { requireClientAdmin } from "@/lib/auth-guards";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: { default: "Poeira Tecnologia — Minha conta", template: "Poeira Tecnologia — %s" },
};

export default async function ContaLayout({ children }: { children: ReactNode }) {
  await requireClientAdmin("/conta");
  return children;
}
