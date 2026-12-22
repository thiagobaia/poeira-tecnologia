import Link from "next/link";

export default function ManutencaoPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="admin-page-card max-w-md text-center">
        <p className="text-xs font-medium uppercase tracking-widest text-muted">
          Poeira Tecnologia
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-foreground">
          Em manutenção
        </h1>
        <p className="mt-3 text-[15px] text-muted">
          Estamos fazendo melhorias na plataforma. Voltamos em breve.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex text-[15px] font-medium text-[var(--color-accent)] hover:underline"
        >
          Já tem conta? Entrar
        </Link>
      </div>
    </main>
  );
}
