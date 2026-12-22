"use client";

import { enviarLeadServico, type LeadServicoState } from "@/actions/servicos-lead";
import { useSession } from "next-auth/react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

const inicial: LeadServicoState = { success: false, message: "" };

/**
 * Pedido de orçamento (sobre fundo escuro). Com `servicoId`, é de um serviço;
 * com `servicos`, a pessoa escolhe (ou deixa em "ainda não sei").
 */
export function ServicoOrcamento({
  servicoId,
  servicoNome,
  servicos,
}: {
  servicoId?: string;
  servicoNome?: string;
  servicos?: { id: string; nome: string }[];
}) {
  const [state, acao, enviando] = useActionState(enviarLeadServico, inicial);
  const { data: sessao } = useSession();
  const inicioRef = useRef<HTMLInputElement>(null);

  // Hora do primeiro toque num campo: robô posta direto ou envia em menos de 1 segundo.
  function marcarInicio() {
    if (inicioRef.current && !inicioRef.current.value) inicioRef.current.value = String(Date.now());
  }

  useEffect(() => {
    if (!state.message) return;
    if (state.success) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  if (state.success) {
    return (
      <div className="pp-painel" role="status">
        <p className="pp-h3">Pedido recebido.</p>
        <p style={{ color: "var(--on-dark-2)" }}>
          A gente lê com calma e responde no seu e-mail ou WhatsApp com as próximas etapas.
        </p>
      </div>
    );
  }

  const erro = (campo: string) => state.fieldErrors?.[campo]?.[0];

  return (
    <form action={acao} className="pp-painel" noValidate onFocusCapture={marcarInicio}>
      {servicoId ? <input type="hidden" name="servicoId" value={servicoId} /> : null}
      <input ref={inicioRef} type="hidden" name="inicio" defaultValue="" />
      <input
        type="text"
        name="site"
        tabIndex={-1}
        autoComplete="off"
        className="pp-hp"
        aria-hidden="true"
        defaultValue=""
      />
      <div className="pp-grade pp-grade--2">
        <label className="pp-rotulo">
          Seu nome
          <input
            name="nome"
            className="pp-campo"
            autoComplete="name"
            maxLength={80}
            defaultValue={sessao?.user?.name ?? ""}
            required
          />
          {erro("nome") ? <span className="pp-erro">{erro("nome")}</span> : null}
        </label>
        <label className="pp-rotulo">
          E-mail
          <input
            name="email"
            type="email"
            inputMode="email"
            className="pp-campo"
            autoComplete="email"
            maxLength={160}
            defaultValue={sessao?.user?.email ?? ""}
            required
          />
          {erro("email") ? <span className="pp-erro">{erro("email")}</span> : null}
        </label>
      </div>
      {!servicoId && servicos?.length ? (
        <label className="pp-rotulo">
          O que você quer construir?
          <select name="servicoId" className="pp-campo" defaultValue="">
            <option value="">Ainda não sei, quero conversar</option>
            {servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="pp-rotulo">
        WhatsApp (opcional)
        <input
          name="telefone"
          type="tel"
          inputMode="tel"
          className="pp-campo"
          autoComplete="tel"
          maxLength={20}
          placeholder="(11) 99999-9999"
        />
        {erro("telefone") ? <span className="pp-erro">{erro("telefone")}</span> : null}
      </label>
      <label className="pp-rotulo">
        O que você precisa?
        <textarea
          name="mensagem"
          className="pp-campo"
          required
          defaultValue=""
          maxLength={2000}
          placeholder={
            servicoNome
              ? `Conte em poucas linhas o que você quer com ${servicoNome}: pra que serve, quem vai usar e se tem prazo.`
              : "Conte em poucas linhas: o que precisa, pra que serve, quem vai usar e se tem prazo."
          }
        />
        {erro("mensagem") ? <span className="pp-erro">{erro("mensagem")}</span> : null}
      </label>
      <button type="submit" className="pp-btn pp-btn--grande pp-btn--largo" disabled={enviando}>
        {enviando ? "Enviando..." : "Pedir orçamento sem compromisso"}
      </button>
      <p style={{ fontSize: "0.9375rem", color: "var(--on-dark-2)" }}>
        Sem custo e sem compromisso. A gente só começa depois que você aprovar escopo, prazo e valor.
      </p>
    </form>
  );
}
