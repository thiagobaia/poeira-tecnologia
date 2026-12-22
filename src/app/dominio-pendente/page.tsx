import { getSiteBrandLogos } from "@/lib/site-config";
import { resolveCustomDomain } from "@/lib/tenant-custom-domain";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function DominioPendentePage() {
  const headersList = await headers();
  const host = headersList.get("host") ?? "";
  const logos = await getSiteBrandLogos();
  const resolucao = await resolveCustomDomain(host);

  if (resolucao.kind !== "pending_unit") {
    redirect("/");
  }

  const { dominio, painelUrl } = resolucao;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--mineral)] px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface px-8 py-10 text-center shadow-sm">
        <div className="flex justify-center">
          {logos.logoTextoPreto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logos.logoTextoPreto}
              alt="Poeira Tecnologia"
              className="h-8 w-auto"
            />
          ) : (
            <span className="font-display text-2xl font-bold text-foreground">
              Poeira Tecnologia
            </span>
          )}
        </div>

        <h1 className="mt-8 font-display text-2xl font-bold tracking-tight text-foreground">
          Seu domínio foi configurado com sucesso!
        </h1>

        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          <span className="font-mono font-semibold text-foreground">
            {dominio}
          </span>{" "}
          está conectado à sua conta Poeira Tecnologia.
        </p>

        <div className="mt-6 rounded-xl border border-border bg-background px-4 py-4 text-left">
          <p className="text-sm font-medium text-foreground">
            Agora falta vincular este domínio a uma unidade.
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Acesse seu painel e vincule na aba &quot;Domínio próprio&quot;.
          </p>
        </div>

        <a
          href={painelUrl}
          className="mt-8 inline-flex w-full items-center justify-center rounded-xl bg-[var(--luz-servico)] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:bg-[var(--accent-hover)]"
        >
          Acessar meu painel →
        </a>
      </div>
    </main>
  );
}
