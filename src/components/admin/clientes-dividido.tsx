"use client";

import { ETAPAS_ATIVACAO, ETAPA_ATIVACAO_LABEL, type EtapaAtivacao } from "@/lib/admin/ativacao-etapas";
import { cn } from "@/lib/cn";
import {
  ArrowLeftRight, BadgeCheck, CalendarDays, Check, ExternalLink, Gift, Globe, Package, RotateCcw, Search, Timer, Trash2, Wallet, XCircle,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

/** O que a tela precisa de cada conta (a lista do AdminClientesShell já tem tudo isso). */
export type ContaDividida = {
  id: string;
  nome: string;
  email: string;
  nicho: string;
  status: "TRIAL" | "ATIVO" | "VENCIDO" | "CANCELADO";
  subdominio: string;
  createdAt: string;
  origem: { utmSource: string | null };
  unidades: { id: string }[];
  _count: { profissionais: number; servicos: number; clientesBarbearia: number };
  valorMensal: { total: number };
  ativacao: { etapa: EtapaAtivacao; ultimoAcessoEm: string | null; agendamentos: number } | null;
  subscriptions: { proximaCobranca: string | null; cortesiaAte: string | null; plan: { nome: string } }[];
  accountPacotes: { id: string; ativo: boolean; pacote: { nome: string } }[];
};

export type AcaoConta = "detalhes" | "trial" | "cortesia" | "pacotes" | "cancelar" | "excluir" | "plano-trocar" | "plano-converter" | "plano-reativar";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const NICHO: Record<string, string> = { BARBEARIA: "Barbearia", PETSHOP: "Pet shop", ESTETICA: "Estética", ACADEMIA: "Academia" };
const STATUS: Record<ContaDividida["status"], { rotulo: string; ponto: string }> = {
  ATIVO: { rotulo: "Ativo", ponto: "bg-emerald-500" },
  TRIAL: { rotulo: "Em teste", ponto: "bg-amber-500" },
  VENCIDO: { rotulo: "Vencido", ponto: "bg-red-500" },
  CANCELADO: { rotulo: "Cancelado", ponto: "bg-slate-400" },
};
const TONS = ["#f97316", "#8b5cf6", "#0ea5e9", "#10b981", "#ec4899", "#eab308", "#6366f1"];

function Avatar({ nome, tamanho = 38 }: { nome: string; tamanho?: number }) {
  const iniciais = nome.split(/\s+/).filter((p) => /^\p{L}/u.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
  const tom = TONS[[...nome].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TONS.length];
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-semibold text-white" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.36, background: tom }} aria-hidden>
      {iniciais}
    </span>
  );
}

const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(".", "");
function acesso(iso: string | null) {
  if (!iso) return "nunca entrou";
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
}

/** Clientes em lista e detalhe: lista escura à esquerda, ficha da conta à direita. */
export function ClientesDividido({
  contas, filtroStatus, onAcao, aoFiltrar,
}: {
  contas: ContaDividida[];
  filtroStatus?: string;
  onAcao: (conta: ContaDividida, acao: AcaoConta) => void;
  aoFiltrar: (status: string, busca: string) => void;
}) {
  const [selId, setSelId] = useState<string | null>(contas[0]?.id ?? null);
  const [busca, setBusca] = useState("");
  const filtradas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return t ? contas.filter((c) => `${c.nome} ${c.email}`.toLowerCase().includes(t)) : contas;
  }, [busca, contas]);
  const sel = contas.find((c) => c.id === selId) ?? filtradas[0] ?? null;
  const contagem = (s: string) => (s === "todos" ? contas.length : contas.filter((c) => c.status === s).length);
  const ativo = filtroStatus && filtroStatus !== "todos" ? filtroStatus : "todos";

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-medium text-foreground">Mostrar</span>
        {(["todos", "ATIVO", "TRIAL", "VENCIDO", "CANCELADO"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => aoFiltrar(s, busca)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors",
              ativo === s ? "bg-foreground text-background" : "admin-pilula text-foreground/75 hover:text-foreground",
            )}
          >
            {s === "todos" ? "Todos" : STATUS[s].rotulo}
            {ativo === "todos" || ativo === s ? (
              <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold", ativo === s ? "bg-[var(--accent)] text-white" : "bg-foreground/[0.07] text-muted")}>
                {contagem(s)}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="clientes-painel grid gap-3 rounded-[30px] p-3 lg:grid-cols-[minmax(300px,380px)_1fr]">
        {/* Lista */}
        <div className="flex min-h-0 flex-col">
          <div className="flex items-center justify-between px-3 pb-3 pt-2">
            <p className="text-[15px] font-semibold text-white">Clientes</p>
            <span className="text-xs text-white/50">{filtradas.length} de {contas.length}</span>
          </div>
          <label className="relative mx-1 mb-2 block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-white/40" aria-hidden />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar nome ou e-mail"
              aria-label="Buscar cliente"
              className="h-10 w-full rounded-full border border-white/10 bg-white/[0.06] pl-10 pr-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-white/30"
            />
          </label>
          <ul className="max-h-[620px] space-y-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
            {filtradas.map((c) => {
              const ehSel = sel?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelId(c.id)}
                    aria-current={ehSel ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[18px] px-3 py-2.5 text-left transition-colors",
                      ehSel ? "bg-[var(--surface)] text-foreground shadow-lg" : "text-white hover:bg-white/[0.06]",
                    )}
                  >
                    <Avatar nome={c.nome} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{c.nome}</span>
                      <span className={cn("flex items-center gap-1.5 text-xs", ehSel ? "text-muted" : "text-white/50")}>
                        <span className={cn("size-1.5 rounded-full", STATUS[c.status].ponto)} />
                        {c.subscriptions[0]?.plan.nome ?? STATUS[c.status].rotulo} · {NICHO[c.nicho] ?? c.nicho}
                      </span>
                    </span>
                    <span className={cn("shrink-0 text-sm font-semibold tabular-nums", ehSel ? "text-foreground" : "text-white/85")}>
                      {c.valorMensal.total > 0 ? BRL.format(c.valorMensal.total) : "—"}
                    </span>
                  </button>
                </li>
              );
            })}
            {filtradas.length === 0 ? <li className="px-3 py-8 text-center text-sm text-white/50">Ninguém com esse nome.</li> : null}
          </ul>
        </div>

        {/* Ficha */}
        {sel ? <Ficha c={sel} onAcao={(a) => onAcao(sel, a)} /> : (
          <div className="grid place-items-center rounded-[24px] bg-[var(--surface)] p-10 text-center text-sm text-muted">Escolha um cliente na lista.</div>
        )}
      </div>
    </div>
  );
}

