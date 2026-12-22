"use client";

import { useHome } from "@/components/home/nova/home-estado";
import { formatarTempo } from "@/lib/home-nicho";
import Link from "next/link";
import type { FormEvent, ReactNode } from "react";
import { toast } from "sonner";

export const MSG_EMPENHO =
  "Notamos seu empenho. Não fique triste: sua vaga de Fundador está garantida mesmo assim.";

/** Cronômetro do desafio (ou a mensagem de tempo esgotado), igual em todos os campos. */
export function Cronometro() {
  const { comFundador, restante } = useHome();
  if (!comFundador || restante === null || restante <= 0) return null;
  return (
    <span className="nh-crono" role="timer" aria-label={`Faltam ${formatarTempo(restante)}`}>
      {formatarTempo(restante)}
    </span>
  );
}

export function AvisoEmpenho() {
  const { comFundador, restante } = useHome();
  if (!comFundador || restante === null || restante > 0) return null;
  return (
    <p className="nh-empenho" role="status">
      {MSG_EMPENHO}
    </p>
  );
}

/**
 * Campo do nome. Todos compartilham o mesmo estado: digitou em um, todos
 * mostram o mesmo nome e o mesmo cronômetro.
 */
export function CampoNome({
  id,
  variante,
  onConfirmar,
  rotuloBotao,
  linha,
  semBotao = false,
}: {
  id: string;
  variante: "hero" | "compacto";
  /** Padrão: abre o cadastro no hero. */
  onConfirmar?: () => void;
  rotuloBotao?: string;
  linha?: ReactNode;
  /** Cadastro de uma tela só: sem "Esse é o meu", o Enter só passa para o e-mail. */
  semBotao?: boolean;
}) {
  const { nome, setNome, abrirCadastro, oferta, rotuloNome } = useHome();

  function confirmar(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) {
      toast.error("Digite o nome do seu negócio.");
      document.getElementById(id)?.focus();
      return;
    }
    (onConfirmar ?? abrirCadastro)();
  }

  return (
    <form className={`nh-campo nh-campo--${variante}`} onSubmit={confirmar} noValidate>
      <label htmlFor={id} className="nh-sr">
        {rotuloNome}
      </label>
      <div className="nh-campo__linha">
        <input
          id={id}
          className="nh-campo__input"
          type="text"
          autoComplete="organization"
          placeholder={rotuloNome}
          maxLength={60}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />
        {semBotao ? null : <div className="nh-campo__acao">
          {oferta.logado ? (
            <Link href={oferta.logado.href} className="nh-btn">
              {oferta.logado.label}
            </Link>
          ) : (
            <button type="submit" className="nh-btn">
              {rotuloBotao ?? "Esse é o meu"}
            </button>
          )}
          <Cronometro />
        </div>}
      </div>
      <AvisoEmpenho />
      {linha ? <p className="nh-campo__dica">{linha}</p> : null}
    </form>
  );
}
