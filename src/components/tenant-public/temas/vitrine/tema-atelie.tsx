"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { copyOnepageEstetica } from "@/lib/estetica-onepage";
import { ehRecorte } from "@/lib/foto-recorte";
import localFont from "next/font/local";
import Image from "next/image";
import Link from "next/link";
import s from "./atelie.module.css";
import { Estrelas, Horarios, Mapa, Redes, semCentavos, tempoDo, useVitrine } from "./comum";

const cormorant = localFont({
  src: [
    { path: "../../../../../public/fonts/cormorant-garamond/500-normal.woff2", weight: "500" },
    { path: "../../../../../public/fonts/cormorant-garamond/600-normal.woff2", weight: "600" },
  ],
  display: "swap",
  variable: "--serifa",
});
const outfit = localFont({
  src: [
    { path: "../../../../../public/fonts/outfit/300-normal.woff2", weight: "300" },
    { path: "../../../../../public/fonts/outfit/400-normal.woff2", weight: "400" },
    { path: "../../../../../public/fonts/outfit/500-normal.woff2", weight: "500" },
  ],
  display: "swap",
});

function Foto({ url, sizes, prioridade }: { url: string; sizes: string; prioridade?: boolean }) {
  return <Image src={url} alt="" fill priority={prioridade} sizes={sizes} data-recorte={ehRecorte(url) ? "sim" : undefined} />;
}

/**
 * Ateliê (estética). Fotos da capa do Meu Site, na ordem: 1 no arco do topo, 2 ao lado dos
 * serviços, 3 no arco do Sobre, 4 e 5 nas fotos menores. Foto sem fundo ganha o fundo na cor do site.
 */
