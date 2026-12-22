"use client";

import { cadastrarPeloDiagnostico } from "@/actions/cadastro-diagnostico";
import {
  consultarVagasFundador,
  salvarQuizResponse,
} from "@/actions/salvar-quiz-response";
import {
  calcularDiagnostico,
  reais,
  reais1,
  respostasDiagnosticoSchema,
  type RespostasDiagnostico,
} from "@/lib/diagnostico-barbearia";
import type { ResumoVagasFundador } from "@/lib/plano-fundador";
import { signIn } from "next-auth/react";
import { dispararConversaoCadastro } from "@/lib/tracking/conversao";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { OFERTA } from "./dados";

type Rascunho = {
  precoCorte: string;
  fazBarba: boolean | null;
  precoBarba: string;
  clientesDia: number;
  diasSemana: 5 | 6 | 7 | null;
  aluguel: string;
  sabeLucro: RespostasDiagnostico["sabeLucro"] | null;
};

const INICIAL: Rascunho = {
  precoCorte: "",
  fazBarba: null,
  precoBarba: "",
  clientesDia: 12,
  diasSemana: null,
  aluguel: "",
  sabeLucro: null,
};

const TOTAL = 6;
type Fase = "intro" | "perguntas" | "calculando" | "resultado";

/** Resultado guardado no navegador: some depois de 48h. */
type Salvo = {
  nome: string;
  respostas: RespostasDiagnostico;
  sessaoId: string;
  exibidoEm: number;
};
const CHAVE_SALVO = "plataforma_diagnostico";
const VALIDADE_MS = 48 * 60 * 60 * 1000;

function lerSalvo(): Salvo | null {
  try {
    const bruto = localStorage.getItem(CHAVE_SALVO);
    if (!bruto) return null;
    const s = JSON.parse(bruto) as Partial<Salvo>;
    const respostas = respostasDiagnosticoSchema.safeParse(s.respostas);
    if (
      !respostas.success ||
      typeof s.nome !== "string" ||
      typeof s.sessaoId !== "string" ||
      typeof s.exibidoEm !== "number" ||
      Date.now() - s.exibidoEm >= VALIDADE_MS
    ) {
      localStorage.removeItem(CHAVE_SALVO);
      return null;
    }
    return { ...(s as Salvo), respostas: respostas.data };
  } catch {
    return null;
  }
}

function gravarSalvo(s: Salvo | null) {
  try {
    if (s) localStorage.setItem(CHAVE_SALVO, JSON.stringify(s));
    else localStorage.removeItem(CHAVE_SALVO);
  } catch {
    /* modo privado: o resultado só não sobrevive ao recarregar */
  }
}

