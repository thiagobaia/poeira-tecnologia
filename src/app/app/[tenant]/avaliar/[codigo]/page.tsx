import { AvaliarForm } from "./avaliar-form";
import { atendimentoDoCodigo } from "./atendimento";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Como foi o atendimento?", robots: { index: false, follow: false } };

type Props = { params: Promise<{ tenant: string; codigo: string }> };

/** Página que o cliente abre pelo link do WhatsApp. Sem login: o link é assinado. */
export default async function AvaliarPage({ params }: Props) {
  const { tenant, codigo } = await params;
  const a = await atendimentoDoCodigo(tenant, codigo);
  return (
    <main className="grid min-h-dvh place-items-center bg-white px-5 py-10 text-[#1d1d1f] [font-family:var(--font-painel),system-ui,sans-serif]">
      <div className="w-full max-w-md text-center">
        {!a ? (
          <h1 className="text-[clamp(1.9rem,7vw,2.75rem)] font-normal leading-[1.08] tracking-[-0.045em]">Este link não vale mais</h1>
        ) : (
          <AvaliarForm tenant={tenant} codigo={codigo} negocio={a.negocio} servico={a.servico} profissional={a.profissional} jaAvaliou={a.jaAvaliou} />
        )}
      </div>
    </main>
  );
}
