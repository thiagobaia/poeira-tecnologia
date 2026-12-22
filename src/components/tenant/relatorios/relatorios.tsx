"use client";

import { BarrasDoPeriodo, montarDias } from "@/components/tenant/barras-do-periodo";
import { FinanceiroChart } from "@/components/tenant/financeiro-chart";
import { Cartao } from "@/components/tenant/inicio/cartao";
import { lerMovimento, MapaMovimento } from "@/components/tenant/relatorios/mapa-movimento";
import { RelatoriosWelcomeExperience } from "@/components/tenant/relatorios-welcome-experience";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { KpiFaixa } from "@/components/ui/kpi-faixa";
import { PageHeader } from "@/components/ui/page-header";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import { vocabDe } from "@/lib/nicho-vocabulario";
import type { ClientesAnalise } from "@/lib/relatorios/barbearia-clientes-analise";
import type { ComparativoTemporal, DeltaMetrica } from "@/lib/relatorios/barbearia-comparativo-shared";
import type { PlanosAnalise, ProdutosAnalise } from "@/lib/relatorios/barbearia-produtos-planos-analise";
import { shouldShowRelatoriosWelcome, type RelatoriosWelcomeProgress } from "@/lib/relatorios-welcome-config";
import { resolveTenantHref } from "@/lib/tenant-href";
import { CalendarCheck, Crown, FileDown, Flame, Package, Receipt, Scissors, Star, UserPlus, UserX, Wallet } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

type Dados = {
  unidadeTemHistorico: boolean;
  dataCriacaoUnidade: string | null;
  metricas: {
    totalAgendamentos: number;
    compareceu: number;
    cancelados: number;
    faltou: number;
    absenteismo: string;
    receitaTotal: number;
    ticketMedio: number;
    novosClientes: number;
    totalClientes: number;
    totalAvaliacoes: number;
    notaMedia: string | null;
  };
  /** Seis meses até hoje (AAAA-MM). */
  evolucaoMensal: Array<{ mes: string; receita: number }>;
  receitaPorDia: Record<string, number>;
  movimento: Record<string, number>;
  statusDistribuicao: Array<{ nome: string; valor: number }>;
  servicosRanking: Array<{ nome: string; total: number; receita: number }>;
  produtividadeProfissionais: Array<{ nome: string; atendimentos: number; receita: number }>;
  clientesAnalise: ClientesAnalise;
  produtosAnalise: ProdutosAnalise;
  planosAnalise: PlanosAnalise;
  comparativo: ComparativoTemporal;
};

type Aba = "dinheiro" | "movimento" | "equipe" | "clientes";
type Periodo = "mes" | "passado" | "trimestre" | "datas";

const PERIODOS: { id: Periodo; nome: string }[] = [
  { id: "mes", nome: "Este mês" },
  { id: "passado", nome: "Mês passado" },
  { id: "trimestre", nome: "3 meses" },
  { id: "datas", nome: "Escolher datas" },
];
const MES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const COR_STATUS: Record<string, string> = {
  Compareceu: "var(--accent)",
  Confirmado: "var(--dado)",
  Aguardando: "var(--pop)",
  Faltou: "var(--agenda-status-faltou)",
  Cancelado: "color-mix(in srgb, var(--foreground) 22%, var(--surface))",
};

const semCentavos = (v: number) => formatarMoeda(Math.round(v)).replace(/,\d{2}$/, "");
const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);
const dataCurta = (d: string) => (d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : d);

function intervalo(periodo: Periodo, hoje: string, datas: { de: string; ate: string }) {
  const [ano, mes] = hoje.split("-").map(Number);
  const dia = (d: Date) => d.toISOString().slice(0, 10);
  if (periodo === "passado") return { de: dia(new Date(Date.UTC(ano, mes - 2, 1))), ate: dia(new Date(Date.UTC(ano, mes - 1, 0))) };
  if (periodo === "trimestre") return { de: dia(new Date(Date.UTC(ano, mes - 3, 1))), ate: hoje };
  if (periodo === "datas") return datas;
  return { de: `${hoje.slice(0, 7)}-01`, ate: hoje };
}

