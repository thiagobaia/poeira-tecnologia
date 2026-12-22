"use client";

import {
  atualizarDadosPessoais,
  type DashboardContaActionState,
} from "@/actions/dashboard/conta";
import { somenteDigitos } from "@/lib/document-mask";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { helperClass, inputClass, labelClass, submitClass } from "./styles";
import type { DadosPessoaisConfigUi } from "./types";

const initialState: DashboardContaActionState = {
  success: false,
  message: "",
};

type ViaCepResponse = {
  erro?: boolean;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
};

function formatarCep(valor: string): string {
  const digits = somenteDigitos(valor).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

type AbaFaturamentoProps = {
  dadosPessoais: DadosPessoaisConfigUi;
};

export function AbaFaturamento({ dadosPessoais }: AbaFaturamentoProps) {
  const router = useRouter();
  const [dadosPessoaisState, dadosPessoaisAction, dadosPessoaisPending] =
    useActionState(atualizarDadosPessoais, initialState);

  const [cep, setCep] = useState(dadosPessoais.cep ?? "");
  const [logradouro, setLogradouro] = useState(dadosPessoais.logradouro ?? "");
  const [bairro, setBairro] = useState(dadosPessoais.bairro ?? "");
  const [cidade, setCidade] = useState(dadosPessoais.cidade ?? "");
  const [estado, setEstado] = useState(dadosPessoais.estado ?? "");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const ultimoCepBuscado = useRef<string | null>(null);

  useEffect(() => {
    setCep(dadosPessoais.cep ?? "");
    setLogradouro(dadosPessoais.logradouro ?? "");
    setBairro(dadosPessoais.bairro ?? "");
    setCidade(dadosPessoais.cidade ?? "");
    setEstado(dadosPessoais.estado ?? "");
  }, [dadosPessoais]);

  useEffect(() => {
    if (!dadosPessoaisState.message) return;
    if (dadosPessoaisState.success) {
      toast.success(dadosPessoaisState.message);
      router.refresh();
      return;
    }
    toast.error(dadosPessoaisState.message);
  }, [dadosPessoaisState, router]);

  useEffect(() => {
    const digits = somenteDigitos(cep);
    if (digits.length !== 8) return;
    if (ultimoCepBuscado.current === digits) return;

    let cancelled = false;

    async function buscarViaCep() {
      setBuscandoCep(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        if (!res.ok) {
          if (!cancelled) {
            toast.error("Não foi possível consultar o CEP. Tente novamente.");
          }
          return;
        }

        const data = (await res.json()) as ViaCepResponse;
        if (cancelled) return;

        if (data.erro) {
          toast.error("CEP não encontrado. Confira e tente novamente.");
          ultimoCepBuscado.current = digits;
          return;
        }

        ultimoCepBuscado.current = digits;
        if (data.logradouro) setLogradouro(data.logradouro);
        if (data.bairro) setBairro(data.bairro);
        if (data.localidade) setCidade(data.localidade);
        if (data.uf) setEstado(data.uf);
      } catch {
        if (!cancelled) {
          toast.error("Não foi possível consultar o CEP. Tente novamente.");
        }
      } finally {
        if (!cancelled) setBuscandoCep(false);
      }
    }

    void buscarViaCep();
    return () => {
      cancelled = true;
    };
  }, [cep]);

  return (
    <div>
      <h3 className="text-xl font-bold text-foreground">
        <span className="mr-2" aria-hidden>
          🧾
        </span>
        Faturamento
      </h3>
      <p className="mb-8 mt-1 text-base text-muted">
        CPF e endereço do responsável. Usados para emissão de notas fiscais e
        cobrança.
      </p>
      <form action={dadosPessoaisAction} className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className={labelClass}>CPF</label>
            <input
              name="cpf"
              defaultValue={dadosPessoais.cpf ?? ""}
              placeholder="000.000.000-00"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Telefone (faturamento)</label>
            <input
              name="telefone"
              defaultValue={dadosPessoais.telefone ?? ""}
              placeholder="(11) 99999-9999"
              className={inputClass}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-6">
          <div>
            <label className={labelClass}>CEP</label>
            <input
              name="cep"
              value={cep}
              onChange={(e) => {
                const next = formatarCep(e.target.value);
                setCep(next);
                if (somenteDigitos(next).length < 8) {
                  ultimoCepBuscado.current = null;
                }
              }}
              placeholder="00000-000"
              inputMode="numeric"
              autoComplete="postal-code"
              className={inputClass}
              aria-busy={buscandoCep}
            />
            {buscandoCep ? (
              <p className={helperClass}>Buscando endereço…</p>
            ) : (
              <p className={helperClass}>
                Digite o CEP para preencher o endereço automaticamente.
              </p>
            )}
          </div>
          <div className="col-span-2">
            <label className={labelClass}>Logradouro</label>
            <input
              name="logradouro"
              value={logradouro}
              onChange={(e) => setLogradouro(e.target.value)}
              placeholder="Rua, Avenida..."
              className={inputClass}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-6">
          <div>
            <label className={labelClass}>Número</label>
            <input
              name="numero"
              defaultValue={dadosPessoais.numero ?? ""}
              placeholder="123"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Complemento</label>
            <input
              name="complemento"
              defaultValue={dadosPessoais.complemento ?? ""}
              placeholder="Apto, Sala..."
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Bairro</label>
            <input
              name="bairro"
              value={bairro}
              onChange={(e) => setBairro(e.target.value)}
              placeholder="Centro"
              className={inputClass}
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2">
            <label className={labelClass}>Cidade</label>
            <input
              name="cidade"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="São Paulo"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Estado</label>
            <input
              name="estado"
              value={estado}
              onChange={(e) =>
                setEstado(e.target.value.toUpperCase().slice(0, 2))
              }
              placeholder="SP"
              maxLength={2}
              className={inputClass}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={dadosPessoaisPending}
          className={submitClass}
        >
          {dadosPessoaisPending ? "Salvando..." : "Salvar dados de faturamento"}
        </button>
      </form>
    </div>
  );
}
