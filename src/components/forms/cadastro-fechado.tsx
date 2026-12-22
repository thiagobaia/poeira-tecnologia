import Link from "next/link";

export function CadastroFechado({
  titulo,
  mensagem,
}: {
  titulo: string;
  mensagem: string;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="admin-page-card max-w-md text-center">
        <p className="text-xs font-medium uppercase tracking-widest text-muted">
          Poeira Tecnologia
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-foreground">
          {titulo}
        </h1>
        <p className="mt-3 text-[15px] text-muted">{mensagem}</p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-xl bg-[var(--color-accent)] px-5 py-2.5 text-[15px] font-semibold text-white"
        >
          Voltar ao site
        </Link>
      </div>
    </main>
  );
}
