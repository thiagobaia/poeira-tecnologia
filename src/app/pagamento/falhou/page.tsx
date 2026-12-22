import Link from "next/link";

export default async function PagamentoFalouPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const params = await searchParams;
  const erro = params.erro?.trim();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0a0a] px-6 text-white">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-red-500/10 ring-1 ring-red-500/25">
          <span className="text-4xl">✕</span>
        </div>
        <h1 className="font-display text-3xl font-bold">Pagamento não aprovado</h1>
        <p className="mt-4 text-base text-white/60">
          {erro ||
            "Houve um problema com seu pagamento. Tente novamente ou use outro método."}
        </p>
        <Link
          href="/precos"
          className="mt-8 inline-block rounded-xl bg-[#1F5C3F] px-8 py-4 text-base font-bold text-white hover:bg-[#2558d4]"
        >
          Tentar novamente →
        </Link>
      </div>
    </div>
  );
}
