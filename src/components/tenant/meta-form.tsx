"use client";

import { criarMeta, editarMeta } from "@/actions/tenant/metas";
import { reaisInteiros } from "@/components/tenant/metas-caixinha";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { cn } from "@/lib/cn";
import {
  FONTES_META,
  modelosDeMeta,
  type FonteMeta,
  type RegraMeta,
  type TipoMeta,
} from "@/lib/metas-modelos";
import { ChartNoAxesColumn, PiggyBank, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

function lerValor(texto: string): number {
  const limpo = texto.replace(/[^\d,]/g, "").replace(",", ".");
  const n = Number(limpo);
  return Number.isFinite(n) ? n : 0;
}

type ServicoMeta = { id: string; nome: string };
type RegraForm = { fonte: FonteMeta; tipo: "PERCENTUAL" | "FIXO"; valorTexto: string; servicoId: string };

const REGRA_PADRAO: RegraForm = { fonte: "LUCRO", tipo: "PERCENTUAL", valorTexto: "10", servicoId: "" };

export function MetaForm({
  tenantSlug,
  ritmoDiario,
  meta,
  lista,
  nicho = null,
  subSegmento = null,
  servicos = [],
}: {
  tenantSlug: string;
  /** Receita média por dia — pra estimar em quantos dias bate a meta. */
  ritmoDiario: number;
  /** Presente = editar essa meta (campos já preenchidos). */
  meta?: {
    id: string;
    nome: string;
    valorTotal: number;
    tipo?: TipoMeta;
    regras?: RegraMeta[];
  };
  /** Volta pra cá ao salvar. */
  lista: string;
  /** Modelos sugeridos do nicho (Cadeira nova, Banheira nova…). */
  nicho?: string | null;
  subSegmento?: string | null;
  /** Pra regra "um serviço específico". */
  servicos?: ServicoMeta[];
}) {
  const router = useRouter();
  const modelos = useMemo(() => modelosDeMeta(nicho, subSegmento), [nicho, subSegmento]);
  // Nenhum formulário abre vazio: nova meta já vem com o 1º modelo do nicho.
  const inicial = meta ? null : modelos[0];
  const [modelo, setModelo] = useState<string | null>(inicial?.id ?? null);
  const [tipo, setTipo] = useState<TipoMeta>(meta?.tipo ?? "CAIXINHA");
  const [nome, setNome] = useState(meta?.nome ?? inicial?.nome ?? "");
  const [valorTexto, setValorTexto] = useState(
    meta ? String(meta.valorTotal).replace(".", ",") : inicial ? String(inicial.valor) : "",
  );
  const [regras, setRegras] = useState<RegraForm[]>(
    meta?.regras?.length
      ? meta.regras.map((r) => ({ fonte: r.fonte, tipo: r.tipo, valorTexto: String(r.valor).replace(".", ","), servicoId: r.servicoId ?? "" }))
      : [REGRA_PADRAO],
  );
  const [clientesTipo, setClientesTipo] = useState<"NOVOS" | "ASSINANTES">("NOVOS");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const valor = lerValor(valorTexto);
  const dias = tipo !== "CLIENTES" && valor > 0 && ritmoDiario > 0 ? Math.ceil(valor / ritmoDiario) : null;

  function escolherTipo(t: TipoMeta) {
    setTipo(t);
    if (meta) return;
    // Cada tipo já abre com um valor que faz sentido.
    if (t === "FATURAMENTO") {
      const mensal = ritmoDiario > 0 ? Math.round((ritmoDiario * 30 * 1.1) / 100) * 100 : 5000;
      setNome(`Faturar ${reaisInteiros(mensal)} no mês`);
      setValorTexto(String(mensal));
      setModelo(null);
    } else if (t === "CLIENTES") {
      setNome("10 clientes novos no mês");
      setValorTexto("10");
      setModelo(null);
    } else if (inicial) {
      setNome(inicial.nome);
      setValorTexto(String(inicial.valor));
      setModelo(inicial.id);
    }
  }

  function mudarRegra(i: number, campo: Partial<RegraForm>) {
    setRegras((a) => a.map((r, j) => (j === i ? { ...r, ...campo } : r)));
  }

  function enviar() {
    setErro(null);
    start(async () => {
      const entrada = {
        nome,
        valorTotal: valor,
        tipo,
        modelo,
        clientesTipo: tipo === "CLIENTES" ? clientesTipo : null,
        regras:
          tipo === "CAIXINHA"
            ? regras
                .map((r) => ({
                  fonte: r.fonte,
                  tipo: r.fonte === "SEMANAL" ? ("FIXO" as const) : r.tipo,
                  valor: lerValor(r.valorTexto),
                  servicoId: r.fonte === "SERVICO" ? r.servicoId || null : null,
                }))
                .filter((r) => r.valor > 0 && (r.fonte !== "SERVICO" || r.servicoId))
            : [],
      };
      const r = meta
        ? await editarMeta(tenantSlug, meta.id, entrada)
        : await criarMeta(tenantSlug, entrada);
      if (!r.success) {
        setErro(r.fieldErrors?.nome ?? r.fieldErrors?.valorTotal ?? r.message);
        return;
      }
      toast.success(meta ? "Meta salva" : "Meta criada");
      router.push(lista);
      router.refresh();
    });
  }

  const fontes = FONTES_META.filter((f) => f.id !== "SERVICO" || servicos.length > 0);
  const semanal = regras.filter((r) => r.fonte === "SEMANAL").reduce((t, r) => t + lerValor(r.valorTexto), 0);
  const semanas = tipo === "CAIXINHA" && semanal > 0 && semanal === regras.reduce((t, r) => t + lerValor(r.valorTexto), 0) && valor > 0 ? Math.ceil(valor / semanal) : null;
  const resumoRegras = regras
    .filter((r) => lerValor(r.valorTexto) > 0)
    .map((r) => {
      const f = FONTES_META.find((x) => x.id === r.fonte);
      return r.tipo === "PERCENTUAL" && r.fonte !== "SEMANAL" ? `${r.valorTexto}% · ${f?.rotulo}` : `R$ ${r.valorTexto} · ${f?.rotulo}`;
    });

  return (
    <form
      data-meta-form
      className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <div className="grid gap-4">
        <section className="cartao p-6 sm:p-8">
          <h2 className="text-[17px] font-medium tracking-[-0.015em]">O que você quer?</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-3" role="group" aria-label="Tipo de meta">
            {(
              [
                ["CAIXINHA", "Juntar dinheiro", PiggyBank],
                ["FATURAMENTO", "Faturar no mês", ChartNoAxesColumn],
                ["CLIENTES", "Trazer clientes", Users],
              ] as const
            ).map(([id, rotulo, Icone]) => (
              <button key={id} type="button" aria-pressed={tipo === id} onClick={() => escolherTipo(id)} className="escolha-bloco">
                <Icone className="size-5" strokeWidth={1.6} aria-hidden />
                {rotulo}
              </button>
            ))}
          </div>

          {tipo === "CAIXINHA" && !meta ? (
            <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Modelos">
              {modelos.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-modelo-meta
                  aria-pressed={modelo === m.id}
                  onClick={() => {
                    setModelo(m.id);
                    setNome(m.nome);
                    setValorTexto(String(m.valor));
                  }}
                  className="escolha"
                >
                  {m.nome}
                </button>
              ))}
            </div>
          ) : null}
          {tipo === "CLIENTES" ? (
            <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Que clientes">
              <button type="button" aria-pressed={clientesTipo === "NOVOS"} onClick={() => setClientesTipo("NOVOS")} className="escolha">
                Novos no mês
              </button>
              <button type="button" aria-pressed={clientesTipo === "ASSINANTES"} onClick={() => setClientesTipo("ASSINANTES")} className="escolha">
                Assinantes do clube
              </button>
            </div>
          ) : null}

          <div className="mt-6 grid gap-5 sm:grid-cols-[minmax(0,1fr)_220px]">
            <label className="block" htmlFor="meta-nome">
              <span className="mb-2 block text-[15px] text-aco">{tipo === "CAIXINHA" ? "Pra que é essa meta?" : "Nome da meta"}</span>
              <input
                id="meta-nome"
                className={PANEL_INPUT_CLASS}
                placeholder="Ex: cadeira nova, máquina de corte, reforma"
                maxLength={60}
                value={nome}
                onChange={(e) => {
                  setNome(e.target.value);
                  setModelo(null);
                }}
              />
            </label>
            <label className="block" htmlFor="meta-valor">
              <span className="mb-2 block text-[15px] text-aco">
                {tipo === "CAIXINHA" ? "Quanto custa?" : tipo === "FATURAMENTO" ? "Quanto no mês?" : "Quantos clientes?"}
              </span>
              <span className="relative block">
                {tipo !== "CLIENTES" ? <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] text-aco">R$</span> : null}
                <input
                  id="meta-valor"
                  className={cn(PANEL_INPUT_CLASS, "tabular-nums", tipo !== "CLIENTES" && "!pl-11")}
                  inputMode="decimal"
                  placeholder="2.500"
                  value={valorTexto}
                  onChange={(e) => setValorTexto(e.target.value)}
                />
              </span>
            </label>
          </div>
        </section>

        {tipo === "CAIXINHA" ? (
          <section className="cartao p-6 sm:p-8" aria-label="De onde sai o dinheiro">
            <h2 className="text-[17px] font-medium tracking-[-0.015em]">De onde sai o dinheiro?</h2>
            <div className="mt-4 grid gap-4">
              {regras.map((r, i) => (
                <div key={i} className={cn("grid gap-3", i > 0 && "border-t border-border pt-4")}>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Fonte">
                    {fontes.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        aria-pressed={r.fonte === f.id}
                        onClick={() => mudarRegra(i, { fonte: f.id, tipo: f.id === "SEMANAL" ? "FIXO" : r.tipo })}
                        className="escolha"
                      >
                        {f.rotulo}
                      </button>
                    ))}
                  </div>
                  {r.fonte === "SERVICO" ? (
                    <select aria-label="Qual serviço" value={r.servicoId} onChange={(e) => mudarRegra(i, { servicoId: e.target.value })} className={PANEL_INPUT_CLASS}>
                      <option value="">Escolha o serviço</option>
                      {servicos.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nome}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3">
                    {r.fonte !== "SEMANAL" ? (
                      <div className="painel-abas" role="group" aria-label="Regra">
                        {(["PERCENTUAL", "FIXO"] as const).map((t) => (
                          <button key={t} type="button" aria-pressed={r.tipo === t} onClick={() => mudarRegra(i, { tipo: t })} className="painel-aba">
                            {t === "PERCENTUAL" ? "%" : "R$"}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <span className="w-28">
                      <input
                        aria-label="Quanto"
                        inputMode="decimal"
                        value={r.valorTexto}
                        onChange={(e) => mudarRegra(i, { valorTexto: e.target.value })}
                        className={cn(PANEL_INPUT_CLASS, "text-center tabular-nums")}
                      />
                    </span>
                    <span className="text-[15px] text-aco">
                      {r.tipo === "PERCENTUAL" && r.fonte !== "SEMANAL" ? "% do que entrar" : FONTES_META.find((f) => f.id === r.fonte)?.fixo}
                    </span>
                    {regras.length > 1 ? (
                      <button type="button" aria-label="Tirar regra" onClick={() => setRegras((a) => a.filter((_, j) => j !== i))} className="cartao-seta ml-auto grid size-10 place-items-center rounded-full">
                        <X className="size-4" aria-hidden />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setRegras((a) => [...a, { fonte: "PRODUTOS", tipo: "PERCENTUAL", valorTexto: "10", servicoId: "" }])}
                className="btn-suave justify-self-start"
              >
                Somar outra fonte
              </button>
            </div>
          </section>
        ) : null}
      </div>

      <aside data-tom="noite" className="cartao p-7 text-center lg:sticky lg:top-24">
        <p className="cartao-apoio truncate text-[15px]">{nome || "Sua meta"}</p>
        <p className="mt-4 truncate text-[44px] leading-none tracking-[-0.05em] tabular-nums">{tipo === "CLIENTES" ? Math.round(valor) : reaisInteiros(valor)}</p>
        <p className="cartao-apoio mx-auto mt-4 max-w-[260px] text-balance text-[15px]" aria-live="polite">
          {semanas !== null
            ? `Você chega lá em ${semanas} ${semanas === 1 ? "semana" : "semanas"}`
            : tipo === "FATURAMENTO" && dias !== null
              ? `No seu ritmo de hoje, isso leva ${dias} ${dias === 1 ? "dia" : "dias"}`
              : tipo === "CAIXINHA"
                ? "Toda semana o sistema diz quanto separar. O dinheiro fica com você."
                : "O sistema conta sozinho, conforme os atendimentos entram."}
        </p>
        {tipo === "CAIXINHA" && resumoRegras.length > 0 ? (
          <ul className="mt-6 grid gap-2 border-t border-white/10 pt-5 text-[15px]">
            {resumoRegras.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        ) : null}
        <button type="submit" disabled={pendente || nome.trim().length < 2 || valor <= 0} className="btn-pop mt-7 w-full justify-center disabled:opacity-50">
          {pendente ? "Salvando…" : meta ? "Salvar" : "Criar meta"}
        </button>
        {erro ? (
          <p role="alert" className="mt-3 text-sm">
            {erro}
          </p>
        ) : null}
      </aside>
    </form>
  );
}
