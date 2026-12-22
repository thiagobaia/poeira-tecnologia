"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef } from "react"
import { toast } from "sonner"

/** No admin e no painel de atendimento: avisa na hora quando um cliente chama o suporte. */
export function AvisoSuporteEquipe({ href }: { href: string }) {
  const router = useRouter()
  const naTela = usePathname().startsWith(href)
  const antes = useRef<number | null>(null)

  useEffect(() => {
    let vivo = true
    async function olhar() {
      if (document.hidden) return
      const r = await fetch("/api/atendimento/chamados/esperando", { cache: "no-store" }).catch(() => null)
      if (!vivo || !r?.ok) return
      const { n } = (await r.json()) as { n: number }
      if (antes.current !== null && n !== antes.current) {
        router.refresh()
        if (n > antes.current && !naTela) toast("Um cliente chamou no suporte", { action: { label: "Responder", onClick: () => router.push(href) }, duration: 12_000 })
      }
      antes.current = n
    }
    void olhar()
    const t = setInterval(() => void olhar(), 20_000)
    return () => {
      vivo = false
      clearInterval(t)
    }
  }, [href, naTela, router])

  return null
}
