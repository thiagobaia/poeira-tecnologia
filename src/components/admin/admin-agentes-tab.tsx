"use client";

import {
  criarChaveAgenteAction,
  desativarChaveAgenteAction,
  salvarEscoposChaveAction,
  salvarPerfilChaveAction,
} from "@/actions/admin/chaves-agente";
import { AgenteMarca } from "@/components/admin/prospeccao/agente";
import { AREAS_AGENTE, ESCOPOS_AGENTE, ROTULO_ESCOPO, type AreaAgente, type EscopoAgente } from "@/lib/api-agentes/escopos";
import { AREAS_DO_PERFIL, ESCOPOS_PADRAO_DO_PERFIL, PERFIS_AGENTE, ROTULO_PERFIL, type PerfilAgente } from "@/lib/api-agentes/perfis";
import { cn } from "@/lib/cn";
import { Check, Copy, KeyRound, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

export type ChaveAgenteTela = {
  id: string;
  nome: string;
  prefixo: string;
  escopos: string[];
  perfil: PerfilAgente;
  ativo: boolean;
  ultimoUsoEm: string | null;
  criadoEm: string;
};

const cartao = "rounded-2xl bg-surface shadow-[var(--shadow-premium-card)]";
const botaoPrimario =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-60";
const botaoSecundario =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-surface px-4 text-[15px] font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--border)] transition-colors hover:bg-concreto/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-60";
const campo =
  "mt-1.5 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 sm:text-[15px]";

function quando(iso: string | null) {
  if (!iso) return "nunca usada";
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
}

function Pilula({
  escopo,
  marcado,
  bloqueado,
  onAlternar,
}: {
  escopo: EscopoAgente;
  marcado: boolean;
  /** Coberto pelo "Tudo": aparece marcado, sem mexer. */
  bloqueado?: boolean;
  onAlternar: () => void;
}) {
  return (
    <label
      title={ROTULO_ESCOPO[escopo].descricao}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40",
        marcado
          ? "bg-accent/10 text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_35%,transparent)]"
          : "bg-transparent text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-concreto/[0.06]",
        bloqueado && "cursor-default opacity-60",
        "group-disabled:cursor-not-allowed group-disabled:opacity-60",
      )}
    >
      <input type="checkbox" className="sr-only" checked={marcado} disabled={bloqueado} onChange={onAlternar} />
      {marcado ? <Check size={16} aria-hidden /> : null}
      {ROTULO_ESCOPO[escopo].nome}
    </label>
  );
}

/** Caixas de escopo (pílulas marcáveis, alvo de 44px). "Tudo" cobre todas as áreas. */
function Escopos({
  valor,
  onChange,
  desabilitado,
  legenda,
  perfil,
}: {
  valor: EscopoAgente[];
  onChange: (v: EscopoAgente[]) => void;
  desabilitado?: boolean;
  legenda: string;
  /** Só mostra as áreas que o papel alcança. */
  perfil: PerfilAgente;
}) {
  const areas: readonly AreaAgente[] = perfil === "GERAL" ? AREAS_AGENTE : AREAS_DO_PERFIL[perfil];
  const tudo = valor.includes("tudo");
  const alternar = (e: EscopoAgente) => onChange(valor.includes(e) ? valor.filter((x) => x !== e) : [...valor, e]);
  return (
    <fieldset disabled={desabilitado} className="group grid gap-3">
      <legend className="sr-only">{legenda}</legend>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Pilula escopo="tudo" marcado={tudo} onAlternar={() => onChange(tudo ? valor.filter((x) => x !== "tudo") : ["tudo"])} />
        <span className="text-[14px] text-aco">{tudo ? "Todas as áreas do papel" : "ou escolha as áreas"}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {areas.map((e) => (
          <Pilula key={e} escopo={e} marcado={tudo || valor.includes(e)} bloqueado={tudo} onAlternar={() => alternar(e)} />
        ))}
      </div>
      {perfil === "BUFFER_WORKER" ? (
        <p className="text-[14px] text-aco">Só puxa os posts vencidos do cronograma e marca o envio ao Buffer.</p>
      ) : null}
    </fieldset>
  );
}