/** "12% a mais que antes" */
function comparar(d?: DeltaMetrica) {
  if (!d || d.anterior === 0) return undefined;
  const v = Math.round(Math.abs(d.variacaoPct));
  return v === 0 ? "igual ao período anterior" : `${v}% ${d.positivo ? "acima" : "abaixo"} do período anterior`;
}

/** Linha com barra: nome, valor e o tamanho dele perto do maior. */
function Barra({ nome, apoio, valor, parte, foto }: { nome: string; apoio: string; valor: string; parte: number; foto?: boolean }) {
  return (
    <li>
      <div className="flex items-center gap-3">
        {foto ? <AvatarIniciais nome={nome} /> : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{nome}</span>
          <span className="cartao-apoio block truncate text-sm">{apoio}</span>
        </span>
        <span className="shrink-0 text-[19px] tracking-[-0.03em] tabular-nums">{valor}</span>
      </div>
      <span className="mt-2.5 block h-2.5 overflow-hidden rounded-full bg-[var(--trilho)]" aria-hidden>
        <span className="barra-estica block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.max(2, parte * 100)}%` }} />
      </span>
    </li>
  );
}

const Vazio = ({ children }: { children: ReactNode }) => <p className="cartao-apoio my-auto py-12 text-center text-[15px]">{children}</p>;

export function Relatorios({
  tenantSlug,
  basePath,
  abas,
  hoje,
  profissionais,
  negocioNome,
  welcomeProgress,
  nicho,
  semWelcome = false,
}: {
  tenantSlug: string;
  basePath: string;
  abas: ReactNode;
  /** Hoje em Brasília (AAAA-MM-DD). */
  hoje: string;
  profissionais: { id: string; nome: string }[];
  negocioNome: string;
  welcomeProgress: RelatoriosWelcomeProgress;
  nicho: string | null;
  /** Veio do diagnóstico: nunca mostra a jornada de boas-vindas. */
  semWelcome?: boolean;
}) {
  const [aba, setAba] = useState<Aba>("dinheiro");
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [datas, setDatas] = useState({ de: `${hoje.slice(0, 7)}-01`, ate: hoje });
  const [profissionalId, setProfissionalId] = useState("");
  const [dados, setDados] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const { de, ate } = intervalo(periodo, hoje, datas);
  const v = vocabDe(nicho);
  const clientes = v.clientes.toLowerCase();

  const carregar = useCallback(
    async (sinal: AbortSignal) => {
      const p = new URLSearchParams({ dataInicio: de, dataFim: ate });
      if (profissionalId) p.set("profissionalId", profissionalId);
      const r = await fetch(`/api/tenant/relatorios/barbearia?${p}`, { signal: sinal }).catch(() => null);
      if (sinal.aborted) return;
      if (r?.ok) setDados(await r.json());
      else toast.error("Não deu pra carregar. Tente de novo.");
      setCarregando(false);
    },
    [de, ate, profissionalId],
  );
  useEffect(() => {
    if (!de || !ate || de > ate) return;
    const c = new AbortController();
    const t = setTimeout(() => {
      setCarregando(true);
      void carregar(c.signal);
    }, 0);
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [carregar, de, ate]);

  if (dados && !dados.unidadeTemHistorico && !semWelcome) {
    return (
      <>
        <PageHeader title="Financeiro" tabs={abas} />
        <RelatoriosWelcomeExperience negocioNome={negocioNome} progress={welcomeProgress} nicho={nicho} />
      </>
    );
  }

  const impressao = new URLSearchParams({ de, ate, ...(profissionalId ? { profissionalId } : {}) });
  const equipe = profissionais.length > 1;
  const ABAS: { id: Aba; nome: string }[] = [
    { id: "dinheiro", nome: "Dinheiro" },
    { id: "movimento", nome: "Movimento" },
    ...(equipe ? [{ id: "equipe" as const, nome: "Equipe" }] : []),
    { id: "clientes", nome: v.clientes },
  ];

  return (
    <>
      <PageHeader
        title="Financeiro"
        actions={
          <a href={resolveTenantHref(basePath, `/relatorios/print?${impressao}`)} target="_blank" rel="noopener noreferrer" className="topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium">
            <FileDown className="size-4" aria-hidden />
            Baixar em PDF
          </a>
        }
        tabs={
          <div className="flex flex-wrap items-center justify-between gap-3">
            {abas}
            <div role="group" aria-label="Período" className="painel-abas flex overflow-x-auto [scrollbar-width:none]">
              {PERIODOS.map((p) => (
                <button key={p.id} type="button" aria-pressed={periodo === p.id} onClick={() => setPeriodo(p.id)} className="painel-aba whitespace-nowrap">
                  {p.nome}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-3">
        <div role="tablist" aria-label="Assunto" className="flex max-w-full gap-2 overflow-x-auto [scrollbar-width:none]">
          {ABAS.map((a) => (
            <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} aria-pressed={aba === a.id} onClick={() => setAba(a.id)} className="escolha assunto shrink-0">
              {a.nome}
            </button>
          ))}
        </div>
        {equipe ? (
          <select aria-label="Profissional" value={profissionalId} onChange={(e) => setProfissionalId(e.target.value)} className="topo-pilula seletor min-h-11 cursor-pointer text-[15px] max-sm:w-full sm:ml-auto">
            <option value="">Equipe toda</option>
            {profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        ) : null}
      </div>
      {periodo === "datas" ? (
        <div className="config-corpo mb-4 ml-auto grid max-w-md grid-cols-2 gap-2">
          {(["de", "ate"] as const).map((k) => (
            <label key={k} className="rounded-[22px] bg-surface p-3 text-center text-sm text-aco">
              {k === "de" ? "De" : "Até"}
              <input type="date" value={datas[k]} max={hoje} onChange={(e) => setDatas((d) => ({ ...d, [k]: e.target.value }))} className={cn(PANEL_INPUT_CLASS, "mt-1.5 !py-2 text-center")} />
            </label>
          ))}
        </div>
      ) : null}

      {!dados ? (
        <div className="grid animate-pulse gap-4" aria-busy="true" aria-label="Carregando">
          <div className="cartao h-72" />
          <div className="cartao h-36" />
        </div>
      ) : shouldShowRelatoriosWelcome(dados.metricas) ? (
        <div className="cartao px-6 py-16 text-center">
          <p className="text-2xl tracking-[-0.035em]">Nada aconteceu nesse período</p>
          {dados.dataCriacaoUnidade ? (
            <button
              type="button"
              className="btn-tinta mt-6"
              onClick={() => {
                setDatas({ de: dados.dataCriacaoUnidade!, ate: hoje });
                setPeriodo("datas");
              }}
            >
              Ver desde o começo
            </button>
          ) : null}
        </div>
      ) : (
        <div className={cn("grid gap-4 transition-opacity", carregando && "opacity-60")}>
          {aba === "dinheiro" ? <Dinheiro d={dados} de={de} ate={ate} hoje={hoje} clientes={clientes} /> : null}
          {aba === "movimento" ? <Movimento d={dados} /> : null}
          {aba === "equipe" ? <Equipe d={dados} /> : null}
          {aba === "clientes" ? <Clientes d={dados} rotulo={clientes} link={(id) => resolveTenantHref(basePath, `/clientes/${id}`)} /> : null}
        </div>
      )}
    </>
  );
}

function Dinheiro({ d, de, ate, hoje, clientes }: { d: Dados; de: string; ate: string; hoje: string; clientes: string }) {
  const { metricas: m, comparativo } = d;
  const deltas = comparativo.valido ? comparativo.deltas : undefined;
  const servicos = [...d.servicosRanking].sort((a, b) => b.receita - a.receita);
  const maior = servicos[0]?.receita || 1;
  const extras = [
    { nome: "Produtos", valor: d.produtosAnalise.receitaProdutos, apoio: `${d.produtosAnalise.totalVendas} ${d.produtosAnalise.totalVendas === 1 ? "venda" : "vendas"}`, Icone: Package, itens: d.produtosAnalise.topProdutos.map((p) => ({ nome: p.nome, apoio: `${p.quantidade}x`, valor: p.receita })) },
    { nome: "Clube", valor: d.planosAnalise.receitaPlanos, apoio: `${d.planosAnalise.totalAssinaturasAtivas} ${d.planosAnalise.totalAssinaturasAtivas === 1 ? "assinante" : "assinantes"}`, Icone: Crown, itens: d.planosAnalise.topPlanos.map((p) => ({ nome: p.nome, apoio: `${p.assinantes} ${p.assinantes === 1 ? "assinante" : "assinantes"}`, valor: p.receita })) },
  ];
  return (
    <>
      <section data-tom="noite" className="cartao p-6 [--barra:var(--dado)] sm:p-8" aria-label="Entrou no período">
        <p className="cartao-apoio text-center text-[15px]">Entrou</p>
        <p className="mt-2 text-center text-[clamp(2.75rem,2rem+3.4vw,5rem)] leading-none tracking-[-0.06em] tabular-nums">{semCentavos(m.receitaTotal)}</p>
        {comparar(deltas?.receita) ? <p className="cartao-apoio mt-4 text-center text-[15px]">{comparar(deltas?.receita)}</p> : null}
        <BarrasDoPeriodo className="mt-8" altura={130} hoje={hoje} dias={montarDias(de, ate, d.receitaPorDia)} />
      </section>
      <KpiFaixa
        itens={[
          { rotulo: "Atendimentos", valor: m.compareceu.toLocaleString("pt-BR"), apoio: comparar(deltas?.atendimentos), icone: <CalendarCheck /> },
          { rotulo: "Por atendimento", valor: formatarMoeda(m.ticketMedio), icone: <Receipt /> },
          { rotulo: "Faltas", valor: `${m.absenteismo.replace(".", ",")}%`, apoio: `${m.faltou} de ${m.totalAgendamentos} horários`, icone: <UserX /> },
          { rotulo: `Novos ${clientes}`, valor: m.novosClientes.toLocaleString("pt-BR"), icone: <UserPlus /> },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao icone={Scissors} titulo="O que mais trouxe dinheiro">
          {servicos.length === 0 ? <Vazio>Nenhum serviço no período</Vazio> : null}
          <ul className="mt-6 grid gap-5">
            {servicos.slice(0, 6).map((s) => (
              <Barra key={s.nome} nome={s.nome} apoio={`${s.total} ${s.total === 1 ? "vez" : "vezes"}, ${pct(s.receita, m.receitaTotal)}% do total`} valor={semCentavos(s.receita)} parte={s.receita / maior} />
            ))}
          </ul>
        </Cartao>
        <div className="grid content-start gap-4">
          <FinanceiroChart dados={d.evolucaoMensal.map((x) => ({ mes: MES[Number(x.mes.slice(5)) - 1], receita: x.receita, despesa: 0 }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            {extras.map((e) => (
              <Cartao key={e.nome} icone={e.Icone} titulo={e.nome}>
                <p className="mt-5 text-center">
                  <span className="block text-[32px] leading-none tracking-[-0.045em] tabular-nums">{semCentavos(e.valor)}</span>
                  <span className="cartao-apoio mt-2 block text-sm">{e.apoio}</span>
                </p>
                {e.itens.length > 0 ? (
                  <ul className="mt-5 grid gap-2 border-t border-border pt-4 text-[15px]">
                    {e.itens.slice(0, 3).map((i) => (
                      <li key={i.nome} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">{i.nome}</span>
                        <span className="cartao-apoio shrink-0 tabular-nums">{semCentavos(i.valor)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Cartao>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function Movimento({ d }: { d: Dados }) {
  const lido = lerMovimento(d.movimento);
  const total = d.statusDistribuicao.reduce((t, s) => t + s.valor, 0);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Cartao icone={Flame} titulo="Quando enche">
        {lido ? (
          <div className="mt-5">
            <MapaMovimento movimento={d.movimento} />
          </div>
        ) : (
          <Vazio>Ninguém atendido no período</Vazio>
        )}
      </Cartao>
      <div className="grid gap-4">
        {lido ? (
          <section data-tom="noite" className="cartao p-7 text-center">
            <p className="cartao-apoio text-[15px]">Horário mais cheio</p>
            <p className="mt-2 text-balance text-[30px] leading-tight tracking-[-0.045em] first-letter:uppercase">{lido.pico}</p>
            {lido.fraco ? (
              <p className="cartao-apoio mt-4 text-[15px]">
                O dia mais forte é {lido.cheio}. O mais fraco é {lido.fraco}: bom dia pra uma promoção.
              </p>
            ) : null}
          </section>
        ) : null}
        <Cartao icone={CalendarCheck} titulo="O que virou cada horário">
          <span className="mt-6 flex h-10 gap-1 overflow-hidden rounded-full" aria-hidden>
            {d.statusDistribuicao.map((s) => (
              <span key={s.nome} style={{ flexGrow: s.valor, background: COR_STATUS[s.nome] }} />
            ))}
          </span>
          <ul className="mt-6 grid gap-3 text-[15px]">
            {d.statusDistribuicao.map((s) => (
              <li key={s.nome} className="flex items-center gap-3">
                <span className="size-3 rounded-full" style={{ background: COR_STATUS[s.nome] }} aria-hidden />
                <span className="flex-1">{s.nome}</span>
                <span className="tabular-nums">{s.valor}</span>
                <span className="cartao-apoio w-10 text-right text-sm tabular-nums">{pct(s.valor, total)}%</span>
              </li>
            ))}
          </ul>
        </Cartao>
      </div>
    </div>
  );
}

function Equipe({ d }: { d: Dados }) {
  const lista = [...d.produtividadeProfissionais].sort((a, b) => b.receita - a.receita);
  const total = lista.reduce((t, p) => t + p.receita, 0);
  if (lista.length === 0) return <section className="cartao p-6"><Vazio>Ninguém atendeu no período</Vazio></section>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {lista.map((p, i) => (
        <section key={p.nome} data-tom={i === 0 && lista.length > 1 ? "noite" : undefined} className="cartao p-7 text-center">
          <AvatarIniciais nome={p.nome} className="iniciais-grande mx-auto !size-16 !text-xl" />
          <h3 className="mt-3 truncate text-[17px] font-medium tracking-[-0.015em]">{p.nome}</h3>
          <p className="mt-5 text-[40px] leading-none tracking-[-0.055em] tabular-nums">{semCentavos(p.receita)}</p>
          <p className="cartao-apoio mt-2.5 text-[15px]">{pct(p.receita, total)}% do que a equipe fez</p>
          <dl className="mt-6 grid grid-cols-2 gap-2">
            {[
              ["Atendimentos", String(p.atendimentos)],
              ["Por atendimento", p.atendimentos ? formatarMoeda(p.receita / p.atendimentos) : "–"],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex flex-col-reverse rounded-[20px] bg-[var(--trilho)] px-2 py-4">
                <dt className="cartao-apoio mt-1 text-sm">{rotulo}</dt>
                <dd className="text-xl tracking-[-0.03em] tabular-nums">{valor}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function Clientes({ d, rotulo, link }: { d: Dados; rotulo: string; link: (id: string) => string }) {
  const { resumo, topGasto, topFrequencia, sumidos, sumidosOcultos } = d.clientesAnalise;
  const base = [
    { nome: "Voltaram", valor: resumo.clientesRecorrentes, cor: "var(--accent)" },
    { nome: "Novos", valor: resumo.clientesNovosNoPeriodo, cor: "var(--pop)" },
    { nome: "Sumindo", valor: resumo.clientesEmRisco, cor: "var(--dado)" },
    { nome: "Sumiram", valor: resumo.clientesPerdidos, cor: "color-mix(in srgb, var(--foreground) 22%, var(--surface))" },
  ];
  const listas = [
    { titulo: "Quem mais gastou", Icone: Wallet, itens: topGasto.map((c) => ({ id: c.id, nome: c.nome, apoio: `${c.totalVisitas} ${c.totalVisitas === 1 ? "visita" : "visitas"}`, valor: semCentavos(c.totalGasto) })) },
    { titulo: "Quem mais veio", Icone: Flame, itens: topFrequencia.map((c) => ({ id: c.id, nome: c.nome, apoio: c.frequenciaMediaDias === 1 ? "quase todo dia" : c.frequenciaMediaDias ? `a cada ${c.frequenciaMediaDias} dias` : `última em ${dataCurta(c.ultimaVisita)}`, valor: `${c.totalVisitas}x` })) },
    { titulo: `Quem sumiu${sumidosOcultos ? ` (${sumidos.length + sumidosOcultos})` : ""}`, Icone: UserX, itens: sumidos.map((c) => ({ id: c.id, nome: c.nome, apoio: `já gastou ${semCentavos(c.totalGastoHistorico)}`, valor: `${c.diasSemVisitar} dias` })) },
  ];
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section data-tom="noite" className="cartao grid content-center p-7 text-center">
          <p className="cartao-apoio text-[15px]">Passaram por aqui</p>
          <p className="mt-2 text-[64px] leading-none tracking-[-0.06em] tabular-nums">{resumo.clientesAtendidosNoPeriodo}</p>
          <p className="cartao-apoio mt-3 text-[15px]">
            de {d.metricas.totalClientes} {rotulo} no cadastro
          </p>
        </section>
        <section className="cartao p-6 sm:p-7" aria-label={`Como estão os ${rotulo}`}>
          <div className="flex h-full min-h-44 items-stretch gap-2" >
            {base.map((b) => (
              <div key={b.nome} className="flex min-w-[4.5rem] basis-0 flex-col justify-end gap-3" style={{ flexGrow: Math.max(1, b.valor) }}>
                <p>
                  <span className="block text-[28px] leading-none tracking-[-0.045em] tabular-nums">{b.valor}</span>
                  <span className="cartao-apoio mt-1.5 block text-[15px]">{b.nome}</span>
                </p>
                <span className="block h-16 rounded-[18px]" style={{ background: b.cor }} aria-hidden />
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {listas.map(({ titulo, Icone, itens }) => (
          <Cartao key={titulo} icone={Icone} titulo={titulo}>
            {itens.length === 0 ? <Vazio>Ninguém por aqui</Vazio> : null}
            <ul className="mt-4">
              {itens.slice(0, 7).map((c) => (
                <li key={c.id}>
                  <Link href={link(c.id)} className="linha-folha -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2.5">
                    <AvatarIniciais nome={c.nome} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{c.nome}</span>
                      <span className="cartao-apoio block truncate text-sm">{c.apoio}</span>
                    </span>
                    <span className="shrink-0 text-[15px] tabular-nums">{c.valor}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Cartao>
        ))}
      </div>
      {d.metricas.notaMedia ? (
        <section className="cartao flex flex-wrap items-center justify-center gap-x-3 gap-y-1 p-6 text-center">
          <Star className="size-5" strokeWidth={0} fill="var(--pop)" aria-hidden />
          <p className="text-[17px]">
            Nota {d.metricas.notaMedia.replace(".", ",")} em {d.metricas.totalAvaliacoes} {d.metricas.totalAvaliacoes === 1 ? "avaliação" : "avaliações"} no período
          </p>
        </section>
      ) : null}
    </>
  );
}
