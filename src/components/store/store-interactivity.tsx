"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  AvaliacaoPublica,
  ProdutoPublico,
  ProfissionalPublico,
  ServicoPublico,
} from "@/components/tenant-public/types";

export type FaqPublico = {
  id: string;
  pergunta: string;
  resposta: string;
};

export type StoreAgendarPrefill = {
  servicoId?: string;
  profissionalId?: string;
  pularServico?: boolean;
  pularProfissional?: boolean;
};

type StoreInteractivityContextValue = {
  slug: string;
  unidadeId: string | null;
  nicho: string | null;
  subSegmento: string | null;
  nomeNegocio: string;
  telefone: string | null;
  servicos: ServicoPublico[];
  profissionais: ProfissionalPublico[];
  produtos: ProdutoPublico[];
  avaliacoes: AvaliacaoPublica[];
  faqs: FaqPublico[];
  galeria: string[];
  /** false: sem serviço com preço ou sem horário — agendar vai pro WhatsApp. */
  agendaAberta: boolean;
  /** false: agenda fechada e sem WhatsApp — os botões de agendar somem. */
  podeAgendar: boolean;

  agendamentoOpen: boolean;
  agendamentoPrefill: StoreAgendarPrefill | null;
  openAgendamento: (prefill?: StoreAgendarPrefill) => void;
  closeAgendamento: () => void;

  profissionalAtivoId: string | null;
  openProfissional: (id: string) => void;
  closeProfissional: () => void;

  produtoAtivoId: string | null;
  openProduto: (id: string) => void;
  closeProduto: () => void;

  avaliacoesOpen: boolean;
  openAvaliacoes: () => void;
  closeAvaliacoes: () => void;

  galeriaIndex: number | null;
  openGaleria: (index: number) => void;
  closeGaleria: () => void;

  whatsappMensagem: string;
  setWhatsappMensagem: (msg: string) => void;
  openWhatsApp: (mensagem?: string) => void;
};

const StoreInteractivityContext =
  createContext<StoreInteractivityContextValue | null>(null);