function novaSessao(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function numero(v: string): number {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

/** Erro da pergunta atual, ou null se dá pra avançar. */
function validar(passo: number, r: Rascunho): string | null {
  switch (passo) {
    case 1: {
      const n = numero(r.precoCorte);
      if (!r.precoCorte || Number.isNaN(n)) return "Coloque o preço do corte.";
      if (n < 10) return "O mínimo é R$ 10.";
      if (n > 200) return "O máximo é R$ 200.";
      return null;
    }
    case 2: {
      if (r.fazBarba === null) return "Escolha Sim ou Não.";
      if (!r.fazBarba) return null;
      const n = numero(r.precoBarba);
      if (!r.precoBarba || Number.isNaN(n) || n <= 0)
        return "Coloque o preço da barba.";
      if (n > 200) return "O máximo é R$ 200.";
      return null;
    }
    case 3:
      return r.clientesDia < 1 ? "Coloque pelo menos 1." : null;
    case 4:
      return r.diasSemana ? null : "Escolha quantos dias.";
    case 5: {
      const n = numero(r.aluguel);
      if (r.aluguel === "" || Number.isNaN(n) || n < 0)
        return "Coloque o aluguel. Se não paga, coloque 0.";
      return null;
    }
    case 6:
      return r.sabeLucro ? null : "Escolha uma opção.";
    default:
      return null;
  }
}

function finalizar(r: Rascunho): RespostasDiagnostico {
  return {
    precoCorte: numero(r.precoCorte),
    fazBarba: Boolean(r.fazBarba),
    precoBarba: r.fazBarba ? numero(r.precoBarba) : 0,
    clientesDia: r.clientesDia,
    diasSemana: r.diasSemana ?? 6,
    aluguel: numero(r.aluguel),
    sabeLucro: r.sabeLucro ?? "nao",
  };
}

function reduzMovimento() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Número que sobe de 0 até o valor (uma vez). */
function Contador({ valor }: { valor: number }) {
  const [atual, setAtual] = useState(() => (reduzMovimento() ? valor : 0));
  useEffect(() => {
    if (reduzMovimento()) return;
    const inicio = performance.now();
    const duracao = 1200;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - inicio) / duracao);
      setAtual(valor * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [valor]);
  return <>{reais(atual)}</>;
}

function CampoReais({
  id,
  valor,
  onChange,
  placeholder,
  onEnter,
}: {
  id: string;
  valor: string;
  onChange: (v: string) => void;
  placeholder: string;
  onEnter: () => void;
}) {
  return (
    <div className="lpb-dg-money">
      <span aria-hidden="true">R$</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        placeholder={placeholder}
        value={valor}
        onChange={(e) =>
          onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 6))
        }
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
        }}
      />
    </div>
  );
}

function Opcao({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={ativo ? "lpb-dg-opt is-on" : "lpb-dg-opt"}
      aria-pressed={ativo}
      onClick={onClick}
    >
      {children}
      <span className="lpb-dg-opt__check" aria-hidden="true">
        ✓
      </span>
    </button>
  );
}

/**
 * Seção 2 — diagnóstico financeiro: 6 perguntas, resultado na hora.
 * `origem` vai pro quiz_responses ("landing-barbearia" ou "artigo-{slug}").
 */
type FotoDiagnostico = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

const FOTO_PADRAO: FotoDiagnostico = {
  src: "/landing/barbearia/fotos/barbeiro.webp",
  alt: "Barbeiro sorrindo na barbearia",
  width: 900,
  height: 1021,
};

