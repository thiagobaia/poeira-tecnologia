"use client";

import { resolveTenantHrefFromBrowser } from "@/lib/tenant-href";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

const chave = (id: string) => `conversa-rascunho:${id}`;

/** Lê (uma vez) a mensagem pronta deixada por quem abriu a conversa. */
export function pegarRascunho(id: string) {
  const texto = sessionStorage.getItem(chave(id));
  sessionStorage.removeItem(chave(id));
  return texto ?? "";
}

/** Abre a conversa do cliente aqui no painel, com a mensagem já escrita (quem envia é a pessoa). */
export function useAbrirConversa(tenantSlug: string) {
  const router = useRouter();
  const [abrindo, setAbrindo] = useState(false);

  async function abrir(quem: { clienteId: string } | { telefone: string; nome: string }, mensagem = "") {
    if (abrindo) return;
    setAbrindo(true);
    try {
      const r = await fetch(`/api/tenant/conversas?tenant=${encodeURIComponent(tenantSlug)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(quem),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.erro ?? "Não deu para abrir a conversa.");
        return;
      }
      if (mensagem) sessionStorage.setItem(chave(j.id), mensagem);
      router.push(resolveTenantHrefFromBrowser(`/conversas?abrir=${encodeURIComponent(j.id)}`));
    } catch {
      toast.error("Sem conexão. Tente de novo.");
    } finally {
      setAbrindo(false);
    }
  }

  return { abrir, abrindo };
}