export function StoreInteractivityProvider({
  slug,
  unidadeId,
  nicho = null,
  subSegmento = null,
  nomeNegocio,
  telefone,
  servicos,
  profissionais,
  produtos,
  avaliacoes,
  faqs,
  galeria,
  agendaAberta = true,
  whatsappAgendamento = null,
  children,
}: {
  slug: string;
  unidadeId?: string | null;
  nicho?: string | null;
  subSegmento?: string | null;
  nomeNegocio: string;
  telefone?: string | null;
  servicos: ServicoPublico[];
  profissionais: ProfissionalPublico[];
  produtos: ProdutoPublico[];
  avaliacoes: AvaliacaoPublica[];
  faqs?: FaqPublico[];
  galeria?: string[];
  agendaAberta?: boolean;
  whatsappAgendamento?: string | null;
  children: ReactNode;
}) {
  const [agendamentoOpen, setAgendamentoOpen] = useState(false);
  const [agendamentoPrefill, setAgendamentoPrefill] =
    useState<StoreAgendarPrefill | null>(null);
  const [profissionalAtivoId, setProfissionalAtivoId] = useState<string | null>(
    null,
  );
  const [produtoAtivoId, setProdutoAtivoId] = useState<string | null>(null);
  const [avaliacoesOpen, setAvaliacoesOpen] = useState(false);
  const [galeriaIndex, setGaleriaIndex] = useState<number | null>(null);
  const [whatsappMensagem, setWhatsappMensagem] = useState(
    `Olá! Vi o site de vocês e gostaria de mais informações.`,
  );

  const closeAgendamento = useCallback(() => {
    setAgendamentoOpen(false);
  }, []);

  const openProfissional = useCallback((id: string) => {
    setProfissionalAtivoId(id);
  }, []);

  const closeProfissional = useCallback(() => {
    setProfissionalAtivoId(null);
  }, []);

  const openProduto = useCallback((id: string) => {
    setProdutoAtivoId(id);
  }, []);

  const closeProduto = useCallback(() => {
    setProdutoAtivoId(null);
  }, []);

  const openAvaliacoes = useCallback(() => setAvaliacoesOpen(true), []);
  const closeAvaliacoes = useCallback(() => setAvaliacoesOpen(false), []);

  const openGaleria = useCallback((index: number) => {
    setGaleriaIndex(index);
  }, []);

  const closeGaleria = useCallback(() => setGaleriaIndex(null), []);

  const openWhatsApp = useCallback(
    (mensagem?: string) => {
      if (!telefone) return;
      const msg = mensagem ?? whatsappMensagem;
      const digits = telefone.replace(/\D/g, "");
      const numero =
        digits.startsWith("55") && digits.length >= 12
          ? digits
          : `55${digits}`;
      window.open(
        `https://wa.me/${numero}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    },
    [telefone, whatsappMensagem],
  );

  const openAgendamento = useCallback(
    (prefill?: StoreAgendarPrefill) => {
      if (!agendaAberta) {
        const numero = whatsappAgendamento ?? telefone;
        if (numero) {
          const servico = servicos.find((s) => s.id === prefill?.servicoId);
          const digits = numero.replace(/\D/g, "");
          const msg = servico
            ? `Olá! Vi o site de vocês e gostaria de agendar ${servico.nome}.`
            : "Olá! Vi o site de vocês e gostaria de agendar um horário.";
          window.open(
            `https://wa.me/${digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`}?text=${encodeURIComponent(msg)}`,
            "_blank",
            "noopener,noreferrer",
          );
        }
        return;
      }
      setAgendamentoPrefill(prefill ?? null);
      setAgendamentoOpen(true);
    },
    [agendaAberta, whatsappAgendamento, telefone, servicos],
  );

  const value = useMemo<StoreInteractivityContextValue>(
    () => ({
      slug,
      unidadeId: unidadeId ?? null,
      nicho,
      subSegmento,
      nomeNegocio,
      telefone: telefone ?? null,
      servicos,
      profissionais,
      produtos,
      avaliacoes,
      faqs: faqs ?? [],
      galeria: galeria ?? [],
      agendaAberta,
      podeAgendar: agendaAberta || Boolean(whatsappAgendamento ?? telefone),
      agendamentoOpen,
      agendamentoPrefill,
      openAgendamento,
      closeAgendamento,
      profissionalAtivoId,
      openProfissional,
      closeProfissional,
      produtoAtivoId,
      openProduto,
      closeProduto,
      avaliacoesOpen,
      openAvaliacoes,
      closeAvaliacoes,
      galeriaIndex,
      openGaleria,
      closeGaleria,
      whatsappMensagem,
      setWhatsappMensagem,
      openWhatsApp,
    }),
    [
      slug,
      unidadeId,
      nicho,
      subSegmento,
      nomeNegocio,
      telefone,
      servicos,
      profissionais,
      produtos,
      avaliacoes,
      faqs,
      galeria,
      agendaAberta,
      whatsappAgendamento,
      agendamentoOpen,
      agendamentoPrefill,
      openAgendamento,
      closeAgendamento,
      profissionalAtivoId,
      openProfissional,
      closeProfissional,
      produtoAtivoId,
      openProduto,
      closeProduto,
      avaliacoesOpen,
      openAvaliacoes,
      closeAvaliacoes,
      galeriaIndex,
      openGaleria,
      closeGaleria,
      whatsappMensagem,
      openWhatsApp,
    ],
  );

  return (
    <StoreInteractivityContext.Provider value={value}>
      {children}
    </StoreInteractivityContext.Provider>
  );
}

export function useStoreInteractivity() {
  const ctx = useContext(StoreInteractivityContext);
  if (!ctx) {
    throw new Error(
      "useStoreInteractivity deve ser usado dentro de StoreInteractivityProvider",
    );
  }
  return ctx;
}

/** Versão segura para temas que podem ou não estar no shell interativo. */
export function useStoreInteractivityOptional() {
  return useContext(StoreInteractivityContext);
}
