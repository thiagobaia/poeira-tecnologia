"use client";

import { Janela } from "@/components/ui/janela";
import type { ReactNode } from "react";

export function PortfolioFormModal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <Janela titulo={title} onClose={onClose} larga>
      {children}
    </Janela>
  );
}
