"use client";

import type { ServicoPublico, TenantPublicPageProps } from "@/components/tenant-public/types";
import { contrastRatio, resolveStoreAccent } from "@/lib/store-accent";
import { FRASE_MANIFESTO_DEFAULT } from "@/lib/tenant-site-constants";
import { getTenantPaleta, resolvePaletaSlug } from "@/lib/tenant-site-themes";
import localFont from "next/font/local";
import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Estrelas, Horarios, Mapa, Redes, semCentavos, tamanhoNoMural, tempoDo, useVitrine } from "./comum";
import { Duna, Estatua, Lua } from "./premium-cena";
import s from "./premium.module.css";
import { useProximoHorario } from "./proximo-horario";

const fraunces = localFont({
  src: [
    { path: "../../../../../public/fonts/fraunces/300-normal.woff2", weight: "300" },
    { path: "../../../../../public/fonts/fraunces/400-normal.woff2", weight: "400" },
  ],
  variable: "--serifa",
  display: "swap",
});
const jakarta = localFont({ src: "../../../../../public/fonts/plus-jakarta-sans/variavel.woff2", weight: "200 800", display: "swap" });

const LIMITE = 8;

/** Fileiras de 2 e 3 cartões que sempre fecham, seja qual for a quantidade. */
function fileiras(total: number): number[] {
  const saida: number[] = [];
  let resta = total;
  let tres = false;
  while (resta > 0) {
    const n = resta <= 3 ? resta : resta === 4 ? 2 : tres ? 3 : 2;
    saida.push(n);
    resta -= n;
    tres = !tres;
  }
  return saida;
}

/** Largura de cada cartão numa grade de 12 colunas; nas fileiras de 2, o maior alterna de lado. */
function larguras(total: number): number[] {
  let pares = 0;
  return fileiras(total).flatMap((n) => {
    if (n === 1) return [12];
    if (n === 3) return [4, 4, 4];
    pares += 1;
    return pares % 2 ? [7, 5] : [5, 7];
  });
}

/**
 * Premium: estátua saindo da areia com a lua atrás, tudo tingido pela cor do negócio.
 * A cena não depende de foto, então a página já nasce pronta; o que o negócio sobe entra
 * nos cartões, na equipe, nos trabalhos e no Sobre.
 */
