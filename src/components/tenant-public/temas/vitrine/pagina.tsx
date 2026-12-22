"use client";

import type { TenantPublicPageProps } from "@/components/tenant-public/types";
import { agrupaServicosEstetica } from "@/lib/estetica-onepage";
import { corTextoLegivel, resolveStoreAccent } from "@/lib/store-accent";
import { contraste } from "@/lib/cor-acessivel";
import { FRASE_MANIFESTO_DEFAULT } from "@/lib/tenant-site-constants";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import { Estrelas, Horarios, Mapa, Redes, semCentavos, tamanhoNoMural, tempoDo, useVitrine } from "./comum";
import b from "./pagina.module.css";
import { useProximoHorario } from "./proximo-horario";

type Classe = (...nomes: string[]) => string;
type Secao = "servicos" | "trabalhos" | "equipe" | "planos" | "avaliacoes" | "produtos" | "sobre" | "contato" | "faq";
export type Ficha = { id: string; rotulo: string; valor: string };
export type Topo = {
  c: Classe;
  nome: string;
  frase: string | null;
  /** Fotos da capa do Meu Site, na ordem. */
  fotos: string[];
  /** Capa e, se faltar, trabalhos e serviços: para topo com várias fotos. */
  acervo: string[];
  foco: string;
  fichas: Ficha[];
  botoes: ReactNode;
  servicos: { id: string; nome: string; preco: string; abrir: () => void }[];
};

const ORDEM: Secao[] = ["servicos", "trabalhos", "equipe", "planos", "avaliacoes", "produtos", "sobre", "contato", "faq"];

/** Foto do topo: a moldura acompanha a proporção do que o dono subiu (em pé ou deitada). */
export function FotoTopo({ c, url, foco }: { c: Classe; url: string; foco: string }) {
  const [forma, setForma] = useState<"pe" | "deitada" | undefined>();
  return (
    <div className={c("palco")} data-forma={forma}>
      <Image src={url} alt="" fill priority sizes="96vw" style={{ objectPosition: foco }} onLoad={(e) => setForma(e.currentTarget.naturalHeight > e.currentTarget.naturalWidth ? "pe" : "deitada")} />
    </div>
  );
}

export function Fichas({ c, fichas }: { c: Classe; fichas: Ficha[] }) {
  if (!fichas.length) return null;
  return (
    <ul className={c("fichas")}>
      {fichas.map((f) => <li key={f.id} data-ficha={f.id}><span>{f.rotulo}</span><strong>{f.valor}</strong></li>)}
    </ul>
  );
}

function Trabalho({ item, c }: { item: ReturnType<typeof useVitrine>["trabalhos"][number]; c: Classe }) {
  const [verAntes, setVerAntes] = useState(false);
  const foto = <Image src={verAntes && item.antes ? item.antes : item.url} alt={item.legenda ?? ""} fill sizes="(min-width: 900px) 50vw, 92vw" />;
  return (
    <>
      {item.abrir ? <button type="button" onClick={item.abrir} aria-label="Ampliar foto">{foto}</button> : <figure>{foto}</figure>}
      {item.antes ? <button type="button" className={c("antes")} style={{ position: "absolute", width: "auto", height: "auto" }} aria-pressed={verAntes} onClick={() => setVerAntes(!verAntes)}>{verAntes ? "Ver depois" : "Ver antes"}</button> : null}
    </>
  );
}

/**
 * Esqueleto dos temas que põem a foto do dono na frente. Cuida dos dados e dos cliques;
 * cada tema entrega o próprio topo, a ordem das seções e o CSS. Seção vazia some.
 */