/** O papel da chave: decide o que o catálogo, as rotas e as skills mostram. */
function Papel({
  valor,
  onChange,
  desabilitado,
  nome,
}: {
  valor: PerfilAgente;
  onChange: (p: PerfilAgente) => void;
  desabilitado?: boolean;
  nome: string;
}) {
  return (
    <fieldset disabled={desabilitado} className="group grid gap-2">
      <legend className="sr-only">Papel de {nome}</legend>
      <div className="flex flex-wrap gap-2">
        {PERFIS_AGENTE.map((p) => (
          <label
            key={p}
            title={ROTULO_PERFIL[p].descricao}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40",
              valor === p
                ? "bg-foreground text-background"
                : "bg-transparent text-foreground shadow-[inset_0_0_0_1px_var(--border)] hover:bg-concreto/[0.06]",
              "group-disabled:cursor-not-allowed group-disabled:opacity-60",
            )}
          >
            <input type="radio" className="sr-only" name={`papel-${nome}`} checked={valor === p} onChange={() => onChange(p)} />
            {ROTULO_PERFIL[p].nome}
          </label>
        ))}
      </div>
      <p className="text-[14px] text-aco">{ROTULO_PERFIL[valor].descricao}</p>
    </fieldset>
  );
}

const escoposDoPadrao = (p: PerfilAgente) => ESCOPOS_PADRAO_DO_PERFIL[p] as EscopoAgente[];

/** A chave recém-criada: aparece uma vez só. */
function ChaveNova({ chave, onFechar }: { chave: string; onFechar: () => void }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <div role="status" className="rounded-2xl bg-accent p-5 text-white sm:p-6">
      <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-white/80">Copie agora · não aparece de novo</p>
      <code className="mt-3 block break-all rounded-xl bg-black/20 px-4 py-3 font-mono text-[15px]">{chave}</code>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-[15px] font-semibold text-accent"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(chave);
              setCopiada(true);
            } catch {
              toast.error("Não consegui copiar. Selecione e copie à mão.");
            }
          }}
        >
          {copiada ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          {copiada ? "Copiada" : "Copiar chave"}
        </button>
        <button type="button" className="inline-flex min-h-11 items-center rounded-xl px-4 text-[15px] font-semibold text-white hover:bg-white/10" onClick={onFechar}>
          Já guardei
        </button>
      </div>
    </div>
  );
}

function NovaChave({ onCriada }: { onCriada: (chave: string) => void }) {
  const router = useRouter();
  const [nome, setNome] = useState("");
  const [perfil, setPerfil] = useState<PerfilAgente>("VENDAS");
  const [escopos, setEscopos] = useState<EscopoAgente[]>(escoposDoPadrao("VENDAS"));
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const id = useId();
  return (
    <form
      className={cn(cartao, "grid gap-4 p-5 sm:p-6")}
      onSubmit={(ev) => {
        ev.preventDefault();
        start(async () => {
          const r = await criarChaveAgenteAction({ nome, escopos, perfil });
          if (r.success && r.chave) {
            setErro(null);
            setNome("");
            onCriada(r.chave);
            router.refresh();
          } else setErro(r.message);
        });
      }}
    >
      <label htmlFor={id} className="block text-[15px] font-medium text-foreground">
        Nome do agente
        <input id={id} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Grok" maxLength={40} className={campo} />
      </label>
      <div>
        <p className="text-[15px] font-medium text-foreground">Papel</p>
        <div className="mt-2">
          <Papel
            valor={perfil}
            nome="nova"
            onChange={(p) => {
              setPerfil(p);
              setEscopos(escoposDoPadrao(p));
            }}
          />
        </div>
      </div>
      <div>
        <p className="text-[15px] font-medium text-foreground">Pode mexer em</p>
        <div className="mt-2">
          <Escopos valor={escopos} onChange={setEscopos} legenda="Escopos da nova chave" perfil={perfil} />
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        {erro ? (
          <p role="alert" className="text-[15px] text-[var(--error)] sm:mr-auto">
            {erro}
          </p>
        ) : null}
        <button type="submit" className={botaoPrimario} disabled={pendente}>
          <Plus size={18} aria-hidden />
          Criar chave
        </button>
      </div>
    </form>
  );
}

