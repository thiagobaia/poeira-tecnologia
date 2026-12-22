"use client";

import { useStoreInteractivityOptional } from "@/components/store/store-interactivity";
import { SOCIAL_ICONS } from "@/components/tenant-public/social-icons";
import { ClassicoAgendamento } from "@/components/tenant-public/temas/classico-agendamento";
import { UnidadeFloatWidget } from "@/components/tenant-public/unidade-float-widget";
import { archivo } from "@/components/tenant-public/temas/classico-fonte";
import type {
  AvaliacaoPublica,
  PortfolioItemPublico,
  ServicoPublico,
  TenantPublicPageProps,
} from "@/components/tenant-public/types";
import { formatarData, formatarMoeda, tempoDoServico } from "@/lib/format";
import { isNichoPetshop } from "@/lib/nicho";
import { resolverRedesSociaisPublicas } from "@/lib/redes-sociais";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import s from "./tema-classico.module.css";

const notaFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** "R$ 85,50" → "85,50"; "R$ 45,00" → "45". */
export function valorSemMoeda(valor: number | string) {
  return formatarMoeda(valor)
    .replace(/^R\$\s?/, "")
    .replace(/,00$/, "");
}

export function precoCurto(valor: number | string) {
  return `R$ ${valorSemMoeda(valor)}`;
}

function textoAvaliacoes(total: number) {
  return `${total} ${total === 1 ? "avaliação" : "avaliações"}`;
}

function periodoPlano(duracaoDias: number) {
  if (duracaoDias >= 28 && duracaoDias <= 31) return "/mês";
  if (duracaoDias === 7) return "/semana";
  if (duracaoDias >= 360 && duracaoDias <= 366) return "/ano";
  return `/${duracaoDias} dias`;
}

/** A maior palavra limita o tamanho do nome para nunca estourar a largura. */
function estiloNome(nome: string): CSSProperties {
  const maiorPalavra = Math.max(...nome.split(/\s+/).map((p) => p.length), 1);
  return { "--maior-palavra": maiorPalavra } as CSSProperties;
}

function tamanhoNome(nome: string) {
  const n = nome.trim().length;
  return n <= 14 ? s.nomeG : n <= 24 ? s.nomeM : s.nomeP;
}

/** Primeira frase em destaque; o resto vira o corpo. */
function separarSobre(texto: string) {
  const match = texto.match(/^(.+?[.!?])(\s+|$)([\s\S]*)$/);
  if (!match) return { frase: texto, resto: "" };
  return { frase: match[1], resto: match[3].trim() };
}

function IconWhatsApp() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

function Estrelas({ nota, className }: { nota: number; className?: string }) {
  const cheias = Math.round(nota);
  return (
    <span className={`${s.estrelas} ${className ?? ""}`} role="img" aria-label={`${nota} de 5 estrelas`}>
      {"★".repeat(cheias)}
      <span className={s.estrelasVazias}>{"★".repeat(5 - cheias)}</span>
    </span>
  );
}

function Titulo({ id, children, className }: { id: string; children: string; className?: string }) {
  return (
    <h2 id={id} className={`${s.titulo} ${className ?? ""}`}>
      {children}
    </h2>
  );
}

/* ---------- Serviços ---------- */

function economiaDoCombo(servico: ServicoPublico, todos: ServicoPublico[]) {
  const ids = servico.comboServicoIds ?? [];
  if (ids.length === 0) return null;
  const componentes = ids
    .map((id) => todos.find((sv) => sv.id === id))
    .filter((sv): sv is ServicoPublico => Boolean(sv));
  if (componentes.length !== ids.length) return null;
  const soma = componentes.reduce((acc, sv) => acc + Number(sv.preco), 0);
  const economia = soma - Number(servico.preco);
  return economia > 0 ? economia : null;
}

