"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { contraste, hexParaRgb } from "@/lib/cor-acessivel";
import { ARTE_QUINTAL, ehRecorte } from "@/lib/foto-recorte";
import localFont from "next/font/local";
import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Estrelas, Horarios, Mapa, Redes, semCentavos, tempoDo, useVitrine } from "./comum";
import s from "./quintal.module.css";

const poppins = localFont({
  src: [
    { path: "../../../../../public/fonts/poppins/400-normal.woff2", weight: "400" },
    { path: "../../../../../public/fonts/poppins/500-normal.woff2", weight: "500" },
    { path: "../../../../../public/fonts/poppins/600-normal.woff2", weight: "600" },
  ],
  display: "swap",
});

const TINTA = "#14203A";
const COR_PADRAO = "#FFBE2E";

/**
 * Quintal (pet shop). Os bichos são as fotos da capa do Meu Site, na ordem: 1 e 2 no topo,
 * 3 a 5 nos cartões, 6 no Sobre, 7 no rodapé. Sem foto nenhuma, entra a arte do modelo.
 * Foto comum (com fundo) em primeiro lugar vira a foto do topo, dentro do círculo.
 */
export function TemaQuintal(props: TenantPublicPageProps) {
  const v = useVitrine(props);
  const [categoria, setCategoria] = useState<string | null>(null);
  const { nome, loginPath, planos, faqs = [] } = props;

  const capa = v.fotos.length ? v.fotos : ARTE_QUINTAL.slice(0, 7);
  const fotoTopo = capa[0] && !ehRecorte(capa[0]) ? capa[0] : null;
  const bichos = capa.filter(ehRecorte);
  const doTopo = fotoTopo ? [] : bichos.slice(0, 2);
  const resto = bichos.slice(doTopo.length);
  const doSobre = resto[3] ?? null;
  const doRodape = resto[4] ?? null;
  const fotosComuns = capa.filter((u) => !ehRecorte(u) && u !== fotoTopo);
  const fotoSobre = doSobre ? null : (fotosComuns[0] ?? v.trabalhos[0]?.url ?? null);
  const fotoPlanos = fotosComuns[doSobre ? 0 : 1] ?? v.trabalhos[1]?.url ?? null;

  const categorias = [...new Set(v.servicos.map((x) => x.categoria?.trim()).filter((x): x is string => Boolean(x)))];
  const servicos = categoria ? v.servicos.filter((x) => x.categoria?.trim() === categoria) : v.servicos;

  const cor = props.corAccent && hexParaRgb(props.corAccent) ? props.corAccent : COR_PADRAO;
  const estilo = { "--sobre-cor": contraste(TINTA, cor) >= 4.5 ? TINTA : "#FFFFFF" } as CSSProperties;
  const temOnde = Boolean(v.endereco || v.dias || v.telefoneVisivel);

  type Cartao = { id: string; grande: string; texto: string | null; acao: { rotulo: string; fazer: () => void } | null };
  const cartoes = ([
    v.situacao && { id: "horario", grande: v.situacao, texto: [v.detalhe, v.local].filter(Boolean).join(" em "), acao: null },
    v.podeAgendar && { id: "agendar", grande: "Agende pelo site", texto: null, acao: { rotulo: v.textoAgendar, fazer: () => v.agendar() } },
    v.nota && { id: "nota", grande: `${v.nota.valor} ★`, texto: `${v.nota.total} ${v.nota.total === 1 ? "avaliação" : "avaliações"} de clientes`, acao: null },
  ] as (Cartao | null | false | "")[]).filter((x): x is Cartao => Boolean(x));

  return (
    <div className={`${poppins.className} ${s.root}`} style={estilo}>
      <div className={s.topo}>
        <header className={s.cabeca}>
          <a href="#topo" className={s.marca}>
            {props.logo ? <Image src={props.logo} alt="" width={44} height={44} /> : null}
            <span>{nome}</span>
          </a>
          <nav aria-label="Seções">
            {v.servicos.length ? <a href="#servicos">Serviços</a> : null}
            {v.equipe.length ? <a href="#equipe">Equipe</a> : null}
            {v.trabalhos.length ? <a href="#trabalhos">Fotos</a> : null}
            {temOnde ? <a href="#contato">Onde fica</a> : null}
          </nav>
          <Link href={loginPath} className={s.entrar}>Entrar</Link>
        </header>

        <section id="topo" className={s.heroi}>
          <div className={s.heroiTexto}>
            <h1 data-longo={(props.fraseManifesto?.trim().length ?? 0) > 48 ? "sim" : undefined}>{props.fraseManifesto?.trim() || nome}</h1>
            <p className={s.botoes}>
              {v.podeAgendar ? <button type="button" className={s.botaoEscuro} onClick={() => v.agendar()}>{v.textoAgendar}</button> : null}
              {v.whats ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={s.botaoClaro}>WhatsApp</a> : null}
            </p>
          </div>
          <div className={s.palco} data-foto={fotoTopo ? "sim" : undefined}>
            {fotoTopo ? <Image src={fotoTopo} alt="" fill priority sizes="(min-width: 900px) 560px, 90vw" style={{ objectPosition: props.focoFotoTopo || "50% 35%" }} /> : null}
            {doTopo.map((url) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="" fetchPriority="high" />
            ))}
          </div>
        </section>
      </div>

      <main>
        {cartoes.length ? (
          <ul className={s.cartoes} data-bichos={resto.length ? "sim" : undefined}>
            {cartoes.map((c, i) => (
              <li key={c.id} data-tipo={c.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {resto[i] && i < 3 ? <img src={resto[i]} alt="" /> : null}
                <div>
                  <strong>{c.grande}</strong>
                  {c.texto ? <span>{c.texto}</span> : null}
                  {c.acao ? <button type="button" className={s.botaoCor} onClick={c.acao.fazer}>{c.acao.rotulo}</button> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {v.servicos.length ? (
          <section id="servicos" className={s.nuvem} aria-labelledby="q-servicos">
            <div>
              <h2 id="q-servicos">Serviços</h2>
              {categorias.length > 1 ? (
                <p className={s.filtros}>
                  {[null, ...categorias].map((c) => (
                    <button key={c ?? "todos"} type="button" aria-pressed={categoria === c} onClick={() => setCategoria(c)}>{c ?? "Todos"}</button>
                  ))}
                </p>
              ) : null}
              <ul className={s.servicos}>
                {servicos.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => v.agendar({ servicoId: x.id })}>
                      {x.imagemUrl ? <span className={s.foto}><Image src={x.imagemUrl} alt="" fill sizes="(min-width: 900px) 290px, 45vw" /></span> : null}
                      <b>{x.nome}</b>
                      {x.descricao ? <span className={s.sub}>{x.descricao}</span> : null}
                      <span className={s.preco}><strong>{semCentavos(x.preco)}</strong> {tempoDo(x)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {v.equipe.length ? (
          <section id="equipe" className={s.secao} aria-labelledby="q-equipe">
            <h2 id="q-equipe">Equipe</h2>
            <ul className={s.equipe}>
              {v.equipe.map((pro) => (
                <li key={pro.id}>
                  <button type="button" onClick={() => v.agendar({ profissionalId: pro.id, pularProfissional: true })}>
                    <span className={s.redonda}>{pro.foto ? <Image src={pro.foto} alt="" fill sizes="260px" /> : <i aria-hidden>{pro.nome.charAt(0)}</i>}</span>
                    <b>{pro.nome}</b>
                    {pro.especialidade ? <span className={s.sub}>{pro.especialidade}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {planos.length ? (
          <section id="planos" className={s.secao} aria-labelledby="q-planos">
            <div className={s.faixa} data-foto={fotoPlanos ? "sim" : undefined}>
              {fotoPlanos ? <span className={s.faixaFoto}><Image src={fotoPlanos} alt="" fill sizes="(min-width: 900px) 480px, 90vw" /></span> : null}
              <div>
                <h2 id="q-planos">Planos</h2>
                <ul>
                  {planos.map((pl) => {
                    const href = v.planoHref(pl.nome, pl.preco);
                    return (
                      <li key={pl.id}>
                        <span><b>{pl.nome}</b><span>{pl.descricao || pl.servicos.map((x) => x.nome).join(", ")}</span></span>
                        <strong>{semCentavos(pl.preco)}</strong>
                        {href ? <a href={href} target="_blank" rel="noopener noreferrer" className={s.botaoCor}>Quero</a> : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>
        ) : null}

        {v.trabalhos.length ? (
          <section id="trabalhos" className={s.secao} aria-labelledby="q-trabalhos">
            <h2 id="q-trabalhos">Nosso trabalho</h2>
            <ul className={s.mural}>
              {v.trabalhos.map((x) => (
                <li key={x.id}>
                  {x.abrir ? (
                    <button type="button" onClick={x.abrir} aria-label="Ampliar foto"><Image src={x.url} alt="" fill sizes="(min-width: 900px) 300px, 45vw" /></button>
                  ) : (
                    <figure><Image src={x.url} alt={x.legenda ?? ""} fill sizes="(min-width: 900px) 300px, 45vw" /></figure>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {v.comentarios.length ? (
          <section id="avaliacoes" className={s.avaliacoes} aria-labelledby="q-avaliacoes">
            <h2 id="q-avaliacoes">Avaliações</h2>
            <div>
              {v.comentarios.map((a) => (
                <figure key={a.id}>
                  <Estrelas nota={a.nota} className={s.estrelas} />
                  <blockquote>{a.comentario}</blockquote>
                  <figcaption>{a.autorNome}</figcaption>
                </figure>
              ))}
            </div>
            {v.store && v.nota && v.nota.total > v.comentarios.length ? (
              <button type="button" className={s.botaoEscuro} onClick={v.store.openAvaliacoes}>Ver todas</button>
            ) : null}
          </section>
        ) : null}

        {v.produtos.length ? (
          <section id="produtos" className={s.secao} aria-labelledby="q-produtos">
            <h2 id="q-produtos">Produtos</h2>
            <ul className={s.produtos}>
              {v.produtos.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => v.store?.openProduto(x.id)}>
                    <span className={s.foto}>{x.foto ? <Image src={x.foto} alt="" fill sizes="(min-width: 900px) 230px, 45vw" /> : null}</span>
                    <b>{x.nome}</b>
                    <strong>{semCentavos(x.precoAtual)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {v.sobre ? (
          <section id="sobre" className={s.sobre} aria-labelledby="q-sobre">
            {doSobre || fotoSobre ? (
              <div className={s.circulo} data-recorte={doSobre ? "sim" : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {doSobre ? <img src={doSobre} alt="" loading="lazy" /> : fotoSobre ? <Image src={fotoSobre} alt="" fill sizes="(min-width: 900px) 500px, 90vw" /> : null}
              </div>
            ) : null}
            <div>
              <h2 id="q-sobre">Sobre</h2>
              <p>{v.sobre}</p>
            </div>
          </section>
        ) : null}

        {temOnde ? (
          <section id="contato" className={s.secao} aria-labelledby="q-onde">
            <div className={s.onde}>
              <div>
                <h2 id="q-onde">Onde fica</h2>
                {v.endereco ? <p>{v.endereco}</p> : null}
                <p className={s.botoes}>
                  {v.mapaHref ? <a href={v.mapaHref} target="_blank" rel="noopener noreferrer" className={s.botaoEscuro}>Como chegar</a> : null}
                  {v.telefoneVisivel && v.whats ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={s.botaoClaro}>{v.telefoneVisivel}</a> : null}
                </p>
                <Horarios v={v} className={s.horarios} />
              </div>
              {v.lugar ? <div className={s.mapa}><Mapa {...v.lugar} readOnly className="h-full w-full border-0" /></div> : null}
            </div>
          </section>
        ) : null}

        {faqs.length ? (
          <section id="faq" className={s.secao} aria-labelledby="q-faq">
            <h2 id="q-faq">Dúvidas</h2>
            <div className={s.faq}>{faqs.map((f) => <details key={f.id}><summary>{f.pergunta}</summary><p>{f.resposta}</p></details>)}</div>
          </section>
        ) : null}
      </main>

      <footer className={s.rodape}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {doRodape ? <img src={doRodape} alt="" loading="lazy" /> : null}
        <div>
          <p>{nome}</p>
          <span><Redes redes={v.redes} /><Link href={loginPath}>Entrar</Link></span>
        </div>
      </footer>
    </div>
  );
}