function LinhaChave({ c }: { c: ChaveAgenteTela }) {
  const router = useRouter();
  const [escopos, setEscopos] = useState<EscopoAgente[]>(c.escopos.filter((e): e is EscopoAgente => (ESCOPOS_AGENTE as readonly string[]).includes(e)));
  const [perfil, setPerfil] = useState<PerfilAgente>(c.perfil);
  const [pendente, start] = useTransition();
  const mudou = escopos.slice().sort().join() !== c.escopos.slice().sort().join();
  const mudouPerfil = perfil !== c.perfil;

  return (
    <li className={cn("grid gap-4 p-5 sm:p-6", !c.ativo && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-3">
        <AgenteMarca agente="EXTERNO" tamanho={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-semibold text-foreground">
            {c.nome} <span className="text-[14px] font-medium text-aco">· {ROTULO_PERFIL[c.perfil].nome}</span>
          </p>
          <p className="text-[14px] text-aco [overflow-wrap:anywhere]">
            <code className="font-mono">{c.prefixo}…</code> · {c.ativo ? `último uso: ${quando(c.ultimoUsoEm)}` : "desativada"}
          </p>
        </div>
        {c.ativo ? (
          <span className="pp-chip-ok rounded-full px-3 py-1 text-[13px] font-semibold">Ativa</span>
        ) : (
          <span className="rounded-full bg-concreto/[0.08] px-3 py-1 text-[13px] font-semibold text-aco">Desativada</span>
        )}
      </div>
      <Papel valor={perfil} onChange={setPerfil} desabilitado={!c.ativo || pendente} nome={c.id} />
      <Escopos valor={escopos} onChange={setEscopos} desabilitado={!c.ativo || pendente} legenda={`Escopos de ${c.nome}`} perfil={perfil} />
      {c.ativo ? (
        <div className="flex flex-wrap justify-end gap-2">
          {mudou || mudouPerfil ? (
            <button
              type="button"
              className={botaoPrimario}
              disabled={pendente}
              onClick={() =>
                start(async () => {
                  const r = mudouPerfil ? await salvarPerfilChaveAction(c.id, perfil) : null;
                  if (r && !r.success) {
                    toast.error(r.message);
                    return;
                  }
                  const e = mudou ? await salvarEscoposChaveAction(c.id, escopos) : null;
                  if (e && !e.success) toast.error(e.message);
                  else toast.success("Chave salva.");
                  router.refresh();
                })
              }
            >
              Salvar
            </button>
          ) : null}
          <button
            type="button"
            className={botaoSecundario}
            disabled={pendente}
            onClick={() =>
              start(async () => {
                const r = await desativarChaveAgenteAction(c.id);
                if (r.success) toast.success(r.message);
                else toast.error(r.message);
                router.refresh();
              })
            }
          >
            Desativar
          </button>
        </div>
      ) : null}
    </li>
  );
}

/** Configurações › Agentes: as chaves da API /api/v1 para agentes externos. */
export function AdminAgentesTab({ chaves }: { chaves: ChaveAgenteTela[] }) {
  const [nova, setNova] = useState<string | null>(null);
  const ativas = chaves.filter((c) => c.ativo);
  const inativas = chaves.filter((c) => !c.ativo);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <section aria-label="Chaves" className={cn(cartao, "overflow-hidden")}>
        <header className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <h3 className="text-[17px] font-semibold text-foreground">Chaves</h3>
          <p className="text-[14px] tabular-nums text-aco">
            {ativas.length} {ativas.length === 1 ? "ativa" : "ativas"}
          </p>
        </header>
        {chaves.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-accent/10 text-accent">
              <KeyRound size={22} aria-hidden />
            </span>
            <p className="text-[15px] text-aco">Nenhum agente com chave ainda.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {[...ativas, ...inativas].map((c) => (
              <LinhaChave key={`${c.id}-${c.escopos.join()}-${c.perfil}-${c.ativo}`} c={c} />
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4">
        {nova ? <ChaveNova chave={nova} onFechar={() => setNova(null)} /> : null}
        <NovaChave onCriada={setNova} />
        <p className="px-1 text-[15px] text-aco">
          Como usar: o agente começa por{" "}
          <a className="font-semibold text-accent underline-offset-4 hover:underline" href="/api/v1" target="_blank" rel="noreferrer">
            /api/v1
          </a>{" "}
          (o mapa da Plataforma). Detalhe de cada rota em{" "}
          <a className="font-semibold text-accent underline-offset-4 hover:underline" href="/api/v1/openapi.json" target="_blank" rel="noreferrer">
            openapi.json
          </a>
          .
        </p>
      </div>
    </div>
  );
}
