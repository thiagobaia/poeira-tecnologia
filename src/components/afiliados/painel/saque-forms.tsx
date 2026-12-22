"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { salvarChavePix, solicitarSaque } from "@/app/afiliados/painel/saques/acoes";

const TIPOS = [
  { id: "cpf", rotulo: "CPF", exemplo: "000.000.000-00" },
  { id: "cnpj", rotulo: "CNPJ", exemplo: "00.000.000/0000-00" },
  { id: "email", rotulo: "E-mail", exemplo: "voce@email.com" },
  { id: "telefone", rotulo: "Celular", exemplo: "(11) 99999-9999" },
  { id: "aleatoria", rotulo: "Aleatória", exemplo: "chave de 36 caracteres" },
];

export function BotaoSacar({ habilitado, rotulo }: { habilitado: boolean; rotulo: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      type="button"
      className="cx-botao cx-botao--branco af-sacar"
      disabled={!habilitado || pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await solicitarSaque();
          if (r.ok) toast.success(r.mensagem);
          else toast.error(r.erro);
        })
      }
    >
      {pendente ? "Pedindo…" : rotulo}
    </button>
  );
}

export function FormPix({ tipoAtual, chaveAtual }: { tipoAtual: string | null; chaveAtual: string | null }) {
  const [tipo, setTipo] = useState(tipoAtual && TIPOS.some((t) => t.id === tipoAtual) ? tipoAtual : "cpf");
  const [chave, setChave] = useState(chaveAtual ?? "");
  const [pendente, iniciar] = useTransition();
  const exemplo = TIPOS.find((t) => t.id === tipo)?.exemplo;
  return (
    <form
      className="cx-form af-pix"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await salvarChavePix(tipo, chave);
          if (r.ok) toast.success(r.mensagem);
          else toast.error(r.erro);
        });
      }}
    >
      <fieldset className="cx-opcoes" aria-label="Tipo de chave">
        {TIPOS.map((t) => (
          <label key={t.id} className="cx-opcao">
            <input type="radio" name="tipo" value={t.id} checked={tipo === t.id} onChange={() => setTipo(t.id)} />
            <span>{t.rotulo}</span>
          </label>
        ))}
      </fieldset>
      <label className="cx-campo">
        <span className="cx-campo-rotulo">Chave Pix</span>
        <input
          className="cx-input"
          value={chave}
          onChange={(e) => setChave(e.target.value)}
          placeholder={exemplo}
          inputMode={tipo === "email" ? "email" : tipo === "aleatoria" ? "text" : "numeric"}
          autoComplete="off"
          spellCheck={false}
          required
        />
      </label>
      <button type="submit" className="cx-botao cx-botao--suave" disabled={pendente || !chave.trim()}>
        {pendente ? "Salvando…" : chaveAtual ? "Atualizar chave" : "Salvar chave"}
      </button>
    </form>
  );
}
