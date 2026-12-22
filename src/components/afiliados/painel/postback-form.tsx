"use client";

import { Eye, EyeOff, RefreshCw, Send } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { enviarPostbackTeste, salvarPostback, trocarSegredoPostback } from "@/app/afiliados/painel/configuracoes/acoes";
import { BotaoCopiar } from "@/components/afiliados/painel/copiar";

const EVENTOS = [
  { id: "cadastro", rotulo: "Cadastro", dica: "conta criada pelo seu link ou cupom" },
  { id: "pagamento", rotulo: "Pagamento", dica: "cada pagamento que gera comissão" },
];

export function PostbackForm({ url, eventos, segredo }: { url: string | null; eventos: string[]; segredo: string | null }) {
  const [valor, setValor] = useState(url ?? "");
  const [marcados, setMarcados] = useState<string[]>(eventos.length ? eventos : ["cadastro", "pagamento"]);
  const [ver, setVer] = useState(false);
  const [pendente, iniciar] = useTransition();

  const rodar = (fn: () => Promise<{ ok: true; mensagem: string } | { ok: false; erro: string }>) =>
    iniciar(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.mensagem);
      else toast.error(r.erro);
    });

  return (
    <div className="cx-form">
      <form
        className="cx-form"
        onSubmit={(e) => {
          e.preventDefault();
          rodar(() => salvarPostback(valor, marcados));
        }}
      >
        <label className="cx-campo">
          <span className="cx-campo-rotulo">URL de postback</span>
          <input className="cx-input" type="url" inputMode="url" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="https://seu-servidor.com/postback/plataforma" spellCheck={false} autoComplete="off" />
          <span className="cx-dica af-dica">Recebe um POST em JSON. Deixe vazio para desligar.</span>
        </label>
        <fieldset className="af-eventos">
          <legend className="cx-campo-rotulo">Eventos</legend>
          {EVENTOS.map((ev) => (
            <label key={ev.id} className="af-evento">
              <input
                type="checkbox"
                checked={marcados.includes(ev.id)}
                onChange={(e) => setMarcados((m) => (e.target.checked ? [...m, ev.id] : m.filter((x) => x !== ev.id)))}
              />
              <span>
                <strong>{ev.rotulo}</strong> · {ev.dica}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="cx-botoes">
          <button type="submit" className="cx-botao cx-botao--azul" disabled={pendente}>
            Salvar postback
          </button>
          <button type="button" className="cx-botao cx-botao--suave" disabled={pendente || !url} onClick={() => rodar(enviarPostbackTeste)}>
            <Send size={17} aria-hidden="true" /> Enviar teste
          </button>
        </div>
      </form>

      {segredo ? (
        <div className="af-segredo">
          <span className="cx-campo-rotulo">Chave secreta (HMAC)</span>
          <code className="af-segredo-valor">{ver ? segredo : `${segredo.slice(0, 8)}${"•".repeat(24)}`}</code>
          <div className="cx-botoes">
            <button type="button" className="cx-botao cx-botao--fantasma-escuro" onClick={() => setVer((v) => !v)} aria-pressed={ver}>
              {ver ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />} {ver ? "Esconder" : "Mostrar"}
            </button>
            <BotaoCopiar texto={segredo} variante="suave" />
            <button type="button" className="cx-botao cx-botao--fantasma-escuro" disabled={pendente} onClick={() => rodar(trocarSegredoPostback)}>
              <RefreshCw size={17} aria-hidden="true" /> Gerar nova
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
