"use client";

import { montarDias } from "@/components/tenant/barras-do-periodo";
import { lerMovimento } from "@/components/tenant/relatorios/mapa-movimento";
import { formatarMoeda } from "@/lib/format";
import { vocabDe } from "@/lib/nicho-vocabulario";
import type { Relatorio } from "@/lib/relatorios/barbearia-relatorio";
import { useEffect, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import "./relatorio-pdf.css";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = [
  { id: 1, nome: "seg" },
  { id: 2, nome: "ter" },
  { id: 3, nome: "qua" },
  { id: 4, nome: "qui" },
  { id: 5, nome: "sex" },
  { id: 6, nome: "sáb" },
  { id: 0, nome: "dom" },
];
const COR_STATUS: Record<string, string> = {
  Compareceu: "var(--p-forte)",
  Confirmado: "var(--p-dado)",
  Aguardando: "var(--p-pop)",
  Faltou: "#d9583f",
  Cancelado: "#c3c9cd",
};

const reais = (v: number) => formatarMoeda(Math.round(v)).replace(/,\d{2}$/, "");
const inteiro = (v: number) => v.toLocaleString("pt-BR");
const pct = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);
const plural = (n: number, um: string, varios: string) => `${inteiro(n)} ${n === 1 ? um : varios}`;
const dataBR = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
};

function periodoPorExtenso(de: string, ate: string) {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  const dia = (d: number) => (d === 1 ? "1º" : String(d));
  if (de === ate) return `${dia(d1)} de ${MESES[m1 - 1]} de ${a1}`;
  if (a1 === a2 && m1 === m2) return `${dia(d1)} a ${dia(d2)} de ${MESES[m1 - 1]} de ${a1}`;
  return `${dia(d1)} de ${MESES[m1 - 1]}${a1 === a2 ? "" : ` de ${a1}`} a ${dia(d2)} de ${MESES[m2 - 1]} de ${a2}`;
}

/** Corta a lista no que cabe na folha e soma o resto numa linha só. */
function cortar<T>(itens: T[], max: number) {
  return itens.length <= max ? { visiveis: itens, resto: [] as T[] } : { visiveis: itens.slice(0, max - 1), resto: itens.slice(max - 1) };
}

function Folha({ titulo, rodape, pagina, paginas, children }: { titulo?: string; rodape: string; pagina: number; paginas: number; children: ReactNode }) {
  return (
    <section className="folha">
      {titulo ? <h2 className="folha-titulo">{titulo}</h2> : null}
      <div className="folha-corpo">{children}</div>
      <footer className="folha-rodape">
        <span>{rodape}</span>
        <span>
          {pagina} de {paginas}
        </span>
      </footer>
    </section>
  );
}

function Numero({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <div className="numero">
      <strong>{valor}</strong>
      <span>{rotulo}</span>
    </div>
  );
}

