"use client";

import { buscarClientes } from "@/actions/tenant/agenda";
import {
  registrarAtendimentoRapido,
  type RegistroRapidoResultado,
} from "@/actions/tenant/registro-rapido";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { Janela } from "@/components/ui/janela";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import type { ServicoRegistro } from "@/lib/painel-dinheiro";
import { Plus } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

/**
 * Registro de atendimento em ~10 segundos: cliente, serviço, Registrar.
 * Já nasce concluído e com a receita lançada — atalho do painel, separado
 * da fila do módulo Atendimentos.
 */

type ClienteBusca = { id: string; nome: string; telefone: string };

const FORMAS = [
  { id: "PIX", rotulo: "Pix" },
  { id: "DINHEIRO", rotulo: "Dinheiro" },
  { id: "CARTAO", rotulo: "Cartão" },
] as const;

export function precoCurto(v: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(v);
}

export function RegistroRapidoModal({
  tenantSlug,
  servicos,
  ontem = false,
  onClose,
  onRegistrado,
}: {
  tenantSlug: string;
  servicos: ServicoRegistro[];
  /** Atendimento de ontem que ficou sem registro. */
  ontem?: boolean;
  onClose: () => void;
  onRegistrado: (r: RegistroRapidoResultado) => void;
}) {
  const [busca, setBusca] = useState("");
  const [sugestoes, setSugestoes] = useState<ClienteBusca[]>([]);
  const [cliente, setCliente] = useState<ClienteBusca | null>(null);
  const [novo, setNovo] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novoTelefone, setNovoTelefone] = useState("");
  const [servicoId, setServicoId] = useState(servicos[0]?.id ?? "");
  const [forma, setForma] = useState<(typeof FORMAS)[number]["id"] | null>(null);
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [buscando, startBusca] = useTransition();
  const [enviando, startEnvio] = useTransition();

  const buscaAtiva = !cliente && !novo && busca.trim().length >= 2;

  useEffect(() => {
    if (!buscaAtiva) return;
    const t = setTimeout(() => {
      startBusca(async () => setSugestoes(await buscarClientes(tenantSlug, busca)));
    }, 200);
    return () => clearTimeout(t);
  }, [busca, buscaAtiva, tenantSlug]);

  function abrirNovo() {
    setNovo(true);
    setNovoNome(busca.trim());
  }

  const pronto =
    Boolean(servicoId) &&
    (cliente !== null ||
      (novo && novoNome.trim().length >= 2 && novoTelefone.replace(/\D/g, "").length >= 8));

  function registrar() {
    if (!pronto || enviando) return;
    setErro(null);
    startEnvio(async () => {
      const r = await registrarAtendimentoRapido(tenantSlug, {
        clienteId: cliente?.id,
        clienteNome: novo ? novoNome : undefined,
        clienteTelefone: novo ? novoTelefone : undefined,
        servicoId,
        formaPagamento: forma ?? undefined,
        observacao: observacao || undefined,
        ontem,
      });
      if (!r.success) {
        setErro(
          r.fieldErrors?.clienteNome ??
            r.fieldErrors?.clienteTelefone ??
            r.fieldErrors?.servicoId ??
            r.message,
        );
        return;
      }
      onRegistrado(r);
    });
  }

  return (
    <Janela titulo={ontem ? "Atendimento de ontem" : "Registrar atendimento"} onClose={onClose}>
      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          registrar();
        }}
      >
        {cliente ? (
          <div className="flex items-center gap-3 rounded-[22px] bg-[var(--trilho)] p-3">
            <AvatarIniciais nome={cliente.nome} className="!bg-surface" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{cliente.nome}</span>
            <button
              type="button"
              className="min-h-10 shrink-0 px-2 text-[15px] text-aco hover:text-foreground"
              onClick={() => {
                setCliente(null);
                setBusca("");
              }}
            >
              Trocar
            </button>
          </div>
        ) : novo ? (
          <div className="grid gap-2">
            <input className={PANEL_INPUT_CLASS} placeholder="Nome" aria-label="Nome" autoComplete="off" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} />
            <input autoFocus className={PANEL_INPUT_CLASS} placeholder="Telefone (WhatsApp)" aria-label="Telefone" inputMode="tel" autoComplete="off" value={novoTelefone} onChange={(e) => setNovoTelefone(e.target.value)} />
            <button type="button" className="min-h-10 text-[15px] text-aco hover:text-foreground" onClick={() => setNovo(false)}>
              Já é cliente
            </button>
          </div>
        ) : (
          <div>
            <input autoFocus className={PANEL_INPUT_CLASS} placeholder="Nome ou telefone do cliente" aria-label="Buscar cliente" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)} />
            {buscaAtiva ? (
              <div className="-mx-2 mt-2 max-h-56 overflow-y-auto">
                {sugestoes.map((c) => (
                  <button key={c.id} type="button" onClick={() => setCliente(c)} className="linha-folha flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left">
                    <AvatarIniciais nome={c.nome} />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-medium">{c.nome}</span>
                      <span className="block text-sm text-aco">{c.telefone}</span>
                    </span>
                  </button>
                ))}
                {buscando && sugestoes.length === 0 ? <p className="px-2 py-3 text-[15px] text-aco">Buscando…</p> : null}
                <button type="button" onClick={abrirNovo} className="linha-folha flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 text-left text-[15px] font-medium">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--trilho)]">
                    <Plus className="size-4" aria-hidden />
                  </span>
                  Novo cliente: {busca.trim()}
                </button>
              </div>
            ) : null}
          </div>
        )}

        {servicos.length === 0 ? (
          <p className="text-center text-[15px] text-aco">Cadastre um serviço primeiro.</p>
        ) : (
          <div role="group" aria-label="Serviço" className="flex flex-wrap justify-center gap-2">
            {servicos.map((s) => (
              <button key={s.id} type="button" aria-pressed={servicoId === s.id} onClick={() => setServicoId(s.id)} className="escolha">
                {s.nome}
                <span className="tabular-nums opacity-65">{precoCurto(s.preco)}</span>
              </button>
            ))}
          </div>
        )}

        <div role="group" aria-label="Como pagou" className="grid grid-cols-3 gap-2">
          {FORMAS.map((f) => (
            <button key={f.id} type="button" aria-pressed={forma === f.id} onClick={() => setForma(forma === f.id ? null : f.id)} className="escolha justify-center">
              {f.rotulo}
            </button>
          ))}
        </div>
        <input className={PANEL_INPUT_CLASS} placeholder="Observação, se quiser" aria-label="Observação" maxLength={300} value={observacao} onChange={(e) => setObservacao(e.target.value)} />

        {erro ? (
          <p role="alert" className="text-center text-[15px] text-error">
            {erro}
          </p>
        ) : null}
        <button type="submit" disabled={!pronto || enviando} className="btn-tinta w-full justify-center">
          {enviando ? "Registrando…" : "Registrar"}
        </button>
      </form>
    </Janela>
  );
}
