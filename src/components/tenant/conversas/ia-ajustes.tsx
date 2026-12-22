"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";

type Provedor = { id: string; nome: string; modelo: string; ondePegar: string };
type Estado = {
  modo: "PLATAFORMA" | "CLIENTE" | "DESLIGADA";
  prontaNaPlataforma: boolean;
  ligada: boolean;
  instrucoes: string;
  ouveAudio: boolean;
  permissoes: { id: string; rotulo: string; ligada: boolean }[];
  chave: { provedor: string; nome: string; ultimos4: string; modelo: string } | null;
  provedores: Provedor[];
};

const campo = "w-full rounded-[18px] border-0 bg-[var(--trilho)] px-4 py-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function IaAjustes({ tenant, aberto, aoFechar }: { tenant: string; aberto: boolean; aoFechar: () => void }) {
  const api = `/api/tenant/conversas/ia?tenant=${encodeURIComponent(tenant)}`;
  const [e, setE] = useState<Estado | null>(null);
  const [ligada, setLigada] = useState(false);
  const [instrucoes, setInstrucoes] = useState("");
  const [desligadas, setDesligadas] = useState<string[]>([]);
  const [provedor, setProvedor] = useState("ANTHROPIC");
  const [chave, setChave] = useState("");
  const [modelo, setModelo] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    void fetch(api, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: Estado) => {
        setE(j);
        setLigada(j.ligada);
        setInstrucoes(j.instrucoes);
        setDesligadas(j.permissoes.filter((p) => !p.ligada).map((p) => p.id));
        setModelo(j.provedores.find((p) => p.id === provedor)?.modelo ?? "");
      });
    // provedor fica de fora de propósito: só o padrão inicial
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, api]);

  async function salvar() {
    setSalvando(true);
    const r = await fetch(api, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ligada, instrucoes, acoesDesligadas: desligadas }) });
    setSalvando(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(j.erro ?? "Não deu para salvar.");
    toast.success(ligada ? "Atendente com IA ligado." : "Ajustes salvos.");
    aoFechar();
  }

  async function conectar() {
    setSalvando(true);
    const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provedor, chave, modelo }) });
    setSalvando(false);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(j.mensagem ?? j.erro ?? "A chave não passou no teste.");
    toast.success(j.mensagem);
    setChave("");
    const novo = await (await fetch(api, { cache: "no-store" })).json();
    setE(novo);
  }

  async function trocarChave() {
    if (!e?.chave) return;
    await fetch(`${api}&provedor=${e.chave.provedor}`, { method: "DELETE" });
    setE({ ...e, chave: null });
  }

  const semChave = e?.modo === "CLIENTE" && !e.chave;
  const semIa = e?.modo === "DESLIGADA" || (e?.modo === "PLATAFORMA" && !e.prontaNaPlataforma);

  return (
    <Sheet open={aberto} onClose={aoFechar} title="Atendente com IA">
      {!e ? (
        <p className="text-sm text-aco">Carregando…</p>
      ) : (
        <div className="space-y-8">
          {semIa ? <p className="rounded-[18px] bg-[color-mix(in_srgb,var(--pop)_22%,var(--surface))] px-4 py-3 text-[15px]">A IA ainda não está disponível. Fale com quem te vendeu o sistema.</p> : null}

          {e.modo === "CLIENTE" ? (
            <section className="space-y-3">
              <h3 className="text-[19px] font-medium tracking-[-0.025em]">Sua chave de IA</h3>
              {e.chave ? (
                <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[var(--trilho)] px-4 py-3 text-[15px]">
                  <span>{e.chave.nome}, final {e.chave.ultimos4}</span>
                  <button type="button" className="underline" onClick={() => void trocarChave()}>Trocar</button>
                </div>
              ) : (
                <>
                  <p className="text-sm text-aco">A IA usa a sua conta no provedor: você paga direto a ele, pelo uso.</p>
                  <select
                    className={campo}
                    value={provedor}
                    onChange={(ev) => {
                      setProvedor(ev.target.value);
                      setModelo(e.provedores.find((p) => p.id === ev.target.value)?.modelo ?? "");
                    }}
                    aria-label="Provedor"
                  >
                    {e.provedores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                  </select>
                  <input className={campo} value={chave} onChange={(ev) => setChave(ev.target.value)} placeholder="Cole a chave" autoComplete="off" aria-label="Chave" />
                  <input className={campo} value={modelo} onChange={(ev) => setModelo(ev.target.value)} placeholder="Modelo" aria-label="Modelo" />
                  <div className="flex items-center justify-between gap-3">
                    <a className="text-sm underline" href={e.provedores.find((p) => p.id === provedor)?.ondePegar} target="_blank" rel="noreferrer">
                      Onde pegar a chave
                    </a>
                    <Button type="button" variant="secondary" disabled={salvando || chave.trim().length < 10} onClick={() => void conectar()}>
                      Testar e salvar
                    </Button>
                  </div>
                </>
              )}
            </section>
          ) : null}

          <section className="space-y-3">
            <label data-tom="noite" className="cartao flex cursor-pointer items-center justify-between gap-5 p-6">
              <span>
                <span className="block text-[19px] font-medium tracking-[-0.025em]">IA responde as conversas</span>
                <span className="cartao-apoio mt-1 block text-[15px]">Quando alguém da equipe responde, a IA espera 12 horas naquela conversa.</span>
              </span>
              <Switch checked={ligada} disabled={semIa} onCheckedChange={setLigada} aria-label="Ligar a IA" />
            </label>
            {ligada && semChave ? (
              <p className="rounded-[18px] bg-[color-mix(in_srgb,var(--pop)_22%,var(--surface))] px-4 py-3 text-[15px]">
                A IA está ligada, mas só começa a responder depois que você salvar a chave acima.
              </p>
            ) : null}
          </section>

          <section className="space-y-1">
            <h3 className="text-[19px] font-medium tracking-[-0.025em]">O que a IA pode fazer</h3>
            <p className="pb-2 text-sm text-aco">Ver serviços, preços e horários livres ela sempre pode. O que você desligar, ela passa para a equipe.</p>
            {e.permissoes.map((p) => (
              <label key={p.id} className="flex items-center justify-between gap-3 cursor-pointer py-2.5">
                <span className="text-[15px]">{p.rotulo}</span>
                <Switch
                  checked={!desligadas.includes(p.id)}
                  onCheckedChange={(v) => setDesligadas((d) => (v ? d.filter((x) => x !== p.id) : [...d, p.id]))}
                  aria-label={p.rotulo}
                />
              </label>
            ))}
            {e.ouveAudio || e.modo === "CLIENTE" ? <p className={`mt-2 rounded-[18px] px-4 py-3 text-[15px] ${e.ouveAudio ? "bg-[var(--trilho)]" : "bg-[color-mix(in_srgb,var(--pop)_22%,var(--surface))]"}`}>
              {e.ouveAudio
                ? "Áudios: todos são transcritos e a IA responde em cima. Fotos: a IA vê."
                : "Áudios: para transcrever, a IA precisa de uma chave OpenAI ou Gemini (a Claude não ouve áudio). Os áudios aparecem na conversa mesmo assim."}
            </p> : null}
          </section>

          <section className="space-y-3">
            <label className="block">
              <span className="mb-3 block text-[19px] font-medium tracking-[-0.025em]">Instruções para a IA</span>
              <textarea
                className={`${campo} min-h-32`}
                value={instrucoes}
                onChange={(ev) => setInstrucoes(ev.target.value)}
                placeholder="Ex.: Sempre ofereça o combo corte + barba. Não atendemos domingo. Pagamento só no Pix ou cartão."
                maxLength={4000}
              />
            </label>
          </section>

          <Button type="button" className="w-full" disabled={salvando} onClick={() => void salvar()}>Salvar</Button>
        </div>
      )}
    </Sheet>
  );
}
