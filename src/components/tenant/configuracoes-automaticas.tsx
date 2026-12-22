"use client";

import { salvarAutomaticas } from "@/actions/tenant/automaticas";
import { SaveFormButton } from "@/components/ui/save-form-button";
import { Switch } from "@/components/ui/switch";
import { preencher } from "@/lib/conversas/automaticas-texto";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export type Automaticas = {
  lembreteLigado: boolean;
  lembreteTexto: string;
  avaliacaoLigada: boolean;
  avaliacaoTexto: string;
  pixChave: string;
  pixNome: string;
  apiOficial: boolean;
};

const EXEMPLO = { nome: "Marina", data: "sexta-feira, 14/03", hora: "15:00", servico: "Corte", link: "seusite.com.br/avaliar" };

function Mensagem({ titulo, quando, ligada, aoLigar, texto, aoEscrever, variaveis }: { titulo: string; quando: string; ligada: boolean; aoLigar: (v: boolean) => void; texto: string; aoEscrever: (v: string) => void; variaveis: string }) {
  return (
    <div className="rounded-[22px] bg-[var(--trilho)] p-5">
      <label className="flex cursor-pointer items-center justify-between gap-5">
        <span>
          <span className="block text-[17px] font-medium tracking-[-0.02em]">{titulo}</span>
          <span className="mt-0.5 block text-[15px] text-aco">{quando}</span>
        </span>
        <Switch checked={ligada} onCheckedChange={aoLigar} aria-label={titulo} />
      </label>
      {ligada ? (
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <textarea value={texto} onChange={(e) => aoEscrever(e.target.value)} maxLength={800} rows={6} aria-label={`Texto: ${titulo}`} className="w-full !bg-surface px-5 py-4 text-base" />
            <p className="mt-2 text-sm text-aco">O sistema troca {variaveis}</p>
          </div>
          <div aria-label="Como o cliente recebe" className="flex items-start">
            <p className="mensagem-entra max-w-sm whitespace-pre-wrap break-words rounded-[22px] rounded-tl-lg bg-[var(--noite)] px-5 py-3.5 text-base leading-snug text-white">{preencher(texto, EXEMPLO)}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ConfiguracoesAutomaticas({ tenantSlug, inicial }: { tenantSlug: string; inicial: Automaticas }) {
  const [d, setD] = useState(inicial);
  const [mudou, setMudou] = useState(false);
  const [salvou, setSalvou] = useState(0);
  const [salvando, comecar] = useTransition();
  const muda = (p: Partial<Automaticas>) => {
    setD((x) => ({ ...x, ...p }));
    setMudou(true);
  };

  function salvar() {
    comecar(async () => {
      const r = await salvarAutomaticas(tenantSlug, d).catch(() => ({ ok: false, mensagem: "Não deu para salvar. Tente de novo.", pixChave: undefined }));
      if (!r.ok) return void toast.error(r.mensagem);
      toast.success(r.mensagem);
      if (r.pixChave !== undefined) setD((x) => ({ ...x, pixChave: r.pixChave! }));
      setMudou(false);
      setSalvou((n) => n + 1);
    });
  }

  return (
    <form
      id="automaticas"
      className="cartao p-5 sm:p-7"
      onSubmit={(e) => {
        e.preventDefault();
        salvar();
      }}
    >
      <h2 className="text-xl font-medium tracking-[-0.03em]">Mensagens que saem sozinhas</h2>
      {d.apiOficial ? (
        <p className="mt-3 rounded-[18px] bg-[color-mix(in_srgb,var(--pop)_22%,var(--surface))] px-4 py-3 text-[15px]">
          Você usa a API oficial. A Meta só entrega estas mensagens para quem falou com você nas últimas 24 horas.
        </p>
      ) : null}
      <div className="mt-5 grid gap-3">
        <Mensagem
          titulo="Lembrar do horário"
          quando="Na véspera, entre 10h e 20h. Quem responde SIM já fica confirmado na agenda."
          ligada={d.lembreteLigado}
          aoLigar={(v) => muda({ lembreteLigado: v })}
          texto={d.lembreteTexto}
          aoEscrever={(v) => muda({ lembreteTexto: v })}
          variaveis="{nome}, {data}, {hora} e {servico}"
        />
        <Mensagem
          titulo="Pedir avaliação"
          quando="Duas horas depois do atendimento, no máximo uma vez por mês para cada cliente."
          ligada={d.avaliacaoLigada}
          aoLigar={(v) => muda({ avaliacaoLigada: v })}
          texto={d.avaliacaoTexto}
          aoEscrever={(v) => muda({ avaliacaoTexto: v })}
          variaveis="{nome} e {link}"
        />
        <div className="rounded-[22px] bg-[var(--trilho)] p-5">
          <p className="text-[17px] font-medium tracking-[-0.02em]">Pix do clube</p>
          <p className="mt-0.5 text-[15px] text-aco">Quem pede um plano no WhatsApp recebe o Pix na hora. O plano só ativa quando você aprovar em Clube.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block text-[15px]">
              Chave Pix
              <input value={d.pixChave} onChange={(e) => muda({ pixChave: e.target.value })} maxLength={77} autoComplete="off" placeholder="Celular, e-mail, CPF, CNPJ ou aleatória" className="mt-2 w-full !bg-surface px-5 py-3 text-base" />
            </label>
            <label className="block text-[15px]">
              Nome de quem recebe
              <input value={d.pixNome} onChange={(e) => muda({ pixNome: e.target.value })} maxLength={60} autoComplete="off" placeholder="Como está no banco" className="mt-2 w-full !bg-surface px-5 py-3 text-base" />
            </label>
          </div>
        </div>
      </div>
      <div className="mt-5 flex">
        <SaveFormButton isPending={salvando} isDirty={mudou} saveTrigger={salvou} idleLabel="Salvar mensagens automáticas" />
      </div>
    </form>
  );
}