function LinhaServico({
  servico,
  todos,
  onAgendar,
}: {
  servico: ServicoPublico;
  todos: ServicoPublico[];
  onAgendar: () => void;
}) {
  const economia = economiaDoCombo(servico, todos);
  const sub = [tempoDoServico(servico), servico.descricao?.trim()]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <button type="button" className={s.servico} onClick={onAgendar}>
        <span className={s.servicoTexto}>
          <span className={s.servicoNome}>{servico.nome}</span>
          {sub ? <span className={s.servicoSub}>{sub}</span> : null}
          {economia ? <span className={s.selo}>Economiza {precoCurto(economia)}</span> : null}
        </span>
        <span className={s.preco}>
          <sup className={s.precoMoeda}>R$</sup>
          {valorSemMoeda(servico.preco)}
        </span>
      </button>
    </li>
  );
}

/* ---------- Trabalhos ---------- */

type ItemTrabalho =
  | { tipo: "portfolio"; item: PortfolioItemPublico }
  | { tipo: "galeria"; url: string; indice: number };

function FotoTrabalho({
  trabalho,
  onAbrirGaleria,
}: {
  trabalho: ItemTrabalho;
  onAbrirGaleria?: (i: number) => void;
}) {
  const [antes, setAntes] = useState(false);
  if (trabalho.tipo === "galeria") {
    return (
      <button
        type="button"
        className={s.trabalho}
        onClick={() => onAbrirGaleria?.(trabalho.indice)}
        disabled={!onAbrirGaleria}
        aria-label={`Ampliar foto ${trabalho.indice + 1}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={trabalho.url} alt="" className={s.trabalhoFoto} loading="lazy" decoding="async" />
      </button>
    );
  }
  const { item } = trabalho;
  const temAntes = Boolean(item.fotoAntes);
  const foto = antes && item.fotoAntes ? item.fotoAntes : item.fotoDepois;
  const legenda = item.titulo || item.servicoNome;
  return (
    <button
      type="button"
      className={s.trabalho}
      onClick={() => temAntes && setAntes((v) => !v)}
      aria-label={temAntes ? (antes ? "Ver depois" : "Ver antes") : (legenda ?? "Trabalho")}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={foto} alt={legenda ?? "Trabalho"} className={s.trabalhoFoto} loading="lazy" decoding="async" />
      {temAntes ? <span className={s.trabalhoSelo}>{antes ? "Antes" : "Depois"}</span> : null}
      {legenda ? <span className={s.trabalhoLegenda}>{legenda}</span> : null}
    </button>
  );
}

function Trabalhos({
  itens,
  onAbrirGaleria,
}: {
  itens: ItemTrabalho[];
  onAbrirGaleria?: (i: number) => void;
}) {
  const trilho = useRef<HTMLUListElement>(null);
  const [atual, setAtual] = useState(0);

  useEffect(() => {
    const el = trilho.current;
    if (!el) return;
    const onScroll = () => {
      const largura = el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth;
      setAtual(Math.min(itens.length - 1, Math.round(el.scrollLeft / Math.max(1, largura))));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [itens.length]);

  function ir(delta: number) {
    const el = trilho.current;
    if (!el) return;
    const largura = el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth;
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: delta * largura, behavior: reduzir ? "auto" : "smooth" });
  }

  const dois = (n: number) => String(n).padStart(2, "0");

  return (
    <>
      <ul ref={trilho} className={s.trilho}>
        {itens.map((t) => (
          <li key={t.tipo === "galeria" ? `g-${t.url}` : t.item.id} className={s.trilhoItem}>
            <FotoTrabalho trabalho={t} onAbrirGaleria={onAbrirGaleria} />
          </li>
        ))}
      </ul>
      {itens.length > 1 ? (
        <div className={s.trilhoBarra}>
          <button type="button" className={s.trilhoSeta} onClick={() => ir(-1)} aria-label="Foto anterior" disabled={atual === 0}>
            ←
          </button>
          <span className={s.trilhoContador} aria-live="polite">
            {dois(atual + 1)} / {dois(itens.length)}
          </span>
          <button
            type="button"
            className={s.trilhoSeta}
            onClick={() => ir(1)}
            aria-label="Próxima foto"
            disabled={atual >= itens.length - 1}
          >
            →
          </button>
        </div>
      ) : null}
    </>
  );
}

/* ---------- Avaliações ---------- */

function Avaliacao({ avaliacao, grande }: { avaliacao: AvaliacaoPublica; grande?: boolean }) {
  return (
    <figure className={grande ? s.citacao : s.avaliacao}>
      <Estrelas nota={avaliacao.nota} className={s.avaliacaoEstrelas} />
      <blockquote className={grande ? s.citacaoTexto : s.avaliacaoTexto}>“{avaliacao.comentario}”</blockquote>
      <figcaption className={s.avaliacaoAutor}>
        {avaliacao.autorNome} · {formatarData(avaliacao.criadaEm)}
      </figcaption>
      {avaliacao.resposta ? (
        <p className={s.avaliacaoResposta}>
          <strong>Resposta:</strong> {avaliacao.resposta}
        </p>
      ) : null}
    </figure>
  );
}

export function TemaClassico({
  nome,
  sobre,
  sobreEhPadrao,
  logo,
  fotoCapa,
  fotosHero,
  fotosDoNegocio,
  focoFotoTopo,
  fotoTopoLarga = true,
  endereco,
  bairro,
  cidade,
  latitude,
  longitude,
  enderecoFormatado,
  telefone,
  instagram,
  facebook,
  tiktok,
  youtube,
  siteUrl,
  horarioFuncionamento,
  funcionamento,
  notaResumo,
  loginPath,
  profissionais,
  servicos,
  produtos,
  planos,
  avaliacoes,
  faqs = [],
  galeriaFotos = [],
  portfolioItens = [],
  mostrarProfissionais,
  mostrarServicos,
  mostrarAvaliacoes,
  mostrarEndereco,
  mostrarTelefone,
  mostrarWhatsapp,
  mostrarRedesSociais,
  unidadeNicho,
  agendaAberta = true,
  unidadesDisponiveis,
  unidadeAtivaId,
  painelPath,
}: TenantPublicPageProps) {
  const store = useStoreInteractivityOptional();
  const [profissionalId, setProfissionalId] = useState<string | null>(null);
  const [categoria, setCategoria] = useState("");
  const agendamentoProprio = !isNichoPetshop(unidadeNicho);

  const fotos = fotosDoNegocio ?? fotosHero;
  const fotoTopo = fotoCapa?.trim() || fotos.find((url) => url.trim().length > 0) || null;

  const resumoNota =
    notaResumo ??
    (avaliacoes.length > 0
      ? {
          media: avaliacoes.reduce((acc, a) => acc + a.nota, 0) / avaliacoes.length,
          total: avaliacoes.length,
        }
      : null);
  const exibirAvaliacoes = Boolean(mostrarAvaliacoes && avaliacoes.length > 0 && resumoNota);

  const telefoneVisivel = mostrarTelefone && telefone?.trim() ? telefone.trim() : null;
  const whatsappHref =
    telefone?.trim() && (mostrarWhatsapp || mostrarTelefone)
      ? buildWhatsAppLink(telefone, "Olá! Vi o site de vocês e gostaria de agendar.")
      : null;
  const enderecoVisivel = mostrarEndereco ? (enderecoFormatado ?? endereco)?.trim() || null : null;
  const enderecoCadastrado = mostrarEndereco ? (endereco ?? enderecoFormatado)?.trim() || null : null;
  const mapaHref = !mostrarEndereco
    ? null
    : latitude !== null && longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
      : enderecoVisivel
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoVisivel)}`
        : null;
  const redes = mostrarRedesSociais
    ? resolverRedesSociaisPublicas({ instagram, facebook, tiktok, youtube, siteUrl })
    : [];
  const instagramRede = redes.find((r) => r.tipo === "instagram") ?? null;
  const outrasRedes = redes.filter((r) => r.tipo !== "instagram");
  const local = mostrarEndereco
    ? [bairro?.trim(), cidade?.trim()].filter((v): v is string => Boolean(v))
    : [];

  const [statusValor, ...statusResto] = (funcionamento?.status ?? "").split(" · ");
  const aberto = statusValor === "Aberto";

  const sobreTexto = sobre?.trim() ?? "";
  const exibirSobre = Boolean(sobreTexto) && !sobreEhPadrao && !/^bem-vind/i.test(sobreTexto);
  const { frase: sobreFrase, resto: sobreResto } = separarSobre(sobreTexto);

  const exibirServicos = mostrarServicos && servicos.length > 0;
  const exibirProfissionais = mostrarProfissionais && profissionais.length > 0;
  const categorias = [...new Set(servicos.map((sv) => sv.categoria?.trim() || ""))];
  const comCategorias = categorias.length > 1;
  const grupos = categorias
    .filter((c) => !categoria || c === categoria)
    .map((c) => ({
      categoria: c,
      itens: servicos.filter((sv) => (sv.categoria?.trim() || "") === c),
    }));

  const trabalhos: ItemTrabalho[] = [
    ...portfolioItens.map((item) => ({ tipo: "portfolio" as const, item })),
    ...galeriaFotos.map((url, indice) => ({ tipo: "galeria" as const, url, indice })),
  ];

  const comComentario = avaliacoes.filter((a) => a.comentario.trim());
  const citacao = comComentario.find((a) => a.nota === 5) ?? comComentario[0] ?? null;
  const outrasAvaliacoes = comComentario.filter((a) => a !== citacao).slice(0, 2);

  const temOndeFica = Boolean(
    enderecoVisivel || telefoneVisivel || funcionamento || horarioFuncionamento || outrasRedes.length,
  );
  const nav = [
    exibirServicos ? { id: "servicos", label: "Serviços" } : null,
    exibirProfissionais ? { id: "equipe", label: "Equipe" } : null,
    trabalhos.length > 0 ? { id: "trabalhos", label: "Trabalhos" } : null,
    exibirAvaliacoes ? { id: "avaliacoes", label: "Avaliações" } : null,
    temOndeFica ? { id: "contato", label: "Onde fica" } : null,
  ].filter((item): item is { id: string; label: string } => Boolean(item));

  // Várias unidades: o seletor mora no header (nunca flutua sobre o conteúdo).
  const seletorUnidade = (classeBotao: string) =>
    unidadeAtivaId && (unidadesDisponiveis?.length ?? 0) > 1 ? (
      <UnidadeFloatWidget
        embutido
        classeBotao={classeBotao}
        unidadeNome={nome}
        unidadeNicho={unidadeNicho ?? "BARBEARIA"}
        logo={logo}
        cidade={unidadesDisponiveis?.find((u) => u.id === unidadeAtivaId)?.cidade ?? null}
        endereco={endereco}
        horarioFuncionamento={horarioFuncionamento}
        painelPath={painelPath ?? "/painel"}
        unidadeAtivaId={unidadeAtivaId}
        unidadesDisponiveis={unidadesDisponiveis}
      />
    ) : null;

  // Sem serviço com preço ou horário, o agendamento vira conversa no WhatsApp.
  const textoAgendar = agendaAberta ? "Agendar horário →" : "Agendar pelo WhatsApp →";
  // Sem agenda e sem WhatsApp não há botão de agendar (nada que não funcione).
  const podeAgendar = store ? store.podeAgendar : true;

  /** Abre o agendamento com o serviço tocado já marcado (o cliente escolhe o resto). */
  function agendar(servico?: ServicoPublico) {
    if (!store) {
      window.location.assign(loginPath);
      return;
    }
    if (servico) {
      store.setWhatsappMensagem(
        `Olá! Gostaria de agendar ${servico.nome} (${formatarMoeda(servico.preco)}).`,
      );
    }
    store.openAgendamento({ servicoId: servico?.id });
  }

  /** Tocar no profissional abre o agendamento com ele já escolhido. */
  function escolherProfissional(id: string) {
    setProfissionalId(id);
    if (!store) {
      window.location.assign(loginPath);
      return;
    }
    store.openAgendamento({ profissionalId: id, pularProfissional: true });
  }

  type Celula = { chave: string; valor: string; legenda: string; href?: string };
  const celulas: Celula[] = [];
  if (funcionamento?.status) {
    celulas.push({ chave: "status", valor: statusValor, legenda: statusResto.join(" · ") });
  }
  if (exibirAvaliacoes && resumoNota) {
    celulas.push({
      chave: "nota",
      valor: `★ ${notaFormatter.format(resumoNota.media)}`,
      legenda: textoAvaliacoes(resumoNota.total),
      href: "#avaliacoes",
    });
  }
  if (local.length > 0) {
    celulas.push({ chave: "local", valor: local[0], legenda: local[1] ?? "" });
  }
  if (telefoneVisivel && whatsappHref) {
    celulas.push({ chave: "telefone", valor: telefoneVisivel, legenda: "WhatsApp", href: whatsappHref });
  }
  const celulasCelular = celulas.filter((c) => c.chave !== "telefone").length;

  const heroComFoto = Boolean(fotoTopo);

  return (
    <div className={`${archivo.className} ${s.root}`}>
      {/* Celular: barra de 52px. Computador: header fixo de 72px. */}
      <header className={s.barraTopo}>
        {instagramRede ? (
          <a
            href={instagramRede.url}
            target="_blank"
            rel="noopener noreferrer"
            className={s.barraTopoIcone}
            aria-label="Instagram"
          >
            {SOCIAL_ICONS.instagram({ width: 20, height: 20 })}
          </a>
        ) : (
          <span className={s.barraTopoVazio} aria-hidden />
        )}
        <span className={s.barraTopoNome}>{nome}</span>
        {whatsappHref ? (
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={s.barraTopoIcone} aria-label="WhatsApp">
            <IconWhatsApp />
          </a>
        ) : (
          <span className={s.barraTopoVazio} aria-hidden />
        )}
      </header>
      {seletorUnidade(s.barraUnidade) ? (
        <div className={s.barraUnidadeFaixa}>{seletorUnidade(s.barraUnidade)}</div>
      ) : null}

      <header className={s.headerComputador}>
        <span className={s.headerNome}>
          {logo ? <Image src={logo} alt={nome} width={160} height={40} className={s.headerLogo} /> : nome}
        </span>
        <nav className={s.headerNav} aria-label="Seções">
          {nav.map((item) => (
            <a key={item.id} href={`#${item.id}`}>
              {item.label}
            </a>
          ))}
        </nav>
        <span className={s.headerAcoes}>
          {seletorUnidade(s.headerUnidade)}
          {whatsappHref ? (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={s.headerWhats} aria-label="WhatsApp">
              <IconWhatsApp />
            </a>
          ) : null}
          {podeAgendar ? (
            <button type="button" className={s.headerAgendar} onClick={() => agendar()}>
              {textoAgendar}
            </button>
          ) : null}
        </span>
      </header>

      <section
        className={s.hero}
        data-foto={heroComFoto ? "sim" : "nao"}
        data-foto-larga={heroComFoto && fotoTopoLarga ? "sim" : "nao"}
      >
        {fotoTopo ? (
          <div className={s.heroFoto}>
            <Image
              src={fotoTopo}
              alt=""
              fill
              priority
              sizes="100vw"
              className={s.heroImagem}
              style={{ objectPosition: focoFotoTopo || "50% 40%" }}
            />
            <span className={s.heroGradiente} aria-hidden />
          </div>
        ) : null}
        <h1 className={`${s.nome} ${tamanhoNome(nome)}`} style={estiloNome(nome)}>
          {nome}
        </h1>
      </section>

      {celulas.length > 0 ? (
        <div
          className={s.status}
          style={
            {
              "--colunas": Math.max(1, celulasCelular),
              "--colunas-computador": celulas.length,
            } as CSSProperties
          }
        >
          {celulas.map((c) => {
            const classeValor =
              c.chave === "nota"
                ? s.statusNota
                : c.chave === "status"
                  ? aberto
                    ? s.statusAberto
                    : s.statusFechado
                  : "";
            const conteudo = (
              <>
                <span className={`${s.statusValor} ${classeValor}`}>{c.valor}</span>
                {c.legenda ? <span className={s.statusLegenda}>{c.legenda}</span> : null}
              </>
            );
            const classe = `${s.statusCelula} ${c.chave === "telefone" ? s.soComputador : ""}`;
            if (!c.href) {
              return (
                <div key={c.chave} className={classe}>
                  {conteudo}
                </div>
              );
            }
            return c.href.startsWith("http") ? (
              <a key={c.chave} href={c.href} target="_blank" rel="noopener noreferrer" className={classe}>
                {conteudo}
              </a>
            ) : (
              <a key={c.chave} href={c.href} className={classe}>
                {conteudo}
              </a>
            );
          })}
        </div>
      ) : null}

      {whatsappHref || mapaHref ? (
        <div className={s.acoes}>
          {whatsappHref ? (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={s.acao}>
              WhatsApp
            </a>
          ) : null}
          {mapaHref ? (
            <a href={mapaHref} target="_blank" rel="noopener noreferrer" className={s.acao}>
              Como chegar
            </a>
          ) : null}
        </div>
      ) : null}

      <main>
        {exibirServicos ? (
          <section id="servicos" aria-labelledby="t-servicos" className={`${s.secao} ${s.faixa}`}>
            <Titulo id="t-servicos" className={s.tituloServicos}>
              Serviços
            </Titulo>
            <p className={s.subtitulo}>
              {servicos.length} {servicos.length === 1 ? "opção" : "opções"} · toque para ver os horários
            </p>
            {comCategorias ? (
              <div className={s.segmentos} role="group" aria-label="Categorias">
                {["", ...categorias.filter(Boolean)].map((c) => (
                  <button
                    key={c || "_todos"}
                    type="button"
                    className={s.segmento}
                    aria-pressed={categoria === c}
                    onClick={() => setCategoria(c)}
                  >
                    {c || "Todos"}
                  </button>
                ))}
              </div>
            ) : null}
            <div className={s.grupos} data-colunas={grupos.length > 1 ? "sim" : "nao"}>
              {grupos.map((grupo) => (
                <div key={grupo.categoria || "_"} className={s.grupo}>
                  {comCategorias && grupo.categoria ? (
                    <h3 className={s.grupoRotulo}>
                      <span>{grupo.categoria}</span>
                    </h3>
                  ) : null}
                  <ul className={s.listaServicos}>
                    {grupo.itens.map((servico) => (
                      <LinhaServico
                        key={servico.id}
                        servico={servico}
                        todos={servicos}
                        onAgendar={() => agendar(servico)}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {planos.length > 0 || produtos.length > 0 ? (
          <section id="planos" aria-labelledby="t-planos" className={`${s.secao} ${s.faixa} ${s.secaoColada}`}>
            <Titulo id="t-planos" className={s.tituloMedio}>
              {planos.length > 0 ? "Planos" : "Produtos"}
            </Titulo>
            <ul className={`${s.listaServicos} ${s.listaEstreita}`}>
              {planos.map((plano) => {
                const href = telefone?.trim()
                  ? buildWhatsAppLink(telefone, `Olá! Quero assinar o plano ${plano.nome} (${formatarMoeda(plano.preco)}).`)
                  : null;
                const sub = [
                  plano.limiteUsos == null ? "Uso livre" : `${plano.limiteUsos} usos`,
                  plano.servicos.map((sv) => sv.nome).join(", "),
                ]
                  .filter(Boolean)
                  .join(" · ");
                const corpo = (
                  <>
                    <span className={s.servicoTexto}>
                      <span className={s.servicoNome}>{plano.nome}</span>
                      <span className={s.servicoSub}>{sub}</span>
                      {href ? <span className={s.servicoAcao}>Assinar pelo WhatsApp →</span> : null}
                    </span>
                    <span className={s.preco}>
                      <sup className={s.precoMoeda}>R$</sup>
                      {valorSemMoeda(plano.preco)}
                      <span className={s.precoPeriodo}>{periodoPlano(plano.duracaoDias)}</span>
                    </span>
                  </>
                );
                return (
                  <li key={plano.id}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" className={s.servico}>
                        {corpo}
                      </a>
                    ) : (
                      <div className={s.servico}>{corpo}</div>
                    )}
                  </li>
                );
              })}
              {produtos.map((produto) => (
                <li key={produto.id}>
                  <button
                    type="button"
                    className={s.servico}
                    onClick={() => {
                      if (!store) return;
                      store.setWhatsappMensagem(
                        `Olá! Gostaria de comprar: ${produto.nome} (${formatarMoeda(produto.precoAtual)}).`,
                      );
                      store.openProduto(produto.id);
                    }}
                  >
                    <span className={s.servicoTexto}>
                      <span className={s.servicoNome}>{produto.nome}</span>
                      {produto.emPromocao ? (
                        <span className={s.servicoSub}>
                          De <del>{precoCurto(produto.precoVenda)}</del>
                        </span>
                      ) : null}
                    </span>
                    <span className={s.preco}>
                      <sup className={s.precoMoeda}>R$</sup>
                      {valorSemMoeda(produto.precoAtual)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {exibirProfissionais ? (
          <section id="equipe" aria-labelledby="t-equipe" className={s.secao}>
            <Titulo id="t-equipe" className={s.tituloEquipe}>
              Quem atende
            </Titulo>
            <ul className={s.equipe}>
              {profissionais.map((pro) => (
                <li key={pro.id}>
                  <button
                    type="button"
                    className={s.pro}
                    aria-pressed={profissionalId === pro.id}
                    onClick={() => escolherProfissional(pro.id)}
                  >
                    <span className={s.proFoto}>
                      {pro.foto ? (
                        <Image src={pro.foto} alt="" fill sizes="(min-width: 1024px) 280px, 33vw" className={s.proImagem} />
                      ) : (
                        <span className={s.proInicial} aria-hidden>
                          {pro.nome.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </span>
                    <span className={s.proNome}>{pro.nome}</span>
                    {pro.especialidade ? <span className={s.proFuncao}>{pro.especialidade}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {trabalhos.length > 0 ? (
          <section id="trabalhos" aria-labelledby="t-trabalhos" className={`${s.secao} ${s.secaoTrabalhos}`}>
            <Titulo id="t-trabalhos" className={s.tituloMedio}>
              Trabalhos
            </Titulo>
            <Trabalhos itens={trabalhos} onAbrirGaleria={store ? store.openGaleria : undefined} />
          </section>
        ) : null}

        {exibirAvaliacoes && resumoNota ? (
          <section id="avaliacoes" aria-labelledby="t-avaliacoes" className={`${s.secao} ${s.destaqueFundo}`}>
            <h2 id="t-avaliacoes" className={s.srOnly}>
              Avaliações
            </h2>
            <p className={s.media}>{notaFormatter.format(resumoNota.media)}</p>
            <Estrelas nota={resumoNota.media} className={s.mediaEstrelas} />
            <p className={s.mediaTotal}>{textoAvaliacoes(resumoNota.total)}</p>
            {citacao ? (
              <div className={s.avaliacoes}>
                <Avaliacao avaliacao={citacao} grande />
                {outrasAvaliacoes.map((a) => (
                  <Avaliacao key={a.id} avaliacao={a} />
                ))}
              </div>
            ) : null}
            {store && resumoNota.total > 1 ? (
              <button type="button" className={s.lerTodas} onClick={store.openAvaliacoes}>
                Ler as {resumoNota.total} avaliações →
              </button>
            ) : null}
          </section>
        ) : null}

        {temOndeFica ? (
          <section id="contato" aria-labelledby="t-onde" className={`${s.secao} ${s.faixa}`}>
            <Titulo id="t-onde" className={s.tituloMedio}>
              Onde fica
            </Titulo>
            <div className={s.ondeGrid}>
              <div className={s.ondeEndereco}>
                {enderecoVisivel ? <p className={s.endereco}>{enderecoVisivel}</p> : null}
                {local.length > 0 ? <p className={s.enderecoLocal}>{local.join(" · ")}</p> : null}
                {mapaHref || (telefoneVisivel && whatsappHref) ? (
                  <div className={s.ondeBotoes}>
                    {mapaHref ? (
                      <a href={mapaHref} target="_blank" rel="noopener noreferrer" className={s.ondeBotao}>
                        Abrir no mapa
                      </a>
                    ) : null}
                    {telefoneVisivel && whatsappHref ? (
                      <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={s.ondeBotao}>
                        {telefoneVisivel}
                      </a>
                    ) : null}
                  </div>
                ) : null}
                {outrasRedes.length > 0 ? (
                  <ul className={s.redes}>
                    {outrasRedes.map((rede) => {
                      const Icone = SOCIAL_ICONS[rede.tipo];
                      return (
                        <li key={rede.tipo}>
                          <a href={rede.url} target="_blank" rel="noopener noreferrer" className={s.rede} aria-label={rede.label}>
                            <Icone width={22} height={22} />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
              {funcionamento ? (
                <table className={s.horarios}>
                  <caption className={s.srOnly}>Horários</caption>
                  <tbody>
                    {funcionamento.dias.map((dia) => (
                      <tr key={dia.dia} className={dia.dia === funcionamento.hoje ? s.hoje : undefined}>
                        <th scope="row">
                          {dia.nome.replace("-feira", "")}
                          {dia.dia === funcionamento.hoje ? <span className={s.srOnly}> (hoje)</span> : null}
                        </th>
                        <td>{dia.texto}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : horarioFuncionamento ? (
                <p className={s.enderecoLocal}>{horarioFuncionamento}</p>
              ) : null}
            </div>
          </section>
        ) : null}

        {exibirSobre ? (
          <section id="sobre" aria-labelledby="t-sobre" className={s.secao}>
            <h2 id="t-sobre" className={s.srOnly}>
              Sobre
            </h2>
            <p className={s.sobreFrase}>{sobreFrase}</p>
            {sobreResto ? <p className={s.sobreResto}>{sobreResto}</p> : null}
          </section>
        ) : null}

        {faqs.length > 0 ? (
          <section id="faq" aria-labelledby="t-faq" className={`${s.secao} ${s.secaoDuvidas}`}>
            <Titulo id="t-faq" className={s.tituloMedio}>
              Dúvidas
            </Titulo>
            <div className={s.faq}>
              {faqs.map((faq) => (
                <details key={faq.id} className={s.faqItem}>
                  <summary className={s.faqPergunta}>
                    <span>{faq.pergunta}</span>
                    <span className={s.faqMais} aria-hidden />
                  </summary>
                  <p className={s.faqResposta}>{faq.resposta}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}
      </main>

      <footer className={s.rodape}>
        <div className={s.rodapeEndereco}>
          {enderecoCadastrado ? <p>{enderecoCadastrado}</p> : null}
          {telefoneVisivel ? <p>{telefoneVisivel}</p> : null}
        </div>
        <p className={s.rodapeNome}>{nome}</p>
        <p className={s.rodapeLinks}>
          <Link href={loginPath}>Entrar</Link>
          <span aria-hidden>·</span>
          <a href="https://poeira.tech">Feito com Poeira Tecnologia</a>
        </p>
      </footer>

      {/* A barra de agendar do celular é da base do site (SiteBarraAgendar). */}
      {agendamentoProprio && store ? <ClassicoAgendamento /> : null}
    </div>
  );
}
