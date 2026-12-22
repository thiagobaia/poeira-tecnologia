import { Download } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FunilBarras } from "@/components/afiliados/painel/funil";
import { GraficoDiario } from "@/components/afiliados/painel/grafico-diario";
import { CabecaPagina } from "@/components/afiliados/painel/cabeca";
import {
  AGRUPAMENTOS,
  afiliadoDaSessao,
  desempenhoPorGrupo,
  funilDoPeriodo,
  periodoDaUrl,
  serieDiaria,
  type Agrupamento,
  type LinhaCampanha,
} from "@/lib/afiliados/painel";
import { formatarMoeda } from "@/lib/format";

const BASE = "/afiliados/painel/campanhas";
const PERIODOS = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "7", rotulo: "7 dias" },
  { id: "30", rotulo: "30 dias" },
  { id: "mes", rotulo: "Este mês" },
] as const;

type Busca = { p?: string; de?: string; ate?: string; por?: string };

function taxa(parte: number, todo: number) {
  if (todo <= 0) return "—";
  return `${((parte / todo) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function qs(b: Record<string, string | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(b)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export default async function CampanhasAfiliado({ searchParams }: { searchParams: Promise<Busca> }) {
  const dados = await afiliadoDaSessao();
  if (!dados) redirect("/login");
  const { afiliado } = dados;
  const busca = await searchParams;
  const periodo = periodoDaUrl(busca);
  const por: Agrupamento = AGRUPAMENTOS.some((a) => a.id === busca.por) ? (busca.por as Agrupamento) : "sub";
  const grupo = AGRUPAMENTOS.find((a) => a.id === por)!;
  const filtroPeriodo = periodo.id === "custom" ? { p: "custom", de: periodo.deYmd, ate: periodo.ateYmd } : { p: periodo.id };

  const [linhas, funil, serie] = await Promise.all([
    desempenhoPorGrupo(afiliado.id, periodo.de, periodo.ate, por),
    funilDoPeriodo(afiliado.id, periodo.de, periodo.ate),
    serieDiaria(afiliado.id, periodo.de, periodo.ate),
  ]);
  const total = linhas.reduce<LinhaCampanha>(
    (t, l) => ({
      chave: null,
      cliques: t.cliques + l.cliques,
      cadastros: t.cadastros + l.cadastros,
      emTeste: t.emTeste + l.emTeste,
      pagantes: t.pagantes + l.pagantes,
      cancelados: t.cancelados + l.cancelados,
      vencidos: t.vencidos + l.vencidos,
      comissao: t.comissao + l.comissao,
    }),
    { chave: null, cliques: 0, cadastros: 0, emTeste: 0, pagantes: 0, cancelados: 0, vencidos: 0, comissao: 0 },
  );
  const melhor = linhas.find((l) => l.chave && l.pagantes > 0);

  return (
    <>
      <CabecaPagina secao="Afiliados" titulo="Campanhas" subtitulo={`Qual anúncio vira cliente pagante. ${periodo.rotulo}.`}>
        <nav className="cx-segmentos" aria-label="Período">
          {PERIODOS.map((p) => (
            <Link key={p.id} href={`${BASE}${qs({ p: p.id, por: por === "sub" ? undefined : por })}`} className="cx-segmento" aria-current={periodo.id === p.id ? "true" : undefined} scroll={false}>
              {p.rotulo}
            </Link>
          ))}
        </nav>
      </CabecaPagina>

      <form className="af-periodo-custom entra" action={BASE} method="get" aria-label="Período personalizado">
        <input type="hidden" name="p" value="custom" />
        {por !== "sub" ? <input type="hidden" name="por" value={por} /> : null}
        <label className="cx-campo">
          <span className="cx-campo-rotulo">De</span>
          <input className="cx-input" type="date" name="de" defaultValue={periodo.deYmd} max={periodo.ateYmd} required />
        </label>
        <label className="cx-campo">
          <span className="cx-campo-rotulo">Até</span>
          <input className="cx-input" type="date" name="ate" defaultValue={periodo.ateYmd} required />
        </label>
        <button type="submit" className={`cx-botao ${periodo.id === "custom" ? "cx-botao--azul" : "cx-botao--branco"}`}>
          Personalizado
        </button>
      </form>

      <div className="cx-g12">
        <section className="af-span-8 cx-bloco cx-card entra" aria-labelledby="af-dia">
          <h2 className="cx-so-leitor" id="af-dia">
            Cliques e cadastros por dia
          </h2>
          <GraficoDiario pontos={serie.map((p) => ({ dia: p.dia, rotulo: p.rotulo, cliques: p.cliques, cadastros: p.cadastros }))} />
        </section>
        <section className="af-span-4 cx-bloco cx-card entra" aria-labelledby="af-funil-p">
          <div>
            <h2 className="cx-card-titulo" id="af-funil-p">
              Funil do período
            </h2>
            <p className="cx-card-sub">Dos cadastros do período, quantos pagam hoje.</p>
          </div>
          <FunilBarras funil={funil} />
          {melhor ? (
            <p className="cx-dica">
              Melhor em pagantes: <span className="af-tag">{melhor.chave}</span>
            </p>
          ) : null}
        </section>
      </div>

      <section className="cx-secao entra" aria-labelledby="af-tabela">
        <div className="af-tabela-topo">
          <div className="cx-secao-cabeca">
            <h2 className="cx-card-titulo" id="af-tabela">
              Por {grupo.rotulo === "Sub" ? "campanha" : grupo.rotulo}
            </h2>
            <p className="cx-card-sub">Cadastros do período e o que já geraram. Comissão até hoje.</p>
          </div>
          <div className="af-tabela-acoes">
            <nav className="cx-segmentos" aria-label="Agrupar por">
              {AGRUPAMENTOS.map((a) => (
                <Link key={a.id} href={`${BASE}${qs({ ...filtroPeriodo, por: a.id === "sub" ? undefined : a.id })}`} className="cx-segmento" aria-current={por === a.id ? "true" : undefined} scroll={false}>
                  {a.rotulo}
                </Link>
              ))}
            </nav>
            <a className="cx-botao cx-botao--branco" href={`/api/afiliados/campanhas/csv${qs({ ...filtroPeriodo, por })}`} download>
              <Download size={17} aria-hidden="true" /> CSV
            </a>
          </div>
        </div>

        {linhas.length === 0 ? (
          <div className="cx-card af-vazio">
            <p className="cx-vazio">
              Nenhum clique nem cadastro neste período. Gere um link com sub em <Link href="/afiliados/painel/links">Links</Link> para ver cada anúncio separado aqui.
            </p>
          </div>
        ) : (
          <div className="cx-tabela-caixa af-tabela-caixa">
            <table className="af-tabela">
              <caption className="cx-so-leitor">Desempenho por {grupo.coluna}</caption>
              <thead>
                <tr>
                  <th scope="col">{grupo.coluna}</th>
                  <th scope="col">Cliques</th>
                  <th scope="col">Cadastros</th>
                  <th scope="col">Em teste</th>
                  <th scope="col">Pagantes</th>
                  <th scope="col">Cancelados</th>
                  <th scope="col" title="Cadastros ÷ cliques">Clique → cadastro</th>
                  <th scope="col" title="Pagantes ÷ cadastros">Cadastro → pagante</th>
                  <th scope="col">Comissão gerada</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.chave ?? "sem"}>
                    <th scope="row">{l.chave ? <span className="af-tag">{l.chave}</span> : <span className="af-sem">Sem {grupo.rotulo === "Página" ? "página" : "sub"}</span>}</th>
                    <td>{l.cliques.toLocaleString("pt-BR")}</td>
                    <td>{l.cadastros.toLocaleString("pt-BR")}</td>
                    <td>{l.emTeste + l.vencidos > 0 ? `${l.emTeste}${l.vencidos ? ` +${l.vencidos} venc.` : ""}` : "0"}</td>
                    <td className="af-forte">{l.pagantes}</td>
                    <td>{l.cancelados}</td>
                    <td>{taxa(l.cadastros, l.cliques)}</td>
                    <td>{taxa(l.pagantes, l.cadastros)}</td>
                    <td className="af-forte">{formatarMoeda(l.comissao)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td>{total.cliques.toLocaleString("pt-BR")}</td>
                  <td>{total.cadastros.toLocaleString("pt-BR")}</td>
                  <td>{total.emTeste + total.vencidos}</td>
                  <td>{total.pagantes}</td>
                  <td>{total.cancelados}</td>
                  <td>{taxa(total.cadastros, total.cliques)}</td>
                  <td>{taxa(total.pagantes, total.cadastros)}</td>
                  <td>{formatarMoeda(total.comissao)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