export function Diagnostico({
  origem = "landing-barbearia",
  linhaTopo = `Diagnóstico grátis · ${TOTAL} perguntas · 2 minutos`,
  textoBotao = "Começar diagnóstico",
  foto = FOTO_PADRAO,
}: {
  origem?: string;
  /** Linha pequena acima do título do card de abertura. */
  linhaTopo?: string;
  /** Texto do botão que inicia as perguntas. */
  textoBotao?: string;
  /** Foto ao lado do card (em cima no celular). */
  foto?: FotoDiagnostico;
}) {
  const [fase, setFase] = useState<Fase>("intro");
  const [passo, setPasso] = useState(1);
  const [r, setR] = useState<Rascunho>(INICIAL);
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<Salvo | null>(null);
  /** undefined = consultando; null = sem oferta Fundador. */
  const [fundador, setFundador] = useState<
    ResumoVagasFundador | null | undefined
  >(undefined);
  const caixa = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const atual = useRef({ r, nome });
  useEffect(() => {
    atual.current = { r, nome };
  });

  // Voltou em menos de 48h: o resultado continua lá.
  useEffect(() => {
    const s = lerSalvo();
    if (!s) return;
    consultarVagasFundador()
      .catch(() => ({ fundador: null }))
      .then((res) => {
        setSalvo(s);
        setNome(s.nome);
        setFundador(res.fundador);
        setFase("resultado");
      });
  }, []);

  /** Calcula, salva o quiz (sempre) e mostra o resultado depois do "Analisando". */
  function concluir() {
    const { r: rascunho, nome: n } = atual.current;
    const s: Salvo = {
      nome: n.trim(),
      respostas: finalizar(rascunho),
      sessaoId: novaSessao(),
      exibidoEm: 0,
    };
    setFundador(undefined);
    setFase("calculando");
    salvarQuizResponse({
      origem,
      sessaoId: s.sessaoId,
      nome: s.nome,
      respostas: s.respostas,
    })
      .then((res) => setFundador(res.fundador))
      .catch(() => setFundador(null));
    setTimeout(() => {
      const exibido = { ...s, exibidoEm: Date.now() };
      gravarSalvo(exibido);
      setSalvo(exibido);
      setFase("resultado");
    }, 1500);
  }

  function refazer() {
    gravarSalvo(null);
    setSalvo(null);
    setR(INICIAL);
    setPasso(1);
    setErro(null);
    setFase("intro");
  }

  const set = <K extends keyof Rascunho>(k: K, v: Rascunho[K]) => {
    setR((atual) => ({ ...atual, [k]: v }));
    setErro(null);
  };

  // Cada troca de tela leva o foco pra pergunta (leitor de tela e teclado).
  useEffect(() => {
    if (fase === "perguntas" || fase === "resultado") titulo.current?.focus();
  }, [fase, passo]);

  function comecar() {
    if (nome.trim().length < 2) {
      setErro("Coloque seu nome.");
      return;
    }
    setErro(null);
    setFase("perguntas");
    setPasso(1);
    requestAnimationFrame(() =>
      caixa.current?.scrollIntoView({
        behavior: reduzMovimento() ? "auto" : "smooth",
        block: "start",
      }),
    );
  }

  function proximo() {
    const e = validar(passo, r);
    if (e) {
      setErro(e);
      return;
    }
    setErro(null);
    if (passo < TOTAL) {
      setPasso(passo + 1);
      return;
    }
    concluir();
  }

  function voltar() {
    setErro(null);
    if (passo > 1) setPasso(passo - 1);
    else setFase("intro");
  }

  // Sim/Não e escolhas únicas já avançam sozinhas (menos um toque).
  const avancando = useRef(false);
  function escolher<K extends "diasSemana" | "sabeLucro">(
    k: K,
    v: Rascunho[K],
  ) {
    set(k, v);
    if (avancando.current) return;
    avancando.current = true;
    setTimeout(() => {
      avancando.current = false;
      if (passo < TOTAL) setPasso((p) => p + 1);
      else concluir();
    }, 220);
  }

  let conteudo: ReactNode = null;

  if (fase === "intro") {
    conteudo = (
      <div className="lpb-dg-step">
        <p className="lpb-dg-count">{linhaTopo}</p>
        <h2 id="diagnostico-titulo" className="lpb-dg-q lpb-dg-q--intro">
          Antes de começar: como você se chama?
        </h2>
        <p className="lpb-dg-help">Seu nome já vai aparecer no seu painel.</p>
        <div className="lpb-dg-field">
          <label htmlFor="dg-nome" className="lpb-sr">
            Seu nome
          </label>
          <div className="lpb-dg-money lpb-dg-nome">
            <input
              id="dg-nome"
              type="text"
              autoComplete="given-name"
              autoCapitalize="words"
              placeholder="Seu nome"
              maxLength={60}
              value={nome}
              onChange={(e) => {
                setNome(e.target.value);
                setErro(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  comecar();
                }
              }}
            />
          </div>
        </div>
        <p className="lpb-dg-err" role="alert">
          {erro}
        </p>
        <button type="button" className="lpb-btn lpb-dg-next" onClick={comecar}>
          {textoBotao}
        </button>
        <p className="lpb-dg-help">Sem tempo pra configurar? A gente deixa pronto pra você.</p>
      </div>
    );
  } else if (fase === "perguntas") {
    const pergunta = PERGUNTAS[passo - 1];
    conteudo = (
      <div className="lpb-dg-step">
        <div className="lpb-dg-top">
          <button type="button" className="lpb-dg-back" onClick={voltar}>
            ← Voltar
          </button>
          <p className="lpb-dg-count">
            {passo} de {TOTAL}
          </p>
        </div>
        <ol className="lpb-dg-dots" aria-hidden="true">
          {Array.from({ length: TOTAL }, (_, i) => (
            <li key={i} className={i < passo ? "is-on" : undefined} />
          ))}
        </ol>

        <div key={passo} className="lpb-dg-slide">
          <h2
            id="diagnostico-titulo"
            ref={titulo}
            tabIndex={-1}
            className="lpb-dg-q"
          >
            <span className="lpb-sr">
              Pergunta {passo} de {TOTAL}:{" "}
            </span>
            {pergunta.pergunta}
          </h2>
          {pergunta.ajuda ? (
            <p className="lpb-dg-help">{pergunta.ajuda}</p>
          ) : null}

          <div className="lpb-dg-field">
            {passo === 1 ? (
              <CampoReais
                id="dg-corte"
                valor={r.precoCorte}
                onChange={(v) => set("precoCorte", v)}
                placeholder="40"
                onEnter={proximo}
              />
            ) : null}

            {passo === 2 ? (
              <>
                <div className="lpb-dg-opts lpb-dg-opts--2">
                  <Opcao
                    ativo={r.fazBarba === true}
                    onClick={() => set("fazBarba", true)}
                  >
                    Sim
                  </Opcao>
                  <Opcao
                    ativo={r.fazBarba === false}
                    onClick={() => {
                      setR((a) => ({ ...a, fazBarba: false, precoBarba: "" }));
                      setErro(null);
                      setTimeout(() => setPasso(3), 220);
                    }}
                  >
                    Não
                  </Opcao>
                </div>
                {r.fazBarba ? (
                  <div className="lpb-dg-sub">
                    <label htmlFor="dg-barba" className="lpb-dg-label">
                      Quanto cobra pela barba?
                    </label>
                    <CampoReais
                      id="dg-barba"
                      valor={r.precoBarba}
                      onChange={(v) => set("precoBarba", v)}
                      placeholder="25"
                      onEnter={proximo}
                    />
                  </div>
                ) : null}
              </>
            ) : null}

            {passo === 3 ? (
              <div className="lpb-dg-range">
                <div className="lpb-dg-stepper">
                  <button
                    type="button"
                    aria-label="Menos um cliente"
                    onClick={() =>
                      set("clientesDia", Math.max(1, r.clientesDia - 1))
                    }
                  >
                    −
                  </button>
                  <output htmlFor="dg-clientes" aria-live="polite">
                    {r.clientesDia}
                    <small>clientes por dia</small>
                  </output>
                  <button
                    type="button"
                    aria-label="Mais um cliente"
                    onClick={() =>
                      set("clientesDia", Math.min(40, r.clientesDia + 1))
                    }
                  >
                    +
                  </button>
                </div>
                <input
                  id="dg-clientes"
                  type="range"
                  min={1}
                  max={40}
                  value={r.clientesDia}
                  aria-label="Clientes por dia"
                  onChange={(e) => set("clientesDia", Number(e.target.value))}
                />
              </div>
            ) : null}

            {passo === 4 ? (
              <div className="lpb-dg-opts">
                {([5, 6, 7] as const).map((d) => (
                  <Opcao
                    key={d}
                    ativo={r.diasSemana === d}
                    onClick={() => escolher("diasSemana", d)}
                  >
                    {d} dias
                  </Opcao>
                ))}
              </div>
            ) : null}

            {passo === 5 ? (
              <CampoReais
                id="dg-aluguel"
                valor={r.aluguel}
                onChange={(v) => set("aluguel", v)}
                placeholder="800"
                onEnter={proximo}
              />
            ) : null}

            {passo === 6 ? (
              <div className="lpb-dg-opts">
                <Opcao
                  ativo={r.sabeLucro === "sim"}
                  onClick={() => escolher("sabeLucro", "sim")}
                >
                  Sei sim
                </Opcao>
                <Opcao
                  ativo={r.sabeLucro === "mais_ou_menos"}
                  onClick={() => escolher("sabeLucro", "mais_ou_menos")}
                >
                  Mais ou menos
                </Opcao>
                <Opcao
                  ativo={r.sabeLucro === "nao"}
                  onClick={() => escolher("sabeLucro", "nao")}
                >
                  Não faço ideia
                </Opcao>
              </div>
            ) : null}
          </div>

          <p className="lpb-dg-err" role="alert">
            {erro}
          </p>
        </div>

        {passo !== 4 && passo !== 6 && !(passo === 2 && r.fazBarba !== true) ? (
          <button
            type="button"
            className="lpb-btn lpb-dg-next"
            onClick={proximo}
          >
            {passo === TOTAL ? "Ver meu resultado" : "Próximo"}
          </button>
        ) : null}
      </div>
    );
  } else if (fase === "calculando") {
    conteudo = (
      <div className="lpb-dg-calc" role="status">
        <div className="lpb-dg-calc__bar" aria-hidden="true">
          <i />
        </div>
        <p>Analisando seus números...</p>
      </div>
    );
  } else if (salvo) {
    conteudo = (
      <Resultado
        salvo={salvo}
        fundador={fundador}
        tituloRef={titulo}
        onRefazer={refazer}
      />
    );
  }

  return (
    <section
      id="diagnostico"
      className="lpb-sec lpb-light"
      aria-labelledby="diagnostico-titulo"
    >
      <div className="lpb-wrap lpb-dg-palco">
        <div className="lpb-dg-foto">
          <Image
            src={foto.src}
            alt={foto.alt}
            width={foto.width}
            height={foto.height}
            loading="lazy"
            sizes="(min-width: 900px) 380px, 100vw"
          />
        </div>
        <div ref={caixa} className="lpb-dg">
          {conteudo}
        </div>
      </div>
    </section>
  );
}