export function TemaAtelie(props: TenantPublicPageProps) {
  const v = useVitrine(props);
  const copy = copyOnepageEstetica(props.unidadeNicho, props.unidadeSubSegmento);
  const { nome, loginPath, planos, faqs = [] } = props;
  const fotos = v.fotos.length ? v.fotos : props.fotosHero.filter((u) => u.trim());
  const [primeira, lado, arco, ...menores] = fotos;
  // Sem foto de capa, o arco usa um trabalho ou um serviço do próprio negócio.
  const topo = primeira ?? v.trabalhos[0]?.url ?? v.servicos.find((x) => x.imagemUrl)?.imagemUrl ?? null;
  const frase = props.fraseManifesto?.trim() || nome;
  const primeiraFrase = v.sobre.match(/^[^.!?]{20,150}[.!?]/)?.[0] ?? null;
  const iniciais = nome.split(/\s+/).filter((p) => p.length > 2 && !/^(studio|estúdio|espaço|clínica|clinica|ateliê|instituto|centro)$/i.test(p)).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || nome.charAt(0).toUpperCase();
  const volta = [nome, v.local].filter(Boolean).join("  •  ");
  const temOnde = Boolean(v.endereco || v.dias || v.telefoneVisivel);

  return (
    <div className={`${outfit.className} ${cormorant.variable} ${s.root}`}>
      <div className={s.topo}>
        <header className={s.cabeca}>
          <a href="#topo" className={s.marca}>
            {props.logo ? <Image src={props.logo} alt="" width={46} height={46} /> : null}
            <span>{nome}</span>
          </a>
          <nav aria-label="Seções">
            {v.servicos.length ? <a href="#servicos">{copy.servicosTitulo.replace(/^Noss[oa]s (.)/, (_, l: string) => l.toUpperCase())}</a> : null}
            {v.trabalhos.length ? <a href="#trabalhos">Resultados</a> : null}
            {v.equipe.length ? <a href="#equipe">Equipe</a> : null}
            {temOnde ? <a href="#contato">Onde fica</a> : null}
          </nav>
          <Link href={loginPath}>Entrar</Link>
        </header>

        <section id="topo" className={s.heroi} data-foto={topo ? "sim" : undefined}>
          <div className={s.heroiTexto}>
            <h1 data-longo={frase.length > 48 ? "sim" : undefined}>{frase}</h1>
            {primeiraFrase ? <p>{primeiraFrase}</p> : null}
            <p className={s.botoes}>
              {v.podeAgendar ? <button type="button" className={s.botao} onClick={() => v.agendar()}>{v.textoAgendar}</button> : null}
              {v.whats ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={s.vazado}>WhatsApp</a> : null}
            </p>
            <ul className={s.fatos}>
              {v.nota ? <li><b>{v.nota.valor}</b> em {v.nota.total} {v.nota.total === 1 ? "avaliação" : "avaliações"}</li> : null}
              {v.situacao ? <li><b>{v.situacao}</b> {v.detalhe}</li> : null}
            </ul>
          </div>
          {topo ? (
            <div className={s.arcoTopo}>
              <svg viewBox="0 0 560 280" aria-hidden>
                <path id="atelie-volta" d="M 18 280 A 262 262 0 0 1 542 280" fill="none" />
                <text textLength="790" lengthAdjust="spacing"><textPath href="#atelie-volta" startOffset="50%" textAnchor="middle">{volta}</textPath></text>
              </svg>
              <span className={s.arco}><Foto url={topo} prioridade sizes="(min-width: 900px) 480px, 86vw" /></span>
            </div>
          ) : null}
        </section>
      </div>

      <main>
        {v.servicos.length ? (
          <section id="servicos" className={s.servicos} aria-labelledby="a-servicos" data-foto={lado ? "sim" : undefined} data-muitos={v.servicos.length > 6 ? "sim" : undefined}>
            <h2 id="a-servicos">{copy.servicosTitulo}</h2>
            <div>
              <ul>
                {v.servicos.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => v.agendar({ servicoId: x.id })}>
                      <span className={s.arquinho}>{x.imagemUrl ? <Foto url={x.imagemUrl} sizes="(min-width: 900px) 220px, 44vw" /> : null}</span>
                      <b>{x.nome}</b>
                      <span>{semCentavos(x.preco)}, {tempoDo(x)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {lado ? <div className={s.ladoFoto}><Foto url={lado} sizes="(min-width: 900px) 440px, 1px" /></div> : null}
            </div>
          </section>
        ) : null}

        {v.sobre ? (
          <section id="sobre" className={s.sobre} aria-labelledby="a-sobre" data-foto={arco ? "sim" : undefined}>
            {arco ? <span className={s.arco}><Foto url={arco} sizes="(min-width: 900px) 420px, 86vw" /></span> : null}
            <div className={s.sobreTexto}>
              <h2 id="a-sobre">Sobre</h2>
              <p>{v.sobre}</p>
            </div>
            {menores.length ? (
              <div className={s.menores}>{menores.slice(0, 2).map((url) => <span key={url}><Foto url={url} sizes="(min-width: 900px) 300px, 44vw" /></span>)}</div>
            ) : null}
          </section>
        ) : null}

        {v.trabalhos.length ? (
          <section id="trabalhos" className={s.secao} aria-labelledby="a-trabalhos">
            <h2 id="a-trabalhos">Resultados</h2>
            <ul className={s.trabalhos}>
              {v.trabalhos.map((x) => (
                <li key={x.id}>
                  {x.abrir ? (
                    <button type="button" onClick={x.abrir} aria-label="Ampliar foto"><Foto url={x.url} sizes="(min-width: 900px) 300px, 45vw" /></button>
                  ) : (
                    <figure><span><Foto url={x.url} sizes="(min-width: 900px) 300px, 45vw" /></span>{x.legenda ? <figcaption>{x.legenda}</figcaption> : null}</figure>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {v.equipe.length ? (
          <section id="equipe" className={s.secao} aria-labelledby="a-equipe">
            <h2 id="a-equipe">{copy.equipeTitulo}</h2>
            <ul className={s.equipe}>
              {v.equipe.map((pro) => (
                <li key={pro.id}>
                  <button type="button" onClick={() => v.agendar({ profissionalId: pro.id, pularProfissional: true })}>
                    <span className={s.arquinho}>{pro.foto ? <Foto url={pro.foto} sizes="(min-width: 900px) 340px, 70vw" /> : <i aria-hidden>{pro.nome.charAt(0)}</i>}</span>
                    <b>{pro.nome}</b>
                    {pro.especialidade ? <span>{pro.especialidade}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {v.comentarios.length ? (
          <section id="avaliacoes" className={s.avaliacoes} aria-labelledby="a-avaliacoes">
            <span aria-hidden className={s.monograma}>{iniciais}</span>
            <h2 id="a-avaliacoes">Depoimentos</h2>
            <div>
              {v.comentarios.map((a) => (
                <figure key={a.id}>
                  <Estrelas nota={a.nota} className={s.estrelas} />
                  <blockquote>{a.comentario}</blockquote>
                  <figcaption>{a.autorNome}</figcaption>
                </figure>
              ))}
            </div>
            {v.store && v.nota && v.nota.total > v.comentarios.length ? <button type="button" className={s.vazado} onClick={v.store.openAvaliacoes}>Ver todos</button> : null}
          </section>
        ) : null}

        {planos.length ? (
          <section id="planos" className={s.secao} aria-labelledby="a-planos">
            <h2 id="a-planos">Pacotes</h2>
            <ul className={s.planos}>
              {planos.map((pl) => {
                const href = v.planoHref(pl.nome, pl.preco);
                return (
                  <li key={pl.id}>
                    <b>{pl.nome}</b>
                    <strong>{semCentavos(pl.preco)}</strong>
                    <span>{pl.descricao || pl.servicos.map((x) => x.nome).join(", ")}</span>
                    {href ? <a href={href} target="_blank" rel="noopener noreferrer" className={s.botao}>Quero este</a> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {v.produtos.length ? (
          <section id="produtos" className={s.secao} aria-labelledby="a-produtos">
            <h2 id="a-produtos">Produtos</h2>
            <ul className={s.produtos}>
              {v.produtos.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => v.store?.openProduto(x.id)}>
                    <span>{x.foto ? <Foto url={x.foto} sizes="(min-width: 900px) 230px, 45vw" /> : null}</span>
                    <b>{x.nome}</b>
                    {semCentavos(x.precoAtual)}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {temOnde ? (
          <section id="contato" className={s.onde} aria-labelledby="a-onde" data-mapa={v.lugar ? "sim" : undefined}>
            <div>
              <h2 id="a-onde">Onde fica</h2>
              {v.endereco ? <p>{v.endereco}</p> : null}
              <p className={s.botoes}>
                {v.mapaHref ? <a href={v.mapaHref} target="_blank" rel="noopener noreferrer" className={s.botao}>Como chegar</a> : null}
                {v.telefoneVisivel && v.whats ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={s.vazado}>{v.telefoneVisivel}</a> : null}
              </p>
              <Horarios v={v} className={s.horarios} />
            </div>
            {v.lugar ? <div className={s.mapa}><Mapa {...v.lugar} readOnly className="h-full w-full border-0" /></div> : null}
          </section>
        ) : null}

        {faqs.length ? (
          <section id="faq" className={s.secao} aria-labelledby="a-faq">
            <h2 id="a-faq">Dúvidas</h2>
            <div className={s.faq}>{faqs.map((f) => <details key={f.id}><summary>{f.pergunta}</summary><p>{f.resposta}</p></details>)}</div>
          </section>
        ) : null}
      </main>

      <footer className={s.rodape}>
        <p>{nome}</p>
        <span><Redes redes={v.redes} /><Link href={loginPath}>Entrar</Link></span>
      </footer>
    </div>
  );
}