function Ficha({ c, onAcao }: { c: ContaDividida; onAcao: (a: AcaoConta) => void }) {
  const sub = c.subscriptions[0];
  const etapa = c.ativacao?.etapa ?? "cadastrou";
  const idx = ETAPAS_ATIVACAO.indexOf(etapa);
  const acoes: { rotulo: string; Icone: LucideIcon; acao: AcaoConta; perigo?: boolean }[] = [
    ...(c.status === "TRIAL" ? [
      { rotulo: "Converter em plano", Icone: BadgeCheck, acao: "plano-converter" as const },
      { rotulo: "Estender teste", Icone: Timer, acao: "trial" as const },
    ] : []),
    ...(c.status === "ATIVO" ? [
      { rotulo: "Trocar plano", Icone: ArrowLeftRight, acao: "plano-trocar" as const },
      { rotulo: "Dar cortesia", Icone: Gift, acao: "cortesia" as const },
      { rotulo: "Pacotes", Icone: Package, acao: "pacotes" as const },
    ] : []),
    ...(c.status === "VENCIDO" || c.status === "CANCELADO" ? [{ rotulo: "Reativar", Icone: RotateCcw, acao: "plano-reativar" as const }] : []),
  ];
  const [principal, ...outras] = acoes;
  const site = c.subdominio && c.subdominio !== "—" ? c.subdominio : null;

  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-[24px] bg-[var(--surface)] p-5 sm:p-6">
      <header className="flex flex-wrap items-start gap-4">
        <Avatar nome={c.nome} tamanho={56} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-display text-2xl font-bold tracking-tight text-foreground">{c.nome}</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-foreground">
              <span className={cn("size-1.5 rounded-full", STATUS[c.status].ponto)} />
              {STATUS[c.status].rotulo}
            </span>
          </div>
          <p className="mt-0.5 truncate text-sm text-muted">{c.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onAcao("detalhes")} className="admin-pilula inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-foreground">
            Ficha completa
          </button>
          {principal ? (
            <button type="button" onClick={() => onAcao(principal.acao)} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-sm font-semibold text-white shadow-sm hover:opacity-90">
              <principal.Icone className="size-4" aria-hidden /> {principal.rotulo}
            </button>
          ) : null}
        </div>
      </header>

      {/* Três números */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Tile rotulo="Plano" Icone={BadgeCheck} valor={sub?.plan.nome ?? (c.status === "TRIAL" ? "Em teste" : "Sem plano")} />
        <Tile rotulo="Paga por mês" Icone={Wallet} valor={c.valorMensal.total > 0 ? BRL.format(c.valorMensal.total) : "—"} destaque />
        <Tile
          rotulo={sub?.proximaCobranca ? "Próxima cobrança" : "Cliente desde"}
          Icone={CalendarDays}
          valor={data(sub?.proximaCobranca ?? c.createdAt)}
        />
      </div>

      {/* Andamento */}
      <section className="rounded-[20px] bg-[var(--rebaixo,#f4f6f9)] p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-foreground">Como está a configuração</p>
          <p className="text-xs text-muted">Último acesso: {acesso(c.ativacao?.ultimoAcessoEm ?? null)}</p>
        </div>
        <ol className="grid grid-cols-6 gap-1.5">
          {ETAPAS_ATIVACAO.map((e, i) => {
            const feito = i <= idx;
            return (
              <li key={e} className="min-w-0">
                <span className={cn("block h-2 rounded-full", feito ? "admin-barra-ativa" : "bg-foreground/[0.08]")} />
                <span className={cn("mt-1.5 flex items-center gap-1 truncate text-[11px]", feito ? "font-medium text-foreground" : "text-muted")}>
                  {feito ? <Check className="size-3 shrink-0" aria-hidden /> : null}
                  {ETAPA_ATIVACAO_LABEL[e]}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Propriedades */}
      <section className="grid gap-x-8 sm:grid-cols-2">
        <Prop rotulo="Sistema" valor={NICHO[c.nicho] ?? c.nicho} />
        <Prop rotulo="Site" valor={site ? <a href={`https://${site}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline"><Globe className="size-3.5" aria-hidden />{site}<ExternalLink className="size-3" aria-hidden /></a> : "—"} />
        <Prop rotulo="Profissionais" valor={c._count.profissionais} />
        <Prop rotulo="Serviços" valor={c._count.servicos} />
        <Prop rotulo="Clientes cadastrados" valor={c._count.clientesBarbearia} />
        <Prop rotulo="Agendamentos" valor={c.ativacao?.agendamentos ?? 0} />
        <Prop rotulo="Unidades" valor={Math.max(1, c.unidades.length)} />
        <Prop rotulo="Veio de" valor={c.origem.utmSource ?? "Direto"} />
        <Prop rotulo="Conta criada" valor={data(c.createdAt)} />
        {sub?.cortesiaAte ? <Prop rotulo="Cortesia até" valor={data(sub.cortesiaAte)} /> : null}
      </section>

      {c.accountPacotes.length ? (
        <div className="flex flex-wrap gap-1.5">
          {c.accountPacotes.map((ap) => (
            <span key={ap.id} className="rounded-full border border-border px-2.5 py-1 text-xs text-foreground">
              {ap.pacote.nome}{ap.ativo ? "" : " · suspenso"}
            </span>
          ))}
        </div>
      ) : null}

      <footer className="mt-auto flex flex-wrap items-center gap-2 border-t border-[var(--color-border-subtle,var(--border))] pt-4">
        {outras.map((a) => (
          <button key={a.acao} type="button" onClick={() => onAcao(a.acao)} className="admin-pilula inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-medium text-foreground">
            <a.Icone className="size-4 text-muted" aria-hidden /> {a.rotulo}
          </button>
        ))}
        <span className="flex-1" />
        {c.status === "ATIVO" ? (
          <button type="button" onClick={() => onAcao("cancelar")} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-amber-700 hover:bg-amber-500/10">
            <XCircle className="size-4" aria-hidden /> Cancelar
          </button>
        ) : null}
        <button type="button" onClick={() => onAcao("excluir")} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-red-600 hover:bg-red-500/10">
          <Trash2 className="size-4" aria-hidden /> Excluir
        </button>
      </footer>
    </article>
  );
}

function Tile({ rotulo, valor, Icone, destaque }: { rotulo: string; valor: string; Icone: LucideIcon; destaque?: boolean }) {
  return (
    <div className={cn("rounded-[18px] border p-4", destaque ? "border-transparent bg-[var(--accent)] text-white" : "border-[var(--color-border-subtle,var(--border))]")}>
      <p className={cn("flex items-center gap-2 text-xs font-medium", destaque ? "text-white/80" : "text-muted")}>
        <Icone className="size-3.5" aria-hidden /> {rotulo}
      </p>
      <p className="mt-2 truncate font-display text-xl font-bold tabular-nums">{valor}</p>
    </div>
  );
}

function Prop({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--color-border-subtle,var(--border))] py-2.5 text-sm">
      <span className="text-muted">{rotulo}</span>
      <span className="truncate text-right font-medium text-foreground">{valor}</span>
    </div>
  );
}