const PERGUNTAS: { pergunta: string; ajuda?: string }[] = [
  {
    pergunta: "Quanto você cobra pelo corte de cabelo?",
    ajuda: "O preço normal, sem promoção.",
  },
  { pergunta: "Você cobra barba separado?" },
  {
    pergunta: "Quantos clientes você atende por dia, mais ou menos?",
    ajuda: "Conta tudo — corte, barba, combo.",
  },
  { pergunta: "Trabalha quantos dias por semana?" },
  {
    pergunta: "Quanto paga de aluguel por mês?",
    ajuda: "Se trabalha em casa ou o espaço é próprio, coloque R$ 0.",
  },
  { pergunta: "Você sabe exatamente quanto lucrou no último mês?" },
];

/** "47h 12min" até o diagnóstico sumir; no zero, volta pro começo. */
function Expira({
  exibidoEm,
  onExpirar,
}: {
  exibidoEm: number;
  onExpirar: () => void;
}) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const resta = exibidoEm + VALIDADE_MS - agora;
  useEffect(() => {
    if (resta <= 0) onExpirar();
  }, [resta, onExpirar]);
  if (resta <= 0) return null;
  const min = Math.max(1, Math.ceil(resta / 60_000));
  const h = Math.floor(min / 60);
  return (
    <p className="lpb-dg-expira">
      Seu diagnóstico expira em{" "}
      <strong>
        {h > 0 ? `${h}h ` : ""}
        {String(min % 60).padStart(2, "0")}min
      </strong>
    </p>
  );
}

