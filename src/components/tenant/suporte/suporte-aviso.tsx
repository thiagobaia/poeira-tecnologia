"use client";

import { EVENTO_SUPORTE_LIDO, EVENTO_SUPORTE_NOVAS } from "@/components/layout/tenant-sidebar";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

/** Em qualquer tela do painel: avisa quando a equipe de suporte responde. */
export function SuporteAviso({ href }: { href: string }) {
  const router = useRouter();
  const naTela = usePathname().endsWith("/suporte");
  const antes = useRef<number | null>(null);

  useEffect(() => {
    let vivo = true;
    async function olhar() {
      if (document.hidden) return;
      const r = await fetch("/api/chamados/nao-lidas", { cache: "no-store" }).catch(() => null);
      if (!vivo || !r?.ok) return;
      const { n, id } = (await r.json()) as { n: number; id: string | null };
      window.dispatchEvent(new CustomEvent(EVENTO_SUPORTE_NOVAS, { detail: n }));
      if (antes.current !== null && n > antes.current && !naTela) {
        toast("O suporte respondeu você", { action: { label: "Abrir", onClick: () => router.push(id ? `${href}?abrir=${id}` : href) }, duration: 10_000 });
      }
      antes.current = n;
    }
    const agora = () => void olhar();
    agora();
    const t = setInterval(agora, 30_000);
    window.addEventListener(EVENTO_SUPORTE_LIDO, agora);
    return () => {
      vivo = false;
      clearInterval(t);
      window.removeEventListener(EVENTO_SUPORTE_LIDO, agora);
    };
  }, [href, naTela, router]);

  return null;
}
