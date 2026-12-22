"use client";

import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function SignOutPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0D10] px-6 text-white">
      <div className="w-full max-w-md text-center">
        <span className="font-display text-xl font-bold text-white">Poeira Tecnologia</span>

        <h1 className="mt-10 font-display text-3xl font-bold">
          Tem certeza que deseja sair?
        </h1>

        <div className="mt-10 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-xl border border-white/15 px-8 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/5"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="rounded-xl bg-[#1F5C3F] px-8 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#2558d4]"
          >
            Sair
          </button>
        </div>
      </div>
    </div>
  );
}
