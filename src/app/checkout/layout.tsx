import { CheckoutForceLight } from "@/components/checkout/checkout-force-light"
import type { ReactNode } from "react"

export default function CheckoutLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <CheckoutForceLight />
      {children}
    </>
  )
}