export function PaginaVitrine({ props, s, fontes, corPadrao, topo, ordem = ORDEM, limite = 6, fotosNoTopo = 1, enfeites, dupla }: {
  props: TenantPublicPageProps;
  s: Record<string, string>;
  fontes: string;
  corPadrao: string;
  topo: (t: Topo) => ReactNode;
  ordem?: Secao[];
  limite?: number;
  /** Fotos recortadas do tema: uma por seção (e no rodapé), montadas com as fotos da capa. */
  enfeites?: (t: { c: Classe; fotos: string[] }) => Partial<Record<Secao | "rodape", ReactNode>>;
  /** No celular, dois cartões de serviço por linha. */
  dupla?: boolean;
  /** Quantas fotos da capa o topo usa; as seguintes vão para o Sobre e os planos. */
  fotosNoTopo?: number;
}) {
  const v = useVitrine(props);
  const [todos, setTodos] = useState(false);
  const { nome, loginPath, planos, faqs = [] } = props;
  const livre = useProximoHorario({
    slug: props.tenantSlug,
    unidadeId: props.unidadeAtivaId,
    servicos: v.servicos,
    ligado: v.podeAgendar && props.agendaAberta !== false,
  });
  const c: Classe = (...nomes) => nomes.map((n) => `${b[n] ?? ""} ${s[n] ?? ""}`).join(" ").trim();

  const enfeite = enfeites?.({ c, fotos: v.fotos }) ?? {};
  const cor = resolveStoreAccent(props.corAccent, corPadrao);
  const estilo = {
    "--cor": cor,
    "--sobre-cor": corTextoLegivel(cor),
    // Letra grande e grossa aceita contraste 3: branco sempre que der.
    "--sobre-cor-grande": contraste("#FFFFFF", cor) >= 3 ? "#FFFFFF" : corTextoLegivel(cor),
    "--letras": Math.max(nome.length, 7),
    "--palavra": Math.max(...nome.split(/\s+/).map((x) => x.length), 5),
  } as CSSProperties;

  const [fotoSobre, fotoPlanos] = v.fotos.slice(fotosNoTopo);
  const servicos = todos || v.servicos.length <= limite + 1 ? v.servicos : v.servicos.slice(0, limite);
  // Com a lista inteira aberta, separa por categoria (a partir de 8 serviços).
  const grupos = todos ? agrupaServicosEstetica(servicos) : [{ categoria: null, itens: servicos }];
  const fraseDoSite = props.fraseManifesto?.trim() || null;
  const temOnde = Boolean(v.endereco || v.dias || v.telefoneVisivel);

  const fichas = [
    v.situacao && { id: "hoje", rotulo: v.situacao, valor: v.detalhe ?? "" },
    livre && { id: "livre", rotulo: "Próximo horário", valor: `${livre.dia}, ${livre.hora}` },
    v.nota && { id: "nota", rotulo: `${v.nota.total} ${v.nota.total === 1 ? "avaliação" : "avaliações"}`, valor: `${v.nota.valor} de 5` },
  ].filter((x): x is Ficha => Boolean(x));

  const botaoAgendar = v.podeAgendar ? (
    <button type="button" className={c("botao")} onClick={() => v.agendar()}>{v.textoAgendar}</button>
  ) : null;
  const botoes = (
    <p className={c("botoes")}>
      {botaoAgendar}
      {v.whats && props.agendaAberta !== false ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={c("botaoVazado")}>WhatsApp</a> : null}
    </p>
  );

  const secoes: Record<Secao, ReactNode> = {
    servicos: v.servicos.length ? (
          <section id="servicos" className={c("secao")} aria-labelledby="v-servicos">
            <h2 id="v-servicos">Serviços</h2>
            {grupos.map((grupo) => (
              <Fragment key={grupo.categoria ?? "todos"}>
                {grupo.categoria ? <h3>{grupo.categoria}</h3> : null}
            <ul className={c("servicos")} data-dupla={dupla ? "sim" : undefined}>
              {enfeite.servicos && grupo === grupos[0] ? <li aria-hidden className={c("mascote")}>{enfeite.servicos}</li> : null}
              {grupo.itens.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => v.agendar({ servicoId: x.id })} data-foto={x.imagemUrl ? "sim" : undefined}>
                    {x.imagemUrl ? <span className={c("janela")} data-janela><Image src={x.imagemUrl} alt="" fill sizes="(min-width: 900px) 420px, 92vw" /></span> : null}
                    <b>{x.nome}</b>
                    {x.descricao ? <span className={c("descricao")}>{x.descricao}</span> : null}
                    <span className={c("preco")}><strong>{semCentavos(x.preco)}</strong><span>{tempoDo(x)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
              </Fragment>
            ))}
            {servicos.length < v.servicos.length ? (
              <button type="button" className={c("botaoVazado", "centro")} onClick={() => setTodos(true)}>Ver os {v.servicos.length} serviços</button>
            ) : null}
          </section>
        ) : null,
    trabalhos: v.trabalhos.length ? (
          <section id="trabalhos" className={c("secao", "escura")} aria-labelledby="v-trabalhos">
            <h2 id="v-trabalhos">Trabalhos</h2>
            {enfeite.trabalhos}
            <ul className={c("mural")} data-poucos={v.trabalhos.length < 4 ? "sim" : undefined}>
              {v.trabalhos.map((x, i) => (
                <li key={x.id} data-tamanho={tamanhoNoMural(i, v.trabalhos.length)}>
                  <Trabalho item={x} c={c} />
                </li>
              ))}
            </ul>
          </section>
        ) : null,
    equipe: v.equipe.length ? (
          <section id="equipe" className={c("secao")} aria-labelledby="v-equipe">
            <h2 id="v-equipe">Equipe</h2>
            {enfeite.equipe}
            <ul className={c("equipe")}>
              {v.equipe.map((pro) => (
                <li key={pro.id}>
                  <button type="button" onClick={() => v.agendar({ profissionalId: pro.id, pularProfissional: true })}>
                    <span className={c("retrato")}>{pro.foto ? <Image src={pro.foto} alt="" fill sizes="(min-width: 900px) 420px, 92vw" /> : <i aria-hidden>{pro.nome.charAt(0)}</i>}</span>
                    <span className={c("placa")}><b>{pro.nome}</b>{pro.especialidade ? <span>{pro.especialidade}</span> : null}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
    planos: planos.length ? (
          <section id="planos" className={c("secao", "naCor")} aria-labelledby="v-planos">
            <h2 id="v-planos">{props.unidadeNicho === "ESTETICA" ? "Pacotes" : "Planos"}</h2>
            {enfeite.planos}
            {fotoPlanos ? <div className={c("faixa")}><Image src={fotoPlanos} alt="" fill sizes="96vw" /></div> : null}
            <ul className={c("planos")} data-foto={fotoPlanos ? "sim" : undefined}>
              {planos.map((pl) => {
                const href = v.planoHref(pl.nome, pl.preco);
                return (
                  <li key={pl.id}>
                    <b>{pl.nome}</b>
                    <span>{pl.descricao || pl.servicos.map((x) => x.nome).join(", ")}</span>
                    <strong>{semCentavos(pl.preco)}</strong>
                    {href ? <a href={href} target="_blank" rel="noopener noreferrer" className={c("botao")}>{props.unidadeNicho === "ESTETICA" ? "Quero este" : "Assinar"}</a> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
    avaliacoes: v.comentarios.length ? (
          <section id="avaliacoes" className={c("secao")} aria-labelledby="v-avaliacoes">
            <h2 id="v-avaliacoes">Avaliações</h2>
            {enfeite.avaliacoes}
            <div className={c("falas")}>
              {v.comentarios.map((a) => (
                <figure key={a.id}>
                  <Estrelas nota={a.nota} className={c("estrelas")} />
                  <blockquote>{a.comentario}</blockquote>
                  <figcaption>{a.autorNome}</figcaption>
                </figure>
              ))}
            </div>
            {v.store && v.nota && v.nota.total > v.comentarios.length ? (
              <button type="button" className={c("botaoVazado", "centro")} onClick={v.store.openAvaliacoes}>Ver todas</button>
            ) : null}
          </section>
        ) : null,
    produtos: v.produtos.length ? (
          <section id="produtos" className={c("secao")} aria-labelledby="v-produtos">
            <h2 id="v-produtos">Produtos</h2>
            {enfeite.produtos}
            <ul className={c("produtos")}>
              {v.produtos.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => v.store?.openProduto(x.id)}>
                    <span className={c("vitrine")}>{x.foto ? <Image src={x.foto} alt="" fill sizes="(min-width: 900px) 250px, 45vw" /> : null}</span>
                    <b>{x.nome}</b>
                    <strong>{semCentavos(x.precoAtual)}</strong>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
    sobre: v.sobre ? (
          <section id="sobre" className={c("secao", "sobre")} aria-labelledby="v-sobre">
            <h2 id="v-sobre">Sobre</h2>
            {enfeite.sobre}
            <p>{v.sobre}</p>
            {fotoSobre ? <div className={c("faixa")}><Image src={fotoSobre} alt="" fill sizes="96vw" /></div> : null}
          </section>
        ) : null,
    contato: temOnde ? (
          <section id="contato" className={c("secao")} aria-labelledby="v-onde">
            <h2 id="v-onde">Onde fica</h2>
            {enfeite.contato}
            {v.endereco ? <p className={c("endereco")}>{v.endereco}</p> : null}
            <p className={c("botoes")}>
              {v.mapaHref ? <a href={v.mapaHref} target="_blank" rel="noopener noreferrer" className={c("botao")}>Como chegar</a> : null}
              {v.telefoneVisivel && v.whats ? <a href={v.whats} target="_blank" rel="noopener noreferrer" className={c("botaoVazado")}>{v.telefoneVisivel}</a> : null}
            </p>
            {v.lugar ? <div className={c("mapa")}><Mapa {...v.lugar} readOnly className="h-full w-full border-0" /></div> : null}
            {v.dias ? <div className={c("quadro")} data-mapa={v.lugar ? "sim" : undefined}><Horarios v={v} className={c("horarios")} /></div> : null}
          </section>
        ) : null,
    faq: faqs.length ? (
          <section id="faq" className={c("secao")} aria-labelledby="v-faq">
            <h2 id="v-faq">Dúvidas</h2>
            {enfeite.faq}
            <div className={c("faq")}>{faqs.map((f) => <details key={f.id}><summary>{f.pergunta}</summary><p>{f.resposta}</p></details>)}</div>
          </section>
        ) : null,
  };

  return (
    <div className={`${fontes} ${c("root")}`} style={estilo}>
      <header className={c("cabeca")}>
        <a href="#topo" className={c("marca")}>
          {props.logo ? <Image src={props.logo} alt="" width={44} height={44} /> : null}
          <span>{nome}</span>
        </a>
        <nav aria-label="Seções">
          {v.servicos.length ? <a href="#servicos">Serviços</a> : null}
          {v.trabalhos.length ? <a href="#trabalhos">Trabalhos</a> : null}
          {v.equipe.length ? <a href="#equipe">Equipe</a> : null}
          {temOnde ? <a href="#contato">Onde fica</a> : null}
        </nav>
        <Link href={loginPath} className={c("entrar")}>Entrar</Link>
      </header>
      <section id="topo" className={c("topo")} data-foto={v.fotos.length ? "sim" : undefined}>
        {topo({
          c,
          // O travessão fica preso à palavra de antes: nunca abre linha sozinho.
          nome: nome.replace(/\s+([—–|-])\s+/g, "\u00a0$1 "),
          frase: fraseDoSite === FRASE_MANIFESTO_DEFAULT ? null : fraseDoSite,
          fotos: v.fotos,
          acervo: [...new Set([...v.fotos, ...v.trabalhos.map((x) => x.url), ...v.servicos.flatMap((x) => x.imagemUrl ?? [])])],
          foco: props.focoFotoTopo || "50% 35%",
          fichas,
          botoes,
          servicos: v.servicos.map((x) => ({ id: x.id, nome: x.nome, preco: semCentavos(x.preco), abrir: () => v.agendar({ servicoId: x.id }) })),
        })}
      </section>
      <main>{ordem.map((n) => <Fragment key={n}>{secoes[n]}</Fragment>)}</main>
      <footer className={c("rodape")}>
        {enfeite.rodape}
        <p>{nome}</p>
        {botaoAgendar}
        <div><Redes redes={v.redes} /><Link href={loginPath}>Entrar</Link></div>
      </footer>
    </div>
  );
}
