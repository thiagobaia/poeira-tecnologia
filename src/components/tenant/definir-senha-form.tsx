"use client";

import { definirSenha } from "@/actions/tenant/definir-senha";
import { useState, useTransition } from "react";

/** 0–4: tamanho, maiúscula/minúscula, número, símbolo. */
function forcaDaSenha(senha: string): number {
  if (!senha) return 0;
  let pontos = senha.length >= 8 ? 1 : 0;
  if (senha.length >= 12) pontos++;
  if (/[a-z]/.test(senha) && /[A-Z]/.test(senha)) pontos++;
  if (/\d/.test(senha) && /[^A-Za-z0-9]/.test(senha)) pontos++;
  return Math.min(4, pontos);
}

const ROTULO_FORCA = ["Muito curta", "Fraca", "Razoável", "Boa", "Forte"];
const COR_FORCA = ["#d14343", "#d14343", "#d99a1c", "#3f9d5b", "#2f8a4c"];

export function DefinirSenhaForm({ destino }: { destino: string }) {
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const forca = forcaDaSenha(senha);

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    start(async () => {
      const r = await definirSenha(senha, confirmacao);
      if (!r.success) {
        setErro(r.message);
        return;
      }
      window.location.assign(destino);
    });
  }

  const campo =
    "mt-1 h-12 w-full rounded-xl border border-border bg-background px-4 text-base text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/25";

  return (
    <form onSubmit={enviar} className="mt-6 space-y-4">
      <label className="block text-sm font-medium text-foreground">
        Nova senha
        <input
          type="password"
          autoComplete="new-password"
          autoFocus
          minLength={8}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className={campo}
        />
      </label>
      <div aria-live="polite">
        <div className="flex gap-1" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="h-1.5 flex-1 rounded-full bg-border"
              style={i <= forca ? { background: COR_FORCA[forca] } : undefined}
            />
          ))}
        </div>
        {senha ? <p className="mt-1 text-xs text-aco">Força: {ROTULO_FORCA[forca]}</p> : null}
      </div>
      <label className="block text-sm font-medium text-foreground">
        Repita a senha
        <input
          type="password"
          autoComplete="new-password"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          className={campo}
        />
      </label>
      {erro ? (
        <p role="alert" className="text-sm text-[#d14343]">
          {erro}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pendente || senha.length < 8 || !confirmacao}
        className="plataforma-btn-coral h-12 w-full disabled:opacity-60"
      >
        {pendente ? "Salvando…" : "Salvar e entrar"}
      </button>
    </form>
  );
}