export function TemaPremiumCena(props: TenantPublicPageProps) {
  const v = useVitrine(props);
  const [todos, setTodos] = useState(false);
  const { nome, loginPath, planos, faqs = [] } = props;
  const livre = useProximoHorario({
    slug: props.tenantSlug,
    unidadeId: props.unidadeAtivaId,
    servicos: v.servicos,
    ligado: v.podeAgendar && props.agendaAberta !== false,
  });

  const cor = resolveStoreAccent(props.corAccent, getTenantPaleta(resolvePaletaSlug(props.paletaSlug)).accent);
  const estilo = {
    "--cor": cor,
    // Na cor cheia só vai título grande, e para ele 3:1 já é legível.
    "--sobre-cor": contrastRatio(cor, "#FFFFFF") >= 3 ? "#FFFFFF" : "var(--tinta)",
    "--letras": Math.max(nome.length, 6),
    "--palavra": Math.max(...nome.split(/\s+/).map((x) => x.length), 5),
  } as CSSProperties;

  const visiveis = todos || v.servicos.length <= LIMITE + 1 ? v.servicos : v.servicos.slice(0, LIMITE);
  const colunas = larguras(visiveis.length);
  const temOnde = Boolean(v.endereco || v.dias || v.telefoneVisivel);
  const fotoSobre = v.fotos[0] ?? null;
  // A frase pronta do sistema não é do negócio: só entra a que o dono escreveu.
  const fraseDoSite = props.fraseManifesto?.trim() || null;
  const frase = fraseDoSite === FRASE_MANIFESTO_DEFAULT ? null : fraseDoSite;

  const agendar = v.podeAgendar ? (
    <button type="button" className={s.botao} onClick={() => v.agendar()}>{props.agendaAberta === false ? v.textoAgendar : "Agendar"}</button>
  ) : v.whats ? (
    <a href={v.whats} target="_blank" rel="noopener noreferrer" className={s.botao}>WhatsApp</a>
  ) : null;

  const cartao = (x: ServicoPublico, i: number) => {
    // Sem foto, a cena entra em um cartão a cada três; os outros ficam lisos.
    const cena = x.imagemUrl ? null : i % 6 === 0 ? "lua" : i % 6 === 3 ? "perfil" : null;
    return (
      <li key={x.id} style={{ "--colunas": colunas[i] } as CSSProperties} data-tom={x.imagemUrl ? "foto" : (cena ?? (i % 2 ? "claro" : "escuro"))}>
        <button type="button" onClick={() => v.agendar({ servicoId: x.id })}>
          {x.imagemUrl ? <Image src={x.imagemUrl} alt="" fill sizes="(min-width: 800px) 640px, 92vw" className={s.fotoCheia} /> : null}
          {cena === "lua" ? <><Lua className={s.luaCartao} /><Duna className={s.dunaCartao} /></> : null}
          {cena === "perfil" ? <Estatua arte="perfil" className={s.perfilCartao} /> : null}
          <span className={s.cartaoTexto}>
            <b>{x.nome}</b>
            {x.descricao ? <span className={s.descricao}>{x.descricao}</span> : null}
            <span className={s.preco}><strong>{semCentavos(x.preco)}</strong><span>{tempoDo(x)}</span></span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className={`${jakarta.className} ${fraunces.variable} ${s.root}`} style={estilo}>
      <section id="topo" className={s.heroi}>
        <header className={s.cabeca}>
          <a href="#topo" className={s.marca}>
            {props.logo ? <Image src={props.logo} alt="" width={40} height={40} /> : null}
            <span>{nome}</span>
          </a>
          <nav aria-label="Seções">
            {v.servicos.length ? <a href="#servicos">Serviços</a> : null}
            {v.equipe.length ? <a href="#equipe">Equipe</a> : null}
            {v.trabalhos.length ? <a href="#trabalhos">Trabalhos</a> : null}
            {temOnde ? <a href="#contato">Onde fica</a> : null}
          </nav>
          <Link href={loginPath} className={s.entrar}>Entrar</Link>
        </header>
        <h1>{nome}</h1>
        {frase ? <p className={s.frase}>{frase}</p> : null}
        <div className={s.palco}>
          <Lua className={s.luaHeroi} />
          <Estatua arte="busto" className={s.busto} prioridade />
          <Duna className={s.dunaHeroi} />
        </div>
        <div className={s.barra}>
          {v.situacao ? <p><b>{v.situacao}</b><span>{v.detalhe}</span></p> : null}
          {v.nota ? <p className={s.soLargo}><b>{v.nota.valor} de 5</b><span>{v.nota.total} {v.nota.total === 1 ? "avaliação" : "avaliações"}</span></p> : null}
          {livre ? <p className={s.surge}><b>Próximo horário</b><span>{livre.dia}, {livre.hora}</span></p> : null}
          {agendar}
        </div>
      </section>

      <main>
        {v.servicos.length ? (
          <section id="servicos" className={`${s.secao} ${s.naCor}`} aria-labelledby="p-servicos">
            <h2 id="p-servicos">Serviços</h2>
            <ul className={s.servicos}>{visiveis.map(cartao)}</ul>
            {visiveis.length < v.servicos.length ? (
              <button type="button" className={`${s.botao} ${s.centro}`} onClick={() => setTodos(true)}>Ver os {v.servicos.length} serviços</button>
            ) : null}
          </section>
        ) : null}

        {v.equipe.length ? (
          <section id="equipe" className={`${s.secao} ${s.noPapel}`} aria-labelledby="p-equipe">
            <h2 id="p-equipe">Equipe</h2>
            <ul className={s.equipe}>
              {v.equipe.map((pro) => (
                <li key={pro.id}>
                  <button type="button" onClick={() => v.agendar({ profissionalId: pro.id, pularProfissional: true })}>
                    <span className={s.arco}>
                      {pro.foto ? <Image src={pro.foto} alt="" fill sizes="(min-width: 800px) 320px, 45vw" /> : <><Lua className={s.luaArco} /><i aria-hidden>{pro.nome.charAt(0)}</i><Duna className={s.dunaArco} /></>}
                    </span>
                    <b>{pro.nome}</b>
                    {pro.especialidade ? <span>{pro.especialidade}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {v.trabalhos.length ? (
          <section id="trabalhos" className={`${s.secao} ${s.naNoite}`} aria-labelledby="p-trabalhos">
            <h2 id="p-trabalhos">Trabalhos</h2>
            <ul className={s.mural} data-poucos={v.trabalhos.length < 4 ? "sim" : undefined}>
              {v.trabalhos.map((x, i) => (
                <li key={x.id} data-tamanho={tamanhoNoMural(i, v.trabalhos.length)}>
                  {x.abrir ? (
                    <button type="button" onClick={x.abrir} aria-label="Ampliar foto"><Image src={x.url} alt="" fill sizes="(min-width: 800px) 420px, 70vw" /></button>
                  ) : (
                    <figure><Image src={x.url} alt={x.legenda ?? ""} fill sizes="(min-width: 800px) 420px, 70vw" /></figure>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {planos.length ? (
          <section id="planos" className={`${s.secao} ${s.naCor} ${s.planos}`} aria-labelledby="p-planos">
            <Estatua arte="perfil" className={s.perfilPlanos} />
            <div>
              <h2 id="p-planos">Planos</h2>
              <ul>
                {planos.map((pl) => {
                  const href = v.planoHref(pl.nome, pl.preco);
                  return (
                    <li key={pl.id}>
                      <span><b>{pl.nome}</b><span>{pl.descricao || pl.servicos.map((x) => x.nome).join(", ")}</span></span>
                      <strong>{semCentavos(pl.preco)}</strong>
                      {href ? <a href={href} target="_blank" rel="noopener noreferrer" className={s.botao}>Assinar</a> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ) : null}

        {v.comentarios.length ? (
          <section id="avaliacoes" className={`${s.secao} ${s.noPapel}`} aria-labelledby="p-avaliacoes">
            <h2 id="p-avaliacoes">Avaliações</h2>
            <div className={s.falas}>
              {v.comentarios.map((a) => (
                <figure key={a.id}>
                  <Estrelas nota={a.nota} className={s.estrelas} />
                  <blockquote>{a.comentario}</blockquote>
                  <figcaption>{a.autorNome}</figcaption>
                </figure>
              ))}
            </div>
            {v.store && v.nota && v.nota.total > v.comentarios.length ? (
              <button type="button" className={`${s.botao} ${s.centro}`} onClick={v.store.openAvaliacoes}>Ver todas</button>
            ) : null}
          </section>
        ) : null}

        {v.produtos.length ? (
          <section id="produtos" className={`${s.secao} ${s.noPapel}`} aria-labelledby="p-produtos">
            <h2 id="p-produtos">Produtos</h2>
            <ul className={s.produtos}>
              {v.produtos.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => v.store?.openProduto(x.id)}>
                    <span className={s.vitrine}>{x.foto ? <Image src={x.foto} alt="" fill sizes="(min-width: 800px) 280px, 45vw" /> : <><Lua className={s.luaArco} /><Duna className={s.dunaArco} /></>}</span>
                    <b>{x.nome}</b>
                    <strong>{semCentavos(x.precoAtual)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {v.sobre ? (
          <section id="sobre" className={`${s.secao} ${s.naNoite} ${s.sobre}`} aria-labelledby="p-sobre">
            <h2 id="p-sobre">Sobre</h2>
            <p>{v.sobre}</p>
            {fotoSobre ? <div className={s.panorama}><Image src={fotoSobre} alt="" fill sizes="(min-width: 1240px) 1240px, 94vw" style={{ objectPosition: props.focoFotoTopo || "50% 40%" }} /></div> : null}
          </section>
        ) : null}

        {temOnde ? (
          <section id="contato" className={`${s.secao} ${s.noPapel}`} aria-labelledby="p-onde">
            <h2 id="p-onde">Onde fica</h2>
            {v.endereco ? <p className={s.endereco}>{v.endereco}</p> : null}
            <p className={s.botoes}>
              {v.mapaHref ? <a href={v.mapaHref} target="_blank" rel="noopener noreferrer" className={s.botao}>Como chegar</a> : null}
              {v.telefoneVisivel && v.whats ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={s.botaoVazado}>{v.telefoneVisivel}</a> : null}
            </p>
            <div className={s.onde} data-mapa={v.lugar && v.dias ? "sim" : undefined}>
              {v.lugar ? <div className={s.mapa}><Mapa {...v.lugar} readOnly className="h-full w-full border-0" /></div> : null}
              <Horarios v={v} className={s.horarios} />
            </div>
          </section>
        ) : null}

        {faqs.length ? (
          <section id="faq" className={`${s.secao} ${s.noPapel}`} aria-labelledby="p-faq">
            <h2 id="p-faq">Dúvidas</h2>
            <div className={s.faq}>{faqs.map((f) => <details key={f.id}><summary>{f.pergunta}</summary><p>{f.resposta}</p></details>)}</div>
          </section>
        ) : null}
      </main>

      <footer className={s.rodape}>
        <p className={s.nomeFim}>{nome}</p>
        {agendar}
        <div className={s.palcoFim}>
          <Lua className={s.luaFim} />
          <Estatua arte="rosto" className={s.rosto} />
          <Duna className={s.dunaFim} />
        </div>
        <div className={s.pe}><Redes redes={v.redes} /><Link href={loginPath}>Entrar</Link></div>
      </footer>
    </div>
  );
}
