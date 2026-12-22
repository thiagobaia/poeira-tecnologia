"use client"

import { applySiteTheme, getStoredSiteTheme } from "@/lib/site-theme"
import { useLayoutEffect } from "react"

/** Checkout sempre em light mode; restaura o tema do usuário ao sair. */
export function CheckoutForceLight() {
  useLayoutEffect(() => {
    applySiteTheme("light")
    return () => {
      applySiteTheme(getStoredSiteTheme())
    }
  }, [])

  return null
}
