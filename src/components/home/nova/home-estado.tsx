"use client";

import { reservarVagaFundador } from "@/actions/cadastro-home";
import {
  inferirNicho,
  NICHOS_HOME,
  type NichoHome,
} from "@/lib/home-nicho";
import { sugerirSlug } from "@/lib/subdominio-slug";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export const DESAFIO_SEGUNDOS = 120;
export const HERO_ID = "comecar";
export const OFERTA_ID = "oferta";
export const CTA_FINAL_ID = "comecar-agora";
/** Bloco "a gente monta pra você" (landing de barbearia). */
export const MONTE_ID = "a-gente-monta";

export type LoteHome = { preco: number; lote: number; vagasRestantes: number };

/** Tudo que vem do banco (nada de preço ou nome de plano no código). */
export type OfertaHome = {
  /** Plano mais alto da vitrine, preço cheio. */
  ancora: { nome: string; preco: number } | null;
  /** Lote ativo de cada nicho com cadastro aberto (ausente = sem Fundador). */
  lotes: Partial<Record<NichoHome, LoteHome>>;
  diasTrial: number;
  /** Nichos com cadastro permitido no admin. */
  nichos: NichoHome[];
  /** Visitante logado: no lugar do cadastro, o próximo passo dele. */
  logado: { label: string; href: string } | null;
};

type EstadoHome = {
  oferta: OfertaHome;
  /** Página de um nicho só (ex.: /sistema-para-pet-shop): sem inferência. */
  nichoFixo: NichoHome | null;
  nome: string;
  setNome: (nome: string) => void;
  /** Nome pra mostrar ("Seu Negócio" antes de digitar). */
  nomeExibido: string;
  /** Rótulo/placeholder do campo do nome ("Nome da sua barbearia" na landing). */
  rotuloNome: string;
  slug: string;
  nichoInferido: NichoHome | null;
  nichoEscolhido: NichoHome | null;
  setNichoEscolhido: (n: NichoHome | null) => void;
  /** Escolhido no ícone ou, se não, o inferido pelo nome. */
  nicho: NichoHome | null;
  /** Lote que vale agora: o do nicho ou, sem nicho, o de qualquer um com vaga. */
  lote: LoteHome | null;
  /** Fundador oferecido pra este visitante (desafio, preço, vagas). */
  comFundador: boolean;
  /** Segundos restantes do desafio (null = não começou). */
  restante: number | null;
  /** Segundos gastos até agora (pra mensagem de desafio cumprido). */
  decorrido: () => number;
  parar: () => void;
  reservaId: () => string | null;
  cadastroAberto: boolean;
  /** Abre o e-mail/senha no hero e rola até lá (no próprio hero, sem rolar). */
  abrirCadastro: (rolar?: boolean) => void;
  irParaHero: () => void;
};

const Ctx = createContext<EstadoHome | null>(null);

export function useHome(): EstadoHome {
  const v = useContext(Ctx);
  if (!v) throw new Error("useHome fora do HomeProvider");
  return v;
}

function rolarAte(id: string, foco?: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: "start" });
  if (foco) {
    window.setTimeout(
      () => document.getElementById(foco)?.focus({ preventScroll: true }),
      reduzir ? 0 : 450,
    );
  }
}

export function HomeProvider({
  oferta,
  nichoFixo = null,
  cadastroAbertoInicial = false,
  children,
}: {
  oferta: OfertaHome;
  nichoFixo?: NichoHome | null;
  /** Página de cadastro: e-mail e senha já aparecem junto com o nome. */
  cadastroAbertoInicial?: boolean;
  children: ReactNode;
}) {
  const [nome, setNomeState] = useState("");
  const [nichoEscolhido, setNichoEscolhido] = useState<NichoHome | null>(null);
  const [inicio, setInicio] = useState<number | null>(null);
  const [agora, setAgora] = useState(0);
  const [parado, setParado] = useState<number | null>(null);
  const [cadastroAberto, setCadastroAberto] = useState(cadastroAbertoInicial);
  const reserva = useRef<string | null>(null);
  const reservou = useRef(false);

  const algumLote = NICHOS_HOME.some((n) => oferta.lotes[n]);
  const fundadorGeral = Boolean(oferta.ancora) && algumLote;

  const setNome = useCallback(
    (valor: string) => {
      setNomeState(valor);
      // O desafio começa na PRIMEIRA letra, nunca no carregamento.
      if (valor.trim().length > 0 && inicio === null) {
        const t = Date.now();
        setInicio(t);
        setAgora(t);
      }
      if (valor.trim().length > 0 && !reservou.current && fundadorGeral) {
        reservou.current = true;
        reservarVagaFundador()
          .then((r) => {
            reserva.current = r.reservaId;
          })
          .catch(() => undefined);
      }
    },
    [inicio, fundadorGeral],
  );

  useEffect(() => {
    if (inicio === null || parado !== null) return;
    const id = window.setInterval(() => setAgora(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [inicio, parado]);

  const nichoInferido = useMemo(
    () => nichoFixo ?? inferirNicho(nome, oferta.nichos),
    [nome, oferta.nichos, nichoFixo],
  );
  const nicho = nichoEscolhido ?? nichoInferido;
  const lote = nicho
    ? (oferta.lotes[nicho] ?? null)
    : (NICHOS_HOME.map((n) => oferta.lotes[n]).find(Boolean) ?? null);
  const comFundador = Boolean(oferta.ancora) && lote !== null;

  const fim = parado ?? agora;
  const restante =
    inicio === null ? null : Math.max(0, DESAFIO_SEGUNDOS - (fim - inicio) / 1000);

  const nomeLimpo = nome.trim();
  const valor: EstadoHome = {
    oferta,
    nichoFixo,
    nome,
    setNome,
    nomeExibido: nomeLimpo || "Seu Negócio",
    rotuloNome: nichoFixo === "BARBEARIA" ? "Nome da sua barbearia" : "Nome do seu negócio",
    slug: sugerirSlug(nomeLimpo) || "seu-negocio",
    nichoInferido,
    nichoEscolhido,
    setNichoEscolhido,
    nicho,
    lote,
    comFundador,
    restante,
    decorrido: () => (inicio === null ? 0 : (Date.now() - inicio) / 1000),
    parar: () => setParado(Date.now()),
    reservaId: () => reserva.current,
    cadastroAberto,
    abrirCadastro: (rolar = true) => {
      setCadastroAberto(true);
      const foco = nomeLimpo ? "hero-email" : "hero-nome";
      if (rolar) rolarAte(HERO_ID, foco);
      else window.setTimeout(() => document.getElementById(foco)?.focus(), 50);
    },
    irParaHero: () => rolarAte(HERO_ID, "hero-nome"),
  };

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
