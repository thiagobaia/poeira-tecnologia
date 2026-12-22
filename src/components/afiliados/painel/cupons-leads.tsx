"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { BotaoCopiar } from "@/components/afiliados/painel/copiar";

async function chamar(url: string, init: RequestInit): Promise<boolean> {
  try {
    const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json" } });
    if (r.ok) return true;
    const d = (await r.json().catch(() => ({}))) as { error?: string };
    toast.error(d.error ?? "Não deu certo. Tente de novo.");
  } catch {
    toast.error("Sem conexão. Tente de novo.");
  }
  return false;
}

// ---------------------------------------------------------------- Cupons

export type CupomUi = { id: string; codigo: string; desconto: number; ativo: boolean; totalUsos: number; totalVendas: number };

export function NovoCupom({ descontoMaximo }: { descontoMaximo: number }) {
  const router = useRouter();
  const [codigo, setCodigo] = useState("");
  const [desconto, setDesconto] = useState(Math.max(1, Math.floor(descontoMaximo)));
  const [pendente, iniciar] = useTransition();
  return (
    <form
      className="cx-form"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          if (await chamar("/api/afiliados/cupons", { method: "POST", body: JSON.stringify({ codigo, desconto }) })) {
            toast.success("Cupom criado.");
            setCodigo("");
            router.refresh();
          }
        });
      }}
    >
      <label className="cx-campo">
        <span className="cx-campo-rotulo">Código</span>
        <input
          className="cx-input af-input-codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20))}
          placeholder="RAFA10"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />
      </label>
      <label className="cx-campo">
        <span className="cx-campo-rotulo">
          Desconto: {desconto}% <span className="cx-dica">(até {descontoMaximo}%)</span>
        </span>
        <input type="range" min={1} max={Math.max(1, Math.floor(descontoMaximo))} value={desconto} onChange={(e) => setDesconto(Number(e.target.value))} className="af-range" />
      </label>
      <button type="submit" className="cx-botao cx-botao--azul" disabled={pendente || codigo.length < 3}>
        <Plus size={17} aria-hidden="true" /> {pendente ? "Criando…" : "Criar cupom"}
      </button>
    </form>
  );
}

export function AcoesCupom({ cupom }: { cupom: CupomUi }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const [pendente, iniciar] = useTransition();
  return (
    <div className="af-salvo-acoes">
      <BotaoCopiar texto={cupom.codigo} rotulo="Copiar" variante="suave" />
      <button
        type="button"
        className="cx-botao cx-botao--fantasma-escuro"
        disabled={pendente}
        aria-pressed={cupom.ativo}
        onClick={() =>
          iniciar(async () => {
            if (await chamar(`/api/afiliados/cupons/${cupom.id}`, { method: "PATCH", body: JSON.stringify({ ativo: !cupom.ativo }) })) router.refresh();
          })
        }
      >
        {cupom.ativo ? "Pausar" : "Ativar"}
      </button>
      <button
        type="button"
        className={`cx-botao ${confirmar ? "af-botao-perigo" : "cx-botao--fantasma-escuro af-excluir"}`}
        disabled={pendente}
        aria-label={confirmar ? `Confirmar exclusão de ${cupom.codigo}` : `Excluir ${cupom.codigo}`}
        onBlur={() => setConfirmar(false)}
        onClick={() => {
          if (!confirmar) return setConfirmar(true);
          iniciar(async () => {
            if (await chamar(`/api/afiliados/cupons/${cupom.id}`, { method: "DELETE" })) {
              toast.success("Cupom excluído.");
              router.refresh();
            }
          });
        }}
      >
        {confirmar ? "Excluir?" : <Trash2 size={17} aria-hidden="true" />}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Leads

export function NovoLead() {
  const router = useRouter();
  const [f, setF] = useState({ nome: "", empresa: "", whatsapp: "", cidade: "", observacao: "" });
  const [pendente, iniciar] = useTransition();
  const campo = (k: keyof typeof f, rotulo: string, extra: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}) => (
    <label className="cx-campo">
      <span className="cx-campo-rotulo">{rotulo}</span>
      <input className="cx-input" value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} {...extra} />
    </label>
  );
  return (
    <form
      className="cx-form"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          if (await chamar("/api/afiliados/leads", { method: "POST", body: JSON.stringify(f) })) {
            toast.success("Contato enviado. A equipe Poeira Tecnologia fala com ele.");
            setF({ nome: "", empresa: "", whatsapp: "", cidade: "", observacao: "" });
            router.refresh();
          }
        });
      }}
    >
      <div className="cx-form-grade cx-form-grade--2">
        {campo("nome", "Nome", { required: true, autoComplete: "off" })}
        {campo("whatsapp", "WhatsApp", { required: true, inputMode: "tel", placeholder: "(11) 99999-9999" })}
        {campo("empresa", "Negócio")}
        {campo("cidade", "Cidade")}
      </div>
      <label className="cx-campo">
        <span className="cx-campo-rotulo">Observação</span>
        <textarea className="cx-input af-textarea" rows={3} value={f.observacao} onChange={(e) => setF((x) => ({ ...x, observacao: e.target.value }))} placeholder="Ex.: barbearia com 3 cadeiras, usa caderno" />
      </label>
      <button type="submit" className="cx-botao cx-botao--azul" disabled={pendente || !f.nome.trim() || !f.whatsapp.trim()}>
        {pendente ? "Enviando…" : "Enviar contato"}
      </button>
    </form>
  );
}