export function RelatorioPdf({
  negocio,
  nicho,
  logo,
  profissional,
  de,
  ate,
  hoje,
  dados,
}: {
  negocio: string;
  nicho: string | null;
  logo: string | null;
  /** Relatório de uma pessoa só. */
  profissional: string | null;
  de: string;
  ate: string;
  hoje: string;
  dados: Relatorio;
}) {
  const noNavegador = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // O nome da aba vira o nome do arquivo salvo.
  useEffect(() => {
    if (!noNavegador) return;
    let vivo = true;
    document.title = `Relatório ${negocio} ${de.split("-").reverse().join("-")} a ${ate.split("-").reverse().join("-")}`;
    const imagens = [...document.querySelectorAll<HTMLImageElement>("#print-root img")].map((i) => i.decode().catch(() => {}));
    const espera = setTimeout(async () => {
      await Promise.all([document.fonts.ready, ...imagens]);
      if (vivo) window.print();
    }, 600);
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [noNavegador, negocio, de, ate]);

  if (!noNavegador) return null;

  const { metricas: m, clientesAnalise: c, comparativo } = dados;
  const v = vocabDe(nicho);
  const cliente = v.cliente.toLowerCase();
  const clientes = v.clientes.toLowerCase();
  const periodo = periodoPorExtenso(de, ate);
  const rodape = `${negocio}, ${periodo}`;

  const variacao = comparativo.valido && comparativo.deltas.receita.anterior > 0 ? comparativo.deltas.receita : null;
  const variacaoPct = variacao ? Math.round(Math.abs(variacao.variacaoPct)) : 0;
  const comparacao = variacao ? (variacaoPct === 0 ? "Igual ao período anterior" : `${variacaoPct}% ${variacao.positivo ? "acima" : "abaixo"} do período anterior`) : null;

  const dias = montarDias(de, ate, dados.receitaPorDia);
  const maiorDia = Math.max(1, ...dias.map((d) => d.entrou));
  const passo = Math.max(1, Math.ceil(dias.length / 10));

  const servicos = [...dados.servicosRanking].sort((a, b) => b.receita - a.receita);
  const receitaServicos = servicos.reduce((t, s) => t + s.receita, 0);
  const listaServicos = cortar(servicos, 9);
  const maiorServico = servicos[0]?.receita || 1;

  // Clube e produto não são de uma pessoa: no relatório individual ficam de fora.
  const clube = profissional ? 0 : dados.planosAnalise.receitaPlanos;
  const produtos = profissional ? 0 : dados.produtosAnalise.receitaProdutos;
  const outros = Math.max(0, m.receitaTotal - receitaServicos - clube - produtos);
  const origens = [
    { nome: v.servicos, valor: receitaServicos, cor: "var(--p-forte)" },
    { nome: "Clube", valor: clube, cor: "var(--p-pop)" },
    { nome: "Produtos", valor: produtos, cor: "var(--p-dado)" },
    { nome: "Outros", valor: outros, cor: "#c3c9cd" },
  ].filter((o) => o.valor >= 1);
  const maiorMes = Math.max(1, ...dados.evolucaoMensal.map((x) => x.receita));

  const lido = lerMovimento(dados.movimento);
  const horasComGente = Object.keys(dados.movimento).map((k) => Number(k.split("-")[1]));
  const primeiraHora = Math.min(9, ...horasComGente);
  const horas = Array.from({ length: Math.max(18, ...horasComGente) - primeiraHora + 1 }, (_, i) => primeiraHora + i);
  const diasDaSemana = SEMANA.filter((d) => d.id !== 0 || horas.some((h) => dados.movimento[`0-${h}`]));
  const maiorHora = Math.max(1, ...Object.values(dados.movimento));
  const totalStatus = dados.statusDistribuicao.reduce((t, s) => t + s.valor, 0);

  const equipe = [...dados.produtividadeProfissionais].filter((p) => p.atendimentos > 0 || p.receita > 0).sort((a, b) => b.receita - a.receita);
  const listaEquipe = cortar(equipe, 7);
  const maiorEquipe = equipe[0]?.receita || 1;
  // O mapa usa a altura que sobra da folha depois da equipe.
  const linhasEquipe = Math.min(equipe.length, 7);
  const alturaDaHora = Math.min(15, Math.max(5, (equipe.length > 1 ? 170 - 8.6 * linhasEquipe : 196) / horas.length - 1.2));

  const sumidos = [...c.sumidos].sort((a, b) => b.totalGastoHistorico - a.totalGastoHistorico);
  const totalSumidos = c.sumidos.length + c.sumidosOcultos;

  const melhor = servicos[0];
  const recados = [
    melhor && receitaServicos > 0 ? { titulo: melhor.nome, texto: `É o que mais traz dinheiro: ${reais(melhor.receita)}, ou ${pct(melhor.receita, receitaServicos)}% dos ${v.servicos.toLowerCase()}.` } : null,
    lido ? { titulo: lido.pico, texto: `É a hora mais cheia.${lido.fraco ? ` O dia mais parado é ${lido.fraco}: bom pra uma promoção.` : ""}` } : null,
    totalSumidos > 0 ? { titulo: plural(totalSumidos, `${cliente} sumiu`, `${clientes} sumiram`), texto: "Não voltam há mais de um mês. A lista de quem chamar está na última página." } : null,
  ].filter((r) => r !== null);

  const temDinheiro = servicos.length > 0 || origens.length > 0;
  const temMovimento = lido !== null || totalStatus > 0;
  const temClientes = c.resumo.clientesAtendidosNoPeriodo > 0 || totalSumidos > 0;
  const paginas = 1 + [temDinheiro, temMovimento, temClientes].filter(Boolean).length;
  const pDinheiro = 2;
  const pMovimento = pDinheiro + (temDinheiro ? 1 : 0);
  const pClientes = pMovimento + (temMovimento ? 1 : 0);

  return createPortal(
    <div id="print-root" data-nicho={nicho ?? "BARBEARIA"}>
      <button type="button" className="salvar" onClick={() => window.print()}>
        Salvar em PDF
      </button>

      <Folha rodape={rodape} pagina={1} paginas={paginas}>
        <div className="capa">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente, qualquer endereço */}
          {logo ? <img src={logo} alt="" className="capa-logo" /> : null}
          <h1>{negocio}</h1>
          <p className="capa-periodo">{profissional ? `${profissional}, ${periodo}` : periodo}</p>
          <p className="capa-rotulo">Entrou</p>
          <p className="capa-valor">{reais(m.receitaTotal)}</p>
          {comparacao ? <p className="capa-comparacao">{comparacao}</p> : null}
          <div className="capa-barras" aria-hidden>
            {dias.map((d, i) => (
              <span key={d.dia}>
                <em>
                  <i data-vazio={d.entrou <= 0 || undefined} data-topo={d.entrou === maiorDia || undefined} style={{ height: d.entrou > 0 ? `${Math.max(4, (d.entrou / maiorDia) * 100)}%` : undefined }} />
                </em>
                <b>{i % passo === 0 ? (dias.length > 31 || de.slice(0, 7) !== ate.slice(0, 7) ? `${d.dia.slice(8)}/${d.dia.slice(5, 7)}` : Number(d.dia.slice(8))) : ""}</b>
              </span>
            ))}
          </div>
        </div>
        <div className="numeros">
          <Numero valor={inteiro(m.compareceu)} rotulo="atendimentos" />
          <Numero valor={formatarMoeda(m.ticketMedio)} rotulo="por atendimento" />
          <Numero valor={inteiro(c.resumo.clientesAtendidosNoPeriodo)} rotulo={`${clientes} atendidos`} />
          <Numero valor={inteiro(m.faltou)} rotulo={m.faltou === 1 ? "falta" : "faltas"} />
        </div>
        {recados.length > 0 ? (
          <div className="recados" style={{ gridTemplateColumns: `repeat(${recados.length}, minmax(0, 1fr))` }}>
            {recados.map((r) => (
              <div key={r.titulo}>
                <h3>{r.titulo}</h3>
                <p>{r.texto}</p>
              </div>
            ))}
          </div>
        ) : null}
      </Folha>

      {temDinheiro ? (
        <Folha titulo="De onde veio o dinheiro" rodape={rodape} pagina={pDinheiro} paginas={paginas}>
          <div className="faixa" aria-hidden>
            {origens.map((o) => (
              <span key={o.nome} style={{ flexGrow: o.valor, background: o.cor }} />
            ))}
          </div>
          <ul className="origens">
            {origens.map((o) => (
              <li key={o.nome}>
                <i style={{ background: o.cor }} />
                <strong>{reais(o.valor)}</strong>
                <span>
                  {o.nome}, {pct(o.valor, m.receitaTotal)}%
                </span>
              </li>
            ))}
          </ul>

          {servicos.length > 0 ? (
            <table className="lista">
              <thead>
                <tr>
                  <th>{v.servico}</th>
                  <th aria-label="Tamanho" />
                  <th>Feitos</th>
                  <th>Em média</th>
                  <th>Entrou</th>
                </tr>
              </thead>
              <tbody>
                {listaServicos.visiveis.map((s) => (
                  <tr key={s.nome}>
                    <td>{s.nome}</td>
                    <td className="lista-barra">
                      <span style={{ width: `${Math.max(2, (s.receita / maiorServico) * 100)}%` }} />
                    </td>
                    <td>{inteiro(s.total)}</td>
                    <td>{s.pagos > 0 ? formatarMoeda(s.receita / s.pagos) : "–"}</td>
                    <td>{reais(s.receita)}</td>
                  </tr>
                ))}
                {listaServicos.resto.length > 0 ? (
                  <tr>
                    <td>Outros {listaServicos.resto.length}</td>
                    <td />
                    <td>{inteiro(listaServicos.resto.reduce((t, s) => t + s.total, 0))}</td>
                    <td />
                    <td>{reais(listaServicos.resto.reduce((t, s) => t + s.receita, 0))}</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          ) : null}
          {m.aReceber.quantidade > 0 ? (
            <p className="aviso">
              {plural(m.aReceber.quantidade, "atendimento está", "atendimentos estão")} sem pagamento lançado: {formatarMoeda(m.aReceber.valor)}.
            </p>
          ) : null}

          <div className="bloco bloco-fim">
            <h3>Últimos seis meses</h3>
            <div className="meses">
              {dados.evolucaoMensal.map((x) => (
                <div key={x.mes}>
                  <em>
                    <strong>{x.receita > 0 ? reais(x.receita) : "–"}</strong>
                    <i data-atual={x.mes === hoje.slice(0, 7) || undefined} style={{ height: `${Math.max(2, (x.receita / maiorMes) * 88)}%` }} />
                  </em>
                  <span>{x.mes === hoje.slice(0, 7) ? "este mês" : MESES[Number(x.mes.slice(5)) - 1]}</span>
                </div>
              ))}
            </div>
          </div>
        </Folha>
      ) : null}

      {temMovimento ? (
        <Folha titulo={equipe.length > 1 ? "Movimento e equipe" : "Movimento"} rodape={rodape} pagina={pMovimento} paginas={paginas}>
          {lido ? (
            <table className="mapa" style={{ "--linha": `${alturaDaHora}mm` } as CSSProperties}>
              <thead>
                <tr>
                  <th aria-label="Hora" />
                  {diasDaSemana.map((d) => (
                    <th key={d.id}>{d.nome}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {horas.map((h) => (
                  <tr key={h}>
                    <th>{h}h</th>
                    {diasDaSemana.map((d) => {
                      const n = dados.movimento[`${d.id}-${h}`] ?? 0;
                      const forca = n / maiorHora;
                      return (
                        <td key={d.id}>
                          <span style={n ? { background: `color-mix(in srgb, var(--p-forte) ${Math.round(14 + forca * 86)}%, #fff)`, color: forca > 0.5 ? "#fff" : "var(--p-tinta)" } : undefined}>{n || ""}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {totalStatus > 0 ? (
            <div className="bloco">
              <h3>O que virou cada horário marcado</h3>
              <div className="faixa faixa-fina" aria-hidden>
                {dados.statusDistribuicao.map((s) => (
                  <span key={s.nome} style={{ flexGrow: s.valor, background: COR_STATUS[s.nome] }} />
                ))}
              </div>
              <ul className="legenda">
                {dados.statusDistribuicao.map((s) => (
                  <li key={s.nome}>
                    <i style={{ background: COR_STATUS[s.nome] }} />
                    {s.nome} <strong>{inteiro(s.valor)}</strong> <span>{pct(s.valor, totalStatus)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {equipe.length > 1 ? (
            <div className="bloco">
              <h3>Equipe</h3>
              <table className="lista">
                <thead>
                  <tr>
                    <th>{v.profissional}</th>
                    <th aria-label="Tamanho" />
                    <th>Atendeu</th>
                    <th>Em média</th>
                    <th>Entrou</th>
                  </tr>
                </thead>
                <tbody>
                  {listaEquipe.visiveis.map((p) => (
                    <tr key={p.nome}>
                      <td>{p.nome}</td>
                      <td className="lista-barra">
                        <span style={{ width: `${Math.max(2, (p.receita / maiorEquipe) * 100)}%` }} />
                      </td>
                      <td>{inteiro(p.atendimentos)}</td>
                      <td>{p.atendimentos > 0 ? formatarMoeda(p.receita / p.atendimentos) : "–"}</td>
                      <td>{reais(p.receita)}</td>
                    </tr>
                  ))}
                  {listaEquipe.resto.length > 0 ? (
                    <tr>
                      <td>Outros {listaEquipe.resto.length}</td>
                      <td />
                      <td>{inteiro(listaEquipe.resto.reduce((t, p) => t + p.atendimentos, 0))}</td>
                      <td />
                      <td>{reais(listaEquipe.resto.reduce((t, p) => t + p.receita, 0))}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}
        </Folha>
      ) : null}

      {temClientes ? (
        <Folha titulo={v.clientes} rodape={rodape} pagina={pClientes} paginas={paginas}>
          <div className="numeros">
            <Numero valor={inteiro(c.resumo.clientesAtendidosNoPeriodo)} rotulo="atendidos" />
            <Numero valor={inteiro(c.resumo.clientesRecorrentes)} rotulo="vieram mais de uma vez" />
            <Numero valor={inteiro(c.resumo.clientesNovosNoPeriodo)} rotulo="vieram pela primeira vez" />
            {m.notaMedia ? <Numero valor={m.notaMedia.replace(".", ",")} rotulo={`nota em ${plural(m.totalAvaliacoes, "avaliação", "avaliações")}`} /> : null}
          </div>
          {c.topGasto.length > 0 ? (
            <div className="duas">
              <div className="bloco">
                <h3>Quem mais gastou</h3>
                <ol className="nomes">
                  {c.topGasto.slice(0, 8).map((x) => (
                    <li key={x.id}>
                      <span>{x.nome}</span>
                      <strong>{reais(x.totalGasto)}</strong>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="bloco">
                <h3>Quem mais veio</h3>
                <ol className="nomes">
                  {c.topFrequencia.slice(0, 8).map((x) => (
                    <li key={x.id}>
                      <span>{x.nome}</span>
                      <strong>{plural(x.totalVisitas, "vez", "vezes")}</strong>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : null}
          {sumidos.length > 0 ? (
            <div className="chamar">
              <h3>Vale chamar de volta</h3>
              <ol className="nomes nomes-duas">
                {sumidos.slice(0, 12).map((x) => (
                  <li key={x.id}>
                    <span>
                      {x.nome}
                      <small>
                        última em {dataBR(x.ultimaVisita)}, já gastou {reais(x.totalGastoHistorico)}
                      </small>
                    </span>
                  </li>
                ))}
              </ol>
              {totalSumidos > 12 ? <p>E mais {totalSumidos - 12}. A lista inteira está em {v.clientes}, no painel.</p> : null}
            </div>
          ) : null}
        </Folha>
      ) : null}
    </div>,
    document.body,
  );
}