/** Data limite do Fundador pra quem cria a conta hoje: trial + 24h. */
function dataLimiteFundador(): string {
  const d = new Date(Date.now() + (OFERTA.diasTrial + 1) * 24 * 60 * 60 * 1000);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function Resultado({
  salvo,
  fundador,
  tituloRef,
  onRefazer,
}: {
  salvo: Salvo;
  fundador: ResumoVagasFundador | null | undefined;
  tituloRef: React.RefObject<HTMLHeadingElement | null>;
  onRefazer: () => void;
}) {
  const { nome, respostas } = salvo;
  const c = calcularDiagnostico(respostas);
  const negativo = c.lucroEstimado < 0;
  const invisiveis: { rotulo: ReactNode; valor: number }[] = [
    { rotulo: "Taxa de cartão", valor: c.taxaCartao },
    { rotulo: "Imposto estimado", valor: c.imposto },
    { rotulo: "Produtos e insumos", valor: c.produtos },
    { rotulo: "Clientes perdidos por no-show", valor: c.perdaNoShow },
    {
      rotulo: (
        <>
          Clientes que vieram 1x e nunca voltaram
          <small className="lpb-dg-alerta__sub">
            {c.clientesPerdidosDia === 1
              ? "~1 cliente por dia nunca mais volta."
              : `~${c.clientesPerdidosDia} clientes por dia nunca mais voltam.`}{" "}
            No mês, são {Math.round(c.cortesPerdidosMes)} cortes perdidos ={" "}
            {reais(c.perdaClientesSumidos)}.
          </small>
        </>
      ),
      valor: c.perdaClientesSumidos,
    },
  ];

  return (
    <div className="lpb-dg-result">
      <h2
        id="diagnostico-titulo"
        ref={tituloRef}
        tabIndex={-1}
        className="lpb-dg-q"
      >
        {nome.split(" ")[0]}, seus números
      </h2>
      <Expira exibidoEm={salvo.exibidoEm} onExpirar={onRefazer} />

      <h3 className="lpb-dg-bloco">O que você acha que ganha</h3>
      <div className="lpb-dg-cards lpb-dg-cards--neutro">
        <article className="lpb-dg-card">
          <p className="lpb-dg-card__label">Faturamento estimado</p>
          <p className="lpb-dg-card__num">
            <Contador valor={c.faturamentoMes} />
          </p>
          <p className="lpb-dg-card__ctx">
            {reais(c.faturamentoDia)}/dia × {respostas.diasSemana} dias × 4,3
            semanas
          </p>
        </article>

        <article className="lpb-dg-card">
          <p className="lpb-dg-card__label">Custos visíveis</p>
          <p className="lpb-dg-card__num">{reais(c.custosTotais)}</p>
          <p className="lpb-dg-card__ctx">
            Aluguel {reais(respostas.aluguel)} + operacional{" "}
            {reais(c.custosOperacionais)}
          </p>
          {c.pesoAluguel > 60 ? (
            <p className="lpb-dg-card__warn">
              Seu aluguel representa {Math.round(c.pesoAluguel)}% do
              faturamento. Isso pode estar comprimindo seu lucro.
            </p>
          ) : null}
        </article>

        <article className="lpb-dg-card lpb-dg-card--aparente">
          <p className="lpb-dg-card__label">Seu lucro aparente</p>
          <p className="lpb-dg-card__num">{reais(c.lucroEstimado)}</p>
          <p className="lpb-dg-card__ctx">
            {negativo
              ? "Seus custos já passam do faturamento."
              : `${reais1(c.lucroPorHora)}/hora trabalhada`}
          </p>
        </article>
      </div>

      <section className="lpb-dg-alerta" aria-labelledby="dg-invisivel">
        <h3 id="dg-invisivel">O que você não tá contando</h3>
        <ul>
          {invisiveis.map((item, i) => (
            <li key={i}>
              <span>{item.rotulo}</span>
              <strong>{reais(item.valor)}/mês</strong>
            </li>
          ))}
        </ul>
        <p className="lpb-dg-alerta__total">
          <span>Total que você não enxerga</span>
          <strong>{reais(c.totalInvisivel)}/mês</strong>
        </p>
      </section>

      <article className="lpb-dg-card lpb-dg-card--lucro is-neg">
        <p className="lpb-dg-card__label">Seu lucro provável</p>
        <p className="lpb-dg-card__num">
          {reais(c.lucroProvavel)}
          <small>/mês</small>
        </p>
        <p className="lpb-dg-mesa">
          Você pode estar deixando{" "}
          <strong>{reais(c.dinheiroNaMesa)} na mesa</strong> todo mês sem
          perceber.
        </p>
        <p className="lpb-dg-card__ctx lpb-dg-hora">
          Lucro por hora real: {reais1(c.lucroPorHoraProvavel)}/h
        </p>
      </article>

      <div className="lpb-dg-nao-ve">
        <h3>O que você não vê</h3>
        {respostas.sabeLucro === "sim" ? (
          <p>
            Você acompanha seus números. Mas acompanha os certos? Qual serviço
            dá mais lucro por minuto? Qual dia da semana rende mais? Quantos
            clientes vieram uma vez e nunca mais voltaram? Se você não sabe
            responder essas 3 perguntas em 5 segundos, você não controla seu
            negócio — seu negócio controla você.
          </p>
        ) : negativo ? (
          <p>
            Seus custos estão acima do faturamento. Você está operando no
            prejuízo.
          </p>
        ) : (
          <p>Você acha que lucra {reais(c.lucroEstimado)}.</p>
        )}
        <p className="lpb-dg-punch">
          Esses números mudam todo dia. A Poeira Tecnologia te mostra em tempo real — sem
          planilha, sem caderninho, sem somar Pix no fim do mês.
        </p>
      </div>

      <CriarConta salvo={salvo} fundador={fundador} />

      <p className="lpb-dg-center lpb-dg-refazer">
        <button type="button" className="lpb-dg-back" onClick={onRefazer}>
          Refazer diagnóstico
        </button>
      </p>
    </div>
  );
}

function CriarConta({
  salvo,
  fundador,
}: {
  salvo: Salvo;
  fundador: ResumoVagasFundador | null | undefined;
}) {
  const { nome, respostas, sessaoId } = salvo;
  const comVagas = Boolean(fundador && fundador.restantes > 0);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [termos, setTermos] = useState(false);
  const [site, setSite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState<{
    nome?: string;
    email?: string;
    senha?: string;
    aceitouTermos?: string;
    geral?: string;
  }>({});

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErros({});
    try {
      const res = await cadastrarPeloDiagnostico({
        nome,
        email: email.trim(),
        senha,
        aceitouTermos: termos,
        respostas,
        site,
        sessaoId,
      });
      if (!res.success || !res.slug) {
        setErros({
          ...res.fieldErrors,
          // O nome foi pedido lá no começo: o erro dele aparece como geral.
          geral:
            res.fieldErrors?.nome ??
            (res.fieldErrors ? undefined : res.message),
        });
        setEnviando(false);
        return;
      }
      // Conta criada: o diagnóstico agora mora no painel.
      gravarSalvo(null);
      await dispararConversaoCadastro();
      const login = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        senha,
        redirect: false,
      });
      window.location.href = login?.ok ? `/app/${res.slug}/painel` : "/login";
    } catch {
      setErros({ geral: "Não foi possível criar a conta. Tente novamente." });
      setEnviando(false);
    }
  }

  return (
    <form className="lpb-dg-cta" onSubmit={enviar} noValidate>
      {fundador && comVagas ? (
        <>
          <h3 className="lpb-dg-cta__h">
            Os primeiros {fundador.total} barbeiros pagam{" "}
            {reais(fundador.preco)}/mês pra sempre.
          </h3>
          <p className="lpb-dg-cta__sub">
            {fundador.restantes === 1
              ? "Resta 1 vaga."
              : `Restam ${fundador.restantes} vagas.`}{" "}
            Sua vaga <strong>NÃO</strong> está reservada.
          </p>
          <div className="lpb-dg-vagas">
            <div
              className="lpb-dg-vagas__bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={fundador.total}
              aria-valuenow={fundador.preenchidas}
              aria-label="Vagas do Plano Fundador preenchidas"
            >
              <i
                style={{
                  width: `${Math.min(100, (fundador.preenchidas / fundador.total) * 100)}%`,
                }}
              />
            </div>
            <p>
              {fundador.preenchidas} de {fundador.total} preenchidas
            </p>
          </div>
        </>
      ) : (
        <>
          <h3 className="lpb-dg-cta__h">Quer ver o número real?</h3>
          <p className="lpb-dg-cta__sub">
            Crie sua conta em 30 segundos. Os dados que você informou já vão
            estar lá.
          </p>
        </>
      )}

      <label htmlFor="dg-email" className="lpb-sr">
        E-mail
      </label>
      <input
        id="dg-email"
        className="lpb-dg-input"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="seu@email.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-invalid={erros.email ? true : undefined}
        aria-describedby={erros.email ? "dg-email-err" : undefined}
        required
      />
      {erros.email ? (
        <p id="dg-email-err" className="lpb-dg-err">
          {erros.email}{" "}
          {erros.email.includes("login") ? (
            <Link href="/login">Entrar</Link>
          ) : null}
        </p>
      ) : null}

      <label htmlFor="dg-senha" className="lpb-sr">
        Senha
      </label>
      <div className="lpb-dg-senha">
        <input
          id="dg-senha"
          className="lpb-dg-input"
          type={verSenha ? "text" : "password"}
          autoComplete="new-password"
          placeholder="crie uma senha"
          minLength={8}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          aria-invalid={erros.senha ? true : undefined}
          aria-describedby="dg-senha-dica"
          required
        />
        <button
          type="button"
          className="lpb-dg-olho"
          aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
          aria-pressed={verSenha}
          onClick={() => setVerSenha((v) => !v)}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {verSenha ? null : <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
      <p
        id="dg-senha-dica"
        className={erros.senha ? "lpb-dg-err" : "lpb-dg-hint"}
      >
        {erros.senha ?? "Mínimo de 8 caracteres."}
      </p>

      {/* Honeypot: invisível pra gente, robô preenche. */}
      <input
        type="text"
        name="site"
        tabIndex={-1}
        autoComplete="off"
        className="lpb-dg-hp"
        aria-hidden="true"
        value={site}
        onChange={(e) => setSite(e.target.value)}
      />

      <label className="lpb-dg-terms">
        <input
          type="checkbox"
          checked={termos}
          onChange={(e) => setTermos(e.target.checked)}
        />
        <span>
          Li e aceito os{" "}
          <Link href="/termos-de-uso" target="_blank" rel="noopener noreferrer">
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link
            href="/politica-de-privacidade"
            target="_blank"
            rel="noopener noreferrer"
          >
            Política de Privacidade
          </Link>
          .
        </span>
      </label>
      {erros.aceitouTermos ? (
        <p className="lpb-dg-err">{erros.aceitouTermos}</p>
      ) : null}
      {erros.geral ? (
        <p className="lpb-dg-err" role="alert">
          {erros.geral}
        </p>
      ) : null}

      <button type="submit" className="lpb-btn lpb-dg-next" disabled={enviando}>
        {enviando ? "Criando sua conta..." : "Criar minha conta grátis"}
      </button>
      {comVagas ? (
        <>
          <p className="lpb-dg-hint lpb-dg-center">
            {OFERTA.diasTrial} dias grátis · Sem cartão
          </p>
          <p className="lpb-dg-prazo">
            Se não ativar o plano até {dataLimiteFundador()}, outra pessoa toma
            sua vaga.
          </p>
        </>
      ) : (
        <>
          <p className="lpb-dg-hint lpb-dg-center">
            {OFERTA.diasTrial} dias grátis · Sem cartão
          </p>
          <p className="lpb-dg-urgencia">
            Todo mês que passa sem controlar seus números é dinheiro que some
            sem você perceber. Os dados que você acabou de ver? Daqui 48h esse
            diagnóstico expira. Crie sua conta agora e salve no seu painel.
          </p>
        </>
      )}
    </form>
  );
}
