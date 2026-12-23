"use client";

import { linkPainelNoSubdominio } from "@/actions/auth/painel-handoff";
import { cadastrarPelaHome } from "@/actions/cadastro-home";
import { CampoNome } from "@/components/home/nova/campo-nome";
import { HERO_ID, MONTE_ID, useHome } from "@/components/home/nova/home-estado";
import { SitePreview } from "@/components/home/nova/site-preview";
import {
  formatarReais,
  formatarTempo,
  inferirSubsegmentoEstetica,
  inferirSubsegmentoPet,
  NICHO_HOME_LABEL,
  SUBSEGMENTOS_ESTETICA,
  SUBSEGMENTOS_PET,
  type NichoHome,
  type SubsegmentoEstetica,
  type SubsegmentoPet,
} from "@/lib/home-nicho";
import {
  Bed,
  Brush,
  Dog,
  Eye,
  EyeOff,
  Flower2,
  Hand,
  PawPrint,
  Scissors,
  ShowerHead,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { signIn } from "next-auth/react";
import { dispararConversaoCadastro } from "@/lib/tracking/conversao";
import { nomesDosNichos } from "@/lib/nicho";
import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

const ICONES: Record<NichoHome, LucideIcon> = {
  BARBEARIA: Scissors,
  PETSHOP: PawPrint,
  ESTETICA: Sparkles,
};

export type VarianteHome = "home" | "petshop" | "estetica" | "barbearia";

const VARIANTE_DO_NICHO: Record<NichoHome, Exclude<VarianteHome, "home">> = { BARBEARIA: "barbearia", PETSHOP: "petshop", ESTETICA: "estetica" };

type FotoHero = { pos: "esq" | "meio" | "dir"; nicho?: NichoHome; src: string; alt: string };

const FOTOS_HERO: Record<VarianteHome, FotoHero[]> = {
  /** Créditos em public/home/fotos/CREDITOS.md. */
  home: [
    { pos: "esq", nicho: "BARBEARIA", src: "/home/fotos/barbearia.webp", alt: "Barbeiro cortando o cabelo de um cliente" },
    { pos: "meio", nicho: "PETSHOP", src: "/home/fotos/petshop.webp", alt: "Tosador cuidando de um cachorro" },
    { pos: "dir", nicho: "ESTETICA", src: "/home/fotos/estetica.webp", alt: "Profissional de estética atendendo uma cliente" },
  ],
  /** Créditos em public/landing/petshop/fotos/CREDITOS.md. */
  petshop: [
    { pos: "esq", src: "/landing/petshop/fotos/hero-1-a.webp", alt: "Profissional dando banho em um cachorro" },
    { pos: "meio", src: "/landing/petshop/fotos/hero-2-a.webp", alt: "Passeador com vários cachorros na coleira" },
    { pos: "dir", src: "/landing/petshop/fotos/hero-3-a.webp", alt: "Cachorros juntos num espaço de creche" },
  ],
  /** Créditos em public/landing/estetica/fotos/CREDITOS.md. */
  estetica: [
    { pos: "esq", src: "/landing/estetica/fotos/hero-1.webp", alt: "Cabeleireira penteando o cabelo de uma cliente no salão" },
    { pos: "meio", src: "/landing/estetica/fotos/hero-2.webp", alt: "Esteticista aplicando máscara facial numa cliente deitada" },
    { pos: "dir", src: "/landing/estetica/fotos/hero-3.webp", alt: "Manicure pintando as unhas de uma cliente" },
  ],
  /** Créditos em public/landing/barbearia/fotos/CREDITOS.md. */
  barbearia: [
    { pos: "esq", src: "/landing/barbearia/fotos/entrada-pronto.webp", alt: "Barbeiro cortando o cabelo de um cliente" },
    { pos: "meio", src: "/landing/barbearia/fotos/quiz.webp", alt: "Barbeiro sorrindo com a tesoura na mão" },
    { pos: "dir", src: "/landing/barbearia/fotos/entrada-ajustes.webp", alt: "Barbeiro acertando o corte de um cliente" },
  ],
};

const TEXTO_HERO: Record<VarianteHome, { eyebrow: string; h1: string; destaque: string }> = {
  home: {
    eyebrow: "Para barbearia, pet shop e estética",
    h1: "Seu negócio funcionando sozinho.",
    destaque: "Digite o nome e veja.",
  },
  petshop: {
    eyebrow: "Para banho e tosa, dog walker, hotel e tosador",
    h1: "Seu negócio pet funcionando sozinho.",
    destaque: "Digite o nome e veja.",
  },
  estetica: {
    eyebrow: "Para salão, estética, unhas, sobrancelha e cílios",
    h1: "Seu espaço de beleza funcionando sozinho.",
    destaque: "Digite o nome e veja.",
  },
  barbearia: {
    eyebrow: "Para barbearia",
    h1: "Sua barbearia funcionando sozinha.",
    destaque: "Digite o nome e veja.",
  },
};

/** Origem gravada na conta: de qual página o cadastro veio (a home não manda). */
const ORIGEM: Partial<
  Record<VarianteHome, "landing-petshop" | "landing-estetica" | "landing-barbearia">
> = {
  petshop: "landing-petshop",
  estetica: "landing-estetica",
  barbearia: "landing-barbearia",
};

const ICONES_SUB: Record<SubsegmentoPet | SubsegmentoEstetica, LucideIcon> = {
  BANHO_TOSA: ShowerHead,
  DOG_WALKER: Dog,
  HOTEL_CRECHE: Bed,
  TOSADOR_AUTONOMO: Scissors,
  SALAO_BELEZA: Scissors,
  ESTETICA_CORPORAL_FACIAL: Flower2,
  NAIL_DESIGNER: Hand,
  SOBRANCELHA_CILIOS: Eye,
  MAQUIADORA: Brush,
};

/** Páginas de um nicho só: pergunta o que a pessoa faz (pré-selecionado pelo nome). */
const SUBSEGMENTOS: Partial<
  Record<
    VarianteHome,
    {
      opcoes: readonly { valor: SubsegmentoPet | SubsegmentoEstetica; label: string }[];
      inferir: (nome: string) => SubsegmentoPet | SubsegmentoEstetica | null;
      erro: string;
    }
  >
> = {
  petshop: {
    opcoes: SUBSEGMENTOS_PET,
    inferir: inferirSubsegmentoPet,
    erro: "Toque no que você faz: banho e tosa, passeios, hotel e creche ou tosa.",
  },
  estetica: {
    opcoes: SUBSEGMENTOS_ESTETICA,
    inferir: inferirSubsegmentoEstetica,
    erro: "Toque no que você faz: salão, estética, unhas, sobrancelha e cílios ou maquiagem.",
  },
};

/**
 * Três fotos em leque atrás do mockup. Na home, a do nicho identificado ganha
 * destaque; na página de um nicho só, as três ficam iguais.
 */
/** Na home com um segmento desligado, a foto dele dá lugar a outra de um segmento ligado. */
function fotosDoHero(variante: VarianteHome, nichos: NichoHome[]): FotoHero[] {
  const fotos = FOTOS_HERO[variante];
  if (variante !== "home" || !nichos.length) return fotos;
  const reservas = nichos.map((n) => ({ nicho: n, ...FOTOS_HERO[VARIANTE_DO_NICHO[n]][1]! }));
  return fotos.map((f) => (!f.nicho || nichos.includes(f.nicho) ? f : { ...(reservas.shift() ?? f), pos: f.pos }));
}

function FotosHero({ variante }: { variante: VarianteHome }) {
  const { nicho, nichoFixo, oferta } = useHome();
  const destaque = nichoFixo ? null : nicho;
  return (
    <div className="nh-hero__fotos" data-destaque={destaque ? "" : undefined}>
      {fotosDoHero(variante, oferta.nichos).map((f) => (
        <div
          key={f.pos}
          className="nh-hero__foto"
          data-pos={f.pos}
          data-ativa={(destaque !== null && destaque === f.nicho) || undefined}
        >
          <Image src={f.src} alt={f.alt} fill sizes="(max-width: 900px) 40vw, 260px" priority />
        </div>
      ))}
    </div>
  );
}

function esperar(ms: number) {
  return new Promise((r) => window.setTimeout(r, ms));
}

export function LinhaDesafio() {
  const { comFundador, oferta, lote } = useHome();
  if (comFundador && oferta.ancora && lote) {
    return (
      <>
        Ative em até 2 minutos e ganhe uma vaga de Fundador:{" "}
        <strong>
          {oferta.ancora.nome} por {formatarReais(lote.preco)} por mês
        </strong>
        , para sempre.
      </>
    );
  }
  return (
    <>
      <strong>{oferta.diasTrial} dias grátis.</strong> Sem cartão.
    </>
  );
}

/** Página de um nicho só: o que a pessoa faz, pré-selecionado pelo nome. */
function EscolhaSubsegmento({
  opcoes,
  valor,
  onEscolher,
}: {
  opcoes: readonly { valor: SubsegmentoPet | SubsegmentoEstetica; label: string }[];
  valor: string | null;
  onEscolher: (v: SubsegmentoPet | SubsegmentoEstetica) => void;
}) {
  return (
    <fieldset className="nh-cad__nichos">
      <legend>Você trabalha com:</legend>
      <div
        className={`nh-cad__nichos-lista nh-cad__nichos-lista--${opcoes.length}`}
      >
        {opcoes.map((s) => {
          const Icone = ICONES_SUB[s.valor];
          const marcado = valor === s.valor;
          return (
            <label key={s.valor} className="nh-nicho" data-marcado={marcado || undefined}>
              <input
                type="radio"
                name="hero-subsegmento"
                value={s.valor}
                checked={marcado}
                onChange={() => onEscolher(s.valor)}
                className="nh-sr"
              />
              <Icone aria-hidden size={30} strokeWidth={1.8} />
              <span>{s.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function BlocoCadastro({ variante }: { variante: VarianteHome }) {
  const h = useHome();
  // Landing de um nicho: tipo fixo da página. Home: o tipo do nicho escolhido.
  const subDaPagina = SUBSEGMENTOS[variante];
  const sub =
    subDaPagina ??
    (h.nicho === "PETSHOP"
      ? SUBSEGMENTOS.petshop
      : h.nicho === "ESTETICA"
        ? SUBSEGMENTOS.estetica
        : undefined);
  const [subEscolhido, setSubEscolhido] = useState<
    SubsegmentoPet | SubsegmentoEstetica | null
  >(null);
  // Trocou de nicho na home: o tipo escolhido antes só vale se for do nicho atual.
  const escolhidoValido = sub?.opcoes.some((o) => o.valor === subEscolhido) ? subEscolhido : null;
  const subSegmento = sub ? (escolhidoValido ?? sub.inferir(h.nome)) : null;
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [site, setSite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [vitoria, setVitoria] = useState<string | null>(null);

  async function ativar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (!h.nome.trim()) {
      toast.error("Digite o nome do seu negócio.");
      document.getElementById("hero-nome")?.focus();
      return;
    }
    if (!h.nicho) {
      toast.error("Toque no tipo do seu negócio: Barbearia, Pet Shop ou Estética.");
      return;
    }
    if (sub && !subSegmento) {
      toast.error(sub.erro);
      return;
    }
    setEnviando(true);
    const decorrido = h.decorrido();
    const noTempo = h.comFundador && h.restante !== null && h.restante > 0;
    try {
      const res = await cadastrarPelaHome({
        nome: h.nome.trim(),
        email: email.trim(),
        senha,
        nicho: h.nicho,
        reservaId: h.reservaId() ?? undefined,
        site,
        ...(ORIGEM[variante] ? { origem: ORIGEM[variante] } : {}),
        ...(sub ? { subSegmento: subSegmento ?? undefined } : {}),
      });
      if (!res.success || !res.slug) {
        const erro =
          res.fieldErrors?.email ??
          res.fieldErrors?.senha ??
          res.fieldErrors?.nome ??
          res.fieldErrors?.nicho ??
          res.fieldErrors?.subSegmento ??
          res.message;
        if (res.fieldErrors?.email?.includes("login")) {
          toast.error(erro, {
            action: { label: "Entrar", onClick: () => (window.location.href = "/login") },
          });
        } else {
          toast.error(erro);
        }
        setEnviando(false);
        return;
      }
      h.parar();
      await dispararConversaoCadastro();
      if (noTempo) {
        setVitoria(
          `Desafio cumprido em ${formatarTempo(Math.floor(decorrido))}. Sua vaga de Fundador está garantida.`,
        );
      }
      const [login] = await Promise.all([
        signIn("credentials", {
          email: email.trim().toLowerCase(),
          senha,
          redirect: false,
        }),
        noTempo ? esperar(2000) : Promise.resolve(),
      ]);
      if (!login?.ok) {
        window.location.href = "/login";
        return;
      }
      // Já no endereço que a prévia mostrou ({slug}.poeira.tech), logado.
      const noSubdominio = await linkPainelNoSubdominio(res.slug).catch(() => null);
      window.location.href = noSubdominio ?? `/app/${res.slug}/painel`;
    } catch {
      toast.error("Não foi possível criar a conta. Tente novamente.");
      setEnviando(false);
    }
  }

  if (vitoria) {
    return (
      <p className="nh-vitoria" role="status">
        {vitoria}
      </p>
    );
  }

  return (
    <form className="nh-cad" onSubmit={ativar} noValidate>
      <div className="nh-cad__campos">
        <label className="nh-cad__label" htmlFor="hero-email">
          E-mail
          <input
            id="hero-email"
            className="nh-cad__input"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="nh-cad__label" htmlFor="hero-senha">
          Senha
          <span className="nh-cad__senha">
            <input
              id="hero-senha"
              className="nh-cad__input"
              type={verSenha ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Mínimo de 8 caracteres"
              minLength={8}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
            <button
              type="button"
              className="nh-cad__olho"
              aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
              aria-pressed={verSenha}
              onClick={() => setVerSenha((v) => !v)}
            >
              {verSenha ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
            </button>
          </span>
        </label>
      </div>

      {h.nichoFixo ? null : (
        <fieldset className="nh-cad__nichos">
          <legend>Seu negócio é:</legend>
          <div className="nh-cad__nichos-lista">
            {h.oferta.nichos.map((n) => {
              const Icone = ICONES[n];
              const marcado = h.nicho === n;
              return (
                <label key={n} className="nh-nicho" data-marcado={marcado || undefined}>
                  <input
                    type="radio"
                    name="hero-nicho"
                    value={n}
                    checked={marcado}
                    onChange={() => h.setNichoEscolhido(n)}
                    className="nh-sr"
                  />
                  <Icone aria-hidden size={30} strokeWidth={1.8} />
                  <span>{NICHO_HOME_LABEL[n]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {sub ? (
        <EscolhaSubsegmento
          key={h.nicho ?? ""}
          opcoes={sub.opcoes}
          valor={subSegmento}
          onEscolher={setSubEscolhido}
        />
      ) : null}

      {/* Honeypot: invisível pra gente, robô preenche. */}
      <input
        type="text"
        name="site"
        tabIndex={-1}
        autoComplete="off"
        className="nh-hp"
        aria-hidden="true"
        value={site}
        onChange={(e) => setSite(e.target.value)}
      />

      <button type="submit" className="nh-btn nh-btn--grande" disabled={enviando}>
        {enviando ? "Ativando..." : "Ativar"}
      </button>
      <p className="nh-cad__termos">
        Ao ativar, você aceita os{" "}
        <Link href="/termos-de-uso" target="_blank" rel="noopener noreferrer">
          Termos de Uso
        </Link>{" "}
        e a{" "}
        <Link href="/politica-de-privacidade" target="_blank" rel="noopener noreferrer">
          Política de Privacidade
        </Link>
        .
      </p>
    </form>
  );
}

export function HeroCadastro({
  variante = "home",
  topo,
  direto = false,
}: {
  variante?: VarianteHome;
  /** Barra do topo própria da página (a home usa o cabeçalho do site). */
  topo?: ReactNode;
  /** Página de cadastro: nome, e-mail, senha e Ativar na mesma tela, sem clique no meio. */
  direto?: boolean;
}) {
  const h = useHome();
  const texto = TEXTO_HERO[variante];
  return (
    <section
      id={HERO_ID}
      className="nh-hero"
      aria-labelledby="nh-hero-titulo"
      data-hero-escuro
      data-com-topo={topo ? "" : undefined}
    >
      {topo}
      <div className="nh-hero__grade">
        <div className="nh-hero__texto">
          <p className="nh-hero__eyebrow">{variante === "home" && h.oferta.nichos.length ? `Para ${nomesDosNichos(h.oferta.nichos)}` : texto.eyebrow}</p>
          <h1 id="nh-hero-titulo" className="nh-hero__h1">
            {texto.h1} <span className="nh-destaque">{texto.destaque}</span>
          </h1>
          {variante === "barbearia" && !direto ? (
            <p className="nh-hero__sub">
              Sem cartão. {h.oferta.diasTrial} dias grátis. Ou mande seus serviços que{" "}
              <a href={`#${MONTE_ID}`}>a gente monta pra você</a>.
            </p>
          ) : (
            <p className="nh-hero__sub">Sem cartão. Pronto em minutos.</p>
          )}
          <CampoNome
            id="hero-nome"
            variante="hero"
            onConfirmar={() => h.abrirCadastro(false)}
            linha={<LinhaDesafio />}
            semBotao={direto}
          />
          {h.cadastroAberto && !h.oferta.logado ? <BlocoCadastro variante={variante} /> : null}
        </div>
        <div className="nh-hero__preview">
          <FotosHero variante={variante} />
          <SitePreview />
        </div>
      </div>
    </section>
  );
}
