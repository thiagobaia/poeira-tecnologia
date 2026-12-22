import { getPlatformConfig } from "@/lib/platform-config";
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config";

export default async function TrialVencidoPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant } = await params;
  const [siteConfig, platformConfig] = await Promise.all([
    getSiteConfig(),
    getPlatformConfig(),
  ]);
  const logos = resolveSiteBrandLogos(siteConfig);
  const diasTrial = platformConfig.diasTrial;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0a] text-white">
      <header className="flex items-center justify-between px-8 py-6">
        {logos.logoTextoBranco ? (
          <img src={logos.logoTextoBranco} alt="Poeira Tecnologia" className="h-8 w-auto" />
        ) : (
          <span className="font-display text-xl font-bold text-white">Poeira Tecnologia</span>
        )}
      </header>

      <main className="flex flex-1 items-center justify-center px-6">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-[rgba(47,106,247,0.12)] ring-1 ring-[rgba(47,106,247,0.25)]">
            <span className="text-4xl">⏰</span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Seu período de teste encerrou
          </h1>

          <p className="mt-4 text-base leading-relaxed text-white/60">
            O período de teste de {diasTrial}{" "}
            {diasTrial === 1 ? "dia" : "dias"} da{" "}
            <strong className="text-white">{tenant}</strong> chegou ao fim. Assine
            um plano para continuar usando o sistema sem interrupções.
          </p>

          <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <p className="text-sm font-medium uppercase tracking-widest text-white/50">
              O que você perde sem assinar
            </p>
            <ul className="mt-4 space-y-2 text-left">
              {[
                "Acesso à agenda e agendamentos",
                "Histórico de clientes",
                "WhatsApp integrado",
                "Relatórios e financeiro",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3 text-sm text-white/70">
                  <span className="text-red-400">✕</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            <a
              href={`${baseUrl}/precos`}
              className="w-full rounded-xl bg-[#1F5C3F] px-6 py-4 text-base font-bold text-white transition hover:bg-[#2558d4]"
            >
              Ver planos e assinar agora
            </a>
            <a
              href="/"
              className="w-full rounded-xl border border-white/10 px-6 py-4 text-base font-medium text-white/60 transition hover:text-white"
            >
              Ver página pública
            </a>
          </div>

          <p className="mt-6 text-sm text-white/40">
            Dúvidas?{" "}
            <a
              href="mailto:thiagosb.py@gmail.com"
              className="text-[#1F5C3F] hover:underline"
            >
              thiagosb.py@gmail.com
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
