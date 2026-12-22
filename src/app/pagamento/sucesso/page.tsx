import { PagamentoSucessoClient } from "@/components/checkout/pagamento-sucesso-client"

export default function PagamentoSucessoPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#070b14] px-6 py-16 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(47,106,247,0.28),_transparent_55%),radial-gradient(ellipse_at_bottom,_rgba(15,23,42,0.9),_#070b14_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-[#1F5C3F]/20 blur-3xl"
      />
      <PagamentoSucessoClient />
    </div>
  )
}
