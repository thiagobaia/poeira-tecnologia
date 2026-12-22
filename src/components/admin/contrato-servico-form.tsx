"use client";

import {
  criarContratoServico,
  type ServicoPlataformaActionState,
} from "@/actions/admin/servicos-plataforma";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initial: ServicoPlataformaActionState = { success: false, message: "" };

type ClienteHit = {
  accountId: string;
  nome: string;
  email: string;
};

export function ContratoServicoForm({
  servicos,
}: {
  servicos: { id: string; nome: string }[];
}) {
  const [state, formAction, pending] = useActionState(criarContratoServico, initial);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ClienteHit[]>([]);
  const [accountId, setAccountId] = useState("");
  const [clienteLabel, setClienteLabel] = useState("");
  const [modoNovoCliente, setModoNovoCliente] = useState(false);
  const [novoClienteNome, setNovoClienteNome] = useState("");
  const [novoClienteEmail, setNovoClienteEmail] = useState("");
  const [novoClienteTelefone, setNovoClienteTelefone] = useState("");

  useEffect(() => {
    if (!state.message) return;
    if (state.success) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      void (async () => {
        const res = await fetch(
          `/api/admin/contratos/buscar-cliente?q=${encodeURIComponent(q.trim())}`,
        );
        const data = (await res.json()) as { resultados?: ClienteHit[] };
        setHits(data.resultados ?? []);
      })();
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="accountId" value={accountId} />
      {!modoNovoCliente && !accountId ? (
        <>
          <input type="hidden" name="novoClienteNome" value={novoClienteNome} />
          <input type="hidden" name="novoClienteEmail" value={novoClienteEmail} />
        </>
      ) : null}
      <div className="space-y-2">
        <label htmlFor="servicoId" className="block text-sm font-medium text-concreto">
          Serviço
        </label>
        <select
          id="servicoId"
          name="servicoId"
          required
          className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px]"
        >
          <option value="">Selecione</option>
          {servicos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
        {state.fieldErrors?.servicoId?.[0] ? (
          <p className="text-[15px] text-red-600">{state.fieldErrors.servicoId[0]}</p>
        ) : null}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label htmlFor="busca-cliente" className="block text-sm font-medium text-concreto">
            Cliente
          </label>
          <button
            type="button"
            className="text-[13px] font-medium text-[#1F5C3F] hover:underline"
            onClick={() => {
              setModoNovoCliente((atual) => !atual);
              setAccountId("");
              setClienteLabel("");
              setNovoClienteNome("");
              setNovoClienteEmail("");
              setQ("");
              setHits([]);
            }}
          >
            {modoNovoCliente ? "Buscar cliente existente" : "Cadastrar novo cliente"}
          </button>
        </div>

        {modoNovoCliente ? (
          <div className="space-y-2 rounded-xl border border-concreto/15 bg-surface p-4">
            <input
              name="novoClienteNome"
              value={novoClienteNome}
              onChange={(e) => setNovoClienteNome(e.target.value)}
              className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px]"
              placeholder="Nome do cliente"
            />
            {state.fieldErrors?.novoClienteNome?.[0] ? (
              <p className="text-[15px] text-red-600">{state.fieldErrors.novoClienteNome[0]}</p>
            ) : null}
            <input
              name="novoClienteEmail"
              type="email"
              value={novoClienteEmail}
              onChange={(e) => setNovoClienteEmail(e.target.value)}
              className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px]"
              placeholder="E-mail do cliente"
            />
            {state.fieldErrors?.novoClienteEmail?.[0] ? (
              <p className="text-[15px] text-red-600">{state.fieldErrors.novoClienteEmail[0]}</p>
            ) : null}
            <input
              name="novoClienteTelefone"
              value={novoClienteTelefone}
              onChange={(e) => setNovoClienteTelefone(e.target.value)}
              className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px]"
              placeholder="Telefone (opcional)"
            />
            <p className="text-[13px] text-muted">
              Se já existir uma conta com esse e-mail, o contrato é vinculado a ela.
            </p>
          </div>
        ) : (
          <>
            <input
              id="busca-cliente"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setAccountId("");
                setClienteLabel("");
                setNovoClienteNome("");
                setNovoClienteEmail("");
              }}
              className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px]"
              placeholder="Buscar por nome ou e-mail…"
            />
            {clienteLabel ? (
              <p className="text-[15px] font-medium text-foreground">Selecionado: {clienteLabel}</p>
            ) : null}
            {hits.length > 0 && !accountId ? (
              <ul className="overflow-hidden rounded-xl border border-border">
                {hits.map((h) => (
                  <li key={h.accountId}>
                    <button
                      type="button"
                      className="w-full px-4 py-3 text-left text-[15px] hover:bg-foreground/5"
                      onClick={() => {
                        setAccountId(h.accountId);
                        setNovoClienteNome(h.accountId ? "" : h.nome);
                        setNovoClienteEmail(h.accountId ? "" : h.email);
                        setClienteLabel(`${h.nome} (${h.email})`);
                        setHits([]);
                        setQ(`${h.nome} ${h.email}`);
                      }}
                    >
                      {h.nome} — {h.email}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
        {state.fieldErrors?.accountId?.[0] ? (
          <p className="text-[15px] text-red-600">{state.fieldErrors.accountId[0]}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="tipo" className="block text-sm font-medium text-concreto">
          Tipo
        </label>
        <select
          id="tipo"
          name="tipo"
          className="w-full rounded-xl border border-concreto/15 bg-surface px-4 py-3 text-[15px]"
          defaultValue="AVULSO"
        >
          <option value="AVULSO">Avulso (pagamento único)</option>
          <option value="RECORRENTE">Recorrente (mensal)</option>
        </select>
      </div>

      <FormField
        id="valor"
        name="valor"
        type="number"
        label="Valor (R$)"
        error={state.fieldErrors?.valor?.[0]}
      />
      <TextareaField
        id="descricao"
        name="descricao"
        label="Descrição interna"
        required={false}
        rows={3}
        error={state.fieldErrors?.descricao?.[0]}
      />
      <label className="flex items-center gap-2 text-[15px]">
        <input type="checkbox" name="enviarEmail" value="true" defaultChecked />
        Enviar link por e-mail
      </label>
      <Button
        type="submit"
        disabled={
          pending ||
          (modoNovoCliente
            ? !novoClienteNome.trim() || !novoClienteEmail.trim()
            : !accountId && (!novoClienteNome.trim() || !novoClienteEmail.trim()))
        }
      >
        {pending ? "Gerando…" : "Criar contrato e gerar cobrança"}
      </Button>
      {state.linkPagamento ? (
        <p className="break-all text-[15px]">
          Link:{" "}
          <a
            href={state.linkPagamento}
            className="font-medium text-[#1F5C3F] underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            {state.linkPagamento}
          </a>
        </p>
      ) : null}
    </form>
  );
}
