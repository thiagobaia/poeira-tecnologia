import { SecaoAbas } from "@/components/admin-novo/secao-abas";
import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <SecaoAbas secao="financeiro" />
      {children}
    </>
  );
}
