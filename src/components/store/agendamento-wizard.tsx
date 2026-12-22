"use client";

import { StoreSheet } from "@/components/store/store-sheet";
import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import { toDateKeyBR } from "@/lib/agenda-date";
import { isNichoEstetica, isNichoPetshop } from "@/lib/nicho";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { PORTE_LABELS, PORTE_VALUES } from "@/lib/petshop";
import {
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Share2,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

const SEM_PREFERENCIA = "qualquer";

type DiaEstadia = { dateKey: string; livres: number; vagas: number };

const HORAS_CHECKIN = Array.from({ length: 27 }, (_, i) => {
  const minutos = 7 * 60 + i * 30;
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
});

type SlotResposta = {
  hora: string;
  disponivel: boolean;
  /** Passeio em grupo: pets já no horário e o máximo. */
  ocupacao?: { atual: number; max: number };
};

function formatDateLabel(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(date);
}

function buildNextDays(count: number) {
  const keys: string[] = [];
  const start = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    keys.push(toDateKeyBR(d));
  }
  return keys;
}

function buildIcsLink(params: {
  titulo: string;
  inicio: Date;
  fim: Date;
  descricao: string;
}) {
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Poeira Tecnologia//Agendamento//PT",
    "BEGIN:VEVENT",
    `DTSTART:${fmt(params.inicio)}`,
    `DTEND:${fmt(params.fim)}`,
    `SUMMARY:${params.titulo}`,
    `DESCRIPTION:${params.descricao.replace(/\n/g, "\\n")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export function AgendamentoWizard() {
  const {
    slug,
    unidadeId,
    nicho,
    subSegmento,
    nomeNegocio,
    telefone,
    servicos,
    profissionais,
    agendamentoOpen,
    agendamentoPrefill,
    closeAgendamento,
  } = useStoreInteractivity();
  const isPetshop = isNichoPetshop(nicho);
  const vocabEstetica = isNichoEstetica(nicho)
    ? vocabDe(nicho, subSegmento)
    : null;

  const [etapa, setEtapa] = useState(1);
  const [servicoIds, setServicoIds] = useState<string[]>([]);
  const [profissionalId, setProfissionalId] = useState<string | null>(null);
  const [dateKey, setDateKey] = useState<string | null>(null);
  const [horario, setHorario] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [telefoneCliente, setTelefoneCliente] = useState("");
  const [emailCliente, setEmailCliente] = useState("");
  const [petId, setPetId] = useState("");
  const [petNome, setPetNome] = useState("");
  const [petRaca, setPetRaca] = useState("");
  const [petPorte, setPetPorte] = useState("");
  /** Passeio em grupo: pets cadastrados escolhidos e se vai cadastrar mais um. */
  const [petIdsGrupo, setPetIdsGrupo] = useState<string[]>([]);
  /** Hotel e creche: datas da estadia e vagas por dia. */
  const [checkoutKey, setCheckoutKey] = useState<string | null>(null);
  const [checkinHora, setCheckinHora] = useState("09:00");
  const [diasEstadia, setDiasEstadia] = useState<DiaEstadia[]>([]);
  const [diasEstadiaLoading, setDiasEstadiaLoading] = useState(false);
  const [petNovoGrupo, setPetNovoGrupo] = useState(false);
  const [petsTutor, setPetsTutor] = useState<
    Array<{ id: string; nome: string; raca: string | null; fotoUrl: string | null }>
  >([]);
  const [slots, setSlots] = useState<SlotResposta[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<{
    /** Demo do contato frio: nada foi gravado. */
    demo?: boolean;
    codigo: string;
    dataHoraInicio: string;
    dataHoraFim: string;
    profissionalNome: string;
    servicosNomes: string[];
    valorTotal: number;
  } | null>(null);

  const dias = useMemo(() => buildNextDays(30), []);

  useEffect(() => {
    if (!agendamentoOpen) return;

    const prefill = agendamentoPrefill;
    const initialServicos = prefill?.servicoId ? [prefill.servicoId] : [];
    const initialPro =
      prefill?.profissionalId && prefill.profissionalId !== SEM_PREFERENCIA
        ? prefill.profissionalId
        : prefill?.profissionalId === SEM_PREFERENCIA
          ? SEM_PREFERENCIA
          : null;

    setServicoIds(initialServicos);
    setProfissionalId(initialPro);
    setDateKey(null);
    setHorario(null);
    setNome("");
    setTelefoneCliente("");
    setEmailCliente("");
    setPetId("");
    setPetNome("");
    setPetRaca("");
    setPetPorte("");
    setPetIdsGrupo([]);
    setPetNovoGrupo(false);
    setCheckoutKey(null);
    setDiasEstadia([]);
    setPetsTutor([]);
    setSlots([]);
    setErro(null);
    setConfirmacao(null);
    setEnviando(false);

    if (prefill?.pularServico && initialServicos.length > 0) {
      setEtapa(prefill?.pularProfissional && initialPro ? 3 : 2);
    } else if (prefill?.pularProfissional && initialPro) {
      setEtapa(initialServicos.length > 0 ? 3 : 1);
    } else {
      setEtapa(1);
    }
  }, [agendamentoOpen, agendamentoPrefill]);

  useEffect(() => {
    if (!agendamentoOpen || !isPetshop) {
      setPetsTutor([]);
      return;
    }
    const digits = telefoneCliente.replace(/\D/g, "");
    if (digits.length < 8) {
      setPetsTutor([]);
      return;
    }
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ telefone: telefoneCliente });
      if (unidadeId) params.set("unidadeId", unidadeId);
      void fetch(`/api/store/${slug}/pets?${params}`)
        .then((res) => res.json())
        .then((data: { pets?: Array<{ id: string; nome: string; raca: string | null; fotoUrl: string | null }> }) => {
          const pets = data.pets ?? [];
          setPetsTutor(pets);
          if (pets.length === 1) {
            setPetId(pets[0].id);
            setPetIdsGrupo([pets[0].id]);
          }
        })
        .catch(() => setPetsTutor([]));
    }, 400);
    return () => clearTimeout(timer);
  }, [agendamentoOpen, isPetshop, telefoneCliente, slug, unidadeId]);

  useEffect(() => {
    const estadiaSelecionada = servicoIds.some((id) => {
      const t = servicos.find((s) => s.id === id)?.tipo;
      return t === "HOSPEDAGEM" || t === "CRECHE";
    });
    if (!agendamentoOpen || !dateKey || servicoIds.length === 0 || estadiaSelecionada) {
      setSlots([]);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function load() {
      setSlotsLoading(true);
      setErro(null);
      try {
        const params = new URLSearchParams({
          data: dateKey!,
          servicoIds: servicoIds.join(","),
        });
        if (unidadeId) params.set("unidadeId", unidadeId);
        if (profissionalId && profissionalId !== SEM_PREFERENCIA) {
          params.set("profissionalId", profissionalId);
        }

        const res = await fetch(
          `/api/store/${slug}/disponibilidade?${params}`,
          { signal: controller.signal },
        );
        const data = (await res.json()) as {
          slots?: SlotResposta[];
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setErro(data.error ?? "Não foi possível carregar horários.");
          setSlots([]);
          return;
        }
        setSlots(data.slots ?? []);
      } catch (e) {
        if (cancelled || (e instanceof DOMException && e.name === "AbortError")) {
          return;
        }
        setErro("Não foi possível carregar horários.");
        setSlots([]);
      } finally {
        if (!cancelled) setSlotsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    agendamentoOpen,
    dateKey,
    servicoIds,
    servicos,
    profissionalId,
    slug,
    unidadeId,
  ]);

  const servicoEstadiaId = (() => {
    if (servicoIds.length !== 1) return null;
    const t = servicos.find((s) => s.id === servicoIds[0])?.tipo;
    return t === "HOSPEDAGEM" || t === "CRECHE" ? servicoIds[0] : null;
  })();

  useEffect(() => {
    if (!agendamentoOpen || !servicoEstadiaId) {
      setDiasEstadia([]);
      return;
    }
    let cancelado = false;
    setDiasEstadiaLoading(true);
    const params = new URLSearchParams({ servicoId: servicoEstadiaId, dias: "60" });
    if (unidadeId) params.set("unidadeId", unidadeId);
    void fetch(`/api/store/${slug}/estadia?${params}`)
      .then((res) => res.json())
      .then((data: { dias?: DiaEstadia[] }) => {
        if (!cancelado) setDiasEstadia(data.dias ?? []);
      })
      .catch(() => {
        if (!cancelado) setErro("Não foi possível carregar as vagas.");
      })
      .finally(() => {
        if (!cancelado) setDiasEstadiaLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [agendamentoOpen, servicoEstadiaId, slug, unidadeId]);

  const selecionados = useMemo(
    () => servicos.filter((s) => servicoIds.includes(s.id)),
    [servicos, servicoIds],
  );

  const totalPreco = selecionados.reduce(
    (acc, s) => acc + Number(s.preco),
    0,
  );
  const totalDuracao = selecionados.reduce(
    (acc, s) => acc + s.duracaoMinutos,
    0,
  );

  // Passeio em grupo: um serviço só, com mais de um pet por horário.
  const emGrupo =
    isPetshop &&
    selecionados.length === 1 &&
    (selecionados[0].capacidadePorHorario ?? 1) > 1;
  const slotEscolhido = slots.find((s) => s.hora === horario);
  const vagasRestantes = slotEscolhido?.ocupacao
    ? slotEscolhido.ocupacao.max - slotEscolhido.ocupacao.atual
    : 1;
  const petNovoValido =
    petNome.trim().length >= 2 && Boolean(petPorte);
  const petsNoGrupo = petIdsGrupo.length + (petNovoGrupo || petsTutor.length === 0 ? 1 : 0);
  const tipoEstadia =
    selecionados.length === 1 &&
    (selecionados[0].tipo === "HOSPEDAGEM" || selecionados[0].tipo === "CRECHE")
      ? selecionados[0].tipo
      : null;
  const hospedagem = tipoEstadia === "HOSPEDAGEM";
  const multiPets = emGrupo || Boolean(tipoEstadia);
  const livresPorDia = new Map(diasEstadia.map((d) => [d.dateKey, d.livres]));
  /** Noites da estadia (checkin até a véspera do checkout). */
  const noitesEstadia =
    hospedagem && dateKey && checkoutKey
      ? diasEstadia.filter((d) => d.dateKey >= dateKey && d.dateKey < checkoutKey)
      : [];
  const vagasEstadia = !tipoEstadia
    ? 0
    : hospedagem
      ? noitesEstadia.length > 0
        ? Math.min(...noitesEstadia.map((d) => d.livres))
        : 0
      : dateKey
        ? (livresPorDia.get(dateKey) ?? 0)
        : 0;
  const vagasDisponiveis = tipoEstadia ? vagasEstadia : vagasRestantes;
  /** Checkout possível: depois do check-in e sem noite lotada no caminho. */
  const checkoutsPossiveis = (() => {
    if (!hospedagem || !dateKey) return [] as string[];
    const lista: string[] = [];
    for (const d of diasEstadia) {
      if (d.dateKey < dateKey) continue;
      if (d.livres <= 0) {
        if (d.dateKey > dateKey) lista.push(d.dateKey);
        break;
      }
      const prox = new Date(`${d.dateKey}T12:00:00Z`);
      prox.setUTCDate(prox.getUTCDate() + 1);
      lista.push(prox.toISOString().slice(0, 10));
      if (lista.length >= 14) break;
    }
    return [...new Set(lista)].filter((k) => k > dateKey);
  })();
  const fatorPreco = hospedagem ? noitesEstadia.length : 1;
  const totalPets = multiPets ? petsNoGrupo : 1;

  function alternarPetGrupo(id: string) {
    setPetIdsGrupo((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id],
    );
  }

  const profissionalSelecionado =
    profissionalId && profissionalId !== SEM_PREFERENCIA
      ? profissionais.find((p) => p.id === profissionalId)
      : null;

  function toggleServico(id: string) {
    const clicado = servicos.find((s) => s.id === id);
    const clicadoEstadia = clicado?.tipo === "HOSPEDAGEM" || clicado?.tipo === "CRECHE";
    setServicoIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      // Hotel e creche vão sozinhos; escolher outro serviço troca a seleção.
      if (clicadoEstadia) return [id];
      const semEstadia = prev.filter((x) => {
        const t = servicos.find((s) => s.id === x)?.tipo;
        return t !== "HOSPEDAGEM" && t !== "CRECHE";
      });
      return [...semEstadia, id];
    });
    setDateKey(null);
    setCheckoutKey(null);
  }

  function podeAvancar() {
    if (etapa === 1) return servicoIds.length > 0;
    if (etapa === 2) return Boolean(profissionalId);
    if (etapa === 3) {
      if (tipoEstadia) {
        return Boolean(dateKey) && (!hospedagem || noitesEstadia.length > 0) && vagasEstadia > 0;
      }
      return Boolean(dateKey && horario);
    }
    if (etapa === 4) {
      const emailOk =
        emailCliente.trim().length === 0 ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCliente.trim());
      const dadosOk =
        nome.trim().length >= 2 &&
        telefoneCliente.replace(/\D/g, "").length >= 8 &&
        emailOk;
      if (!isPetshop) return dadosOk;
      if (multiPets) {
        const novoPedido = petNovoGrupo || petsTutor.length === 0;
        return (
          dadosOk &&
          petsNoGrupo >= 1 &&
          petsNoGrupo <= vagasDisponiveis &&
          (!novoPedido || petNovoValido)
        );
      }
      const petOk =
        Boolean(petId) ||
        (petNome.trim().length >= 2 &&
          Boolean(petPorte));
      return dadosOk && petOk;
    }
    if (etapa === 5) return true;
    return false;
  }

  async function confirmarEstadia() {
    if (!dateKey || !tipoEstadia) return;
    setEnviando(true);
    setErro(null);
    try {
      const novoPedido = petNovoGrupo || petsTutor.length === 0;
      const res = await fetch(`/api/store/${slug}/agendar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estadia: true,
          unidadeId,
          servicoId: servicoIds[0],
          checkinKey: dateKey,
          checkinHora: hospedagem ? checkinHora : undefined,
          checkoutKey: hospedagem ? checkoutKey : undefined,
          clienteNome: nome.trim(),
          clienteTelefone: telefoneCliente.trim(),
          clienteEmail: emailCliente.trim() || undefined,
          petIds: petIdsGrupo,
          ...(novoPedido
            ? { petNome: petNome.trim(), petRaca: petRaca.trim() || undefined, petPorte: petPorte || undefined }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        agendamento?: {
          demo?: boolean;
          codigo: string;
          dataHoraInicio: string;
          dataHoraFim: string;
          profissionalNome: string;
          servicosNomes: string[];
          valorTotal: number;
        };
      };
      if (!res.ok || !data.ok || !data.agendamento) {
        setErro(data.error ?? "Não foi possível confirmar a reserva.");
        return;
      }
      setConfirmacao(data.agendamento);
      setEtapa(6);
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  async function confirmar() {
    if (tipoEstadia) return confirmarEstadia();
    if (!dateKey || !horario || !profissionalId) return;
    setEnviando(true);
    setErro(null);

    try {
      const res = await fetch(`/api/store/${slug}/agendar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          servicoIds,
          profissionalId:
            profissionalId === SEM_PREFERENCIA ? null : profissionalId,
          dateKey,
          horaInicio: horario,
          clienteNome: nome.trim(),
          clienteTelefone: telefoneCliente.trim(),
          clienteEmail: emailCliente.trim() || undefined,
          unidadeId,
          ...(isPetshop && emGrupo
            ? {
                petIds: petIdsGrupo,
                ...(petNovoGrupo || petsTutor.length === 0
                  ? {
                      petNome: petNome.trim() || undefined,
                      petRaca: petRaca.trim() || undefined,
                      petPorte: petPorte || undefined,
                    }
                  : {}),
              }
            : isPetshop
            ? {
                petId: petId || undefined,
                petNome: petNome.trim() || undefined,
                petRaca: petRaca.trim() || undefined,
                petPorte: petPorte || undefined,
              }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        agendamento?: {
          demo?: boolean;
          codigo?: string;
          agendamentoId?: string;
          dataHoraInicio: string;
          dataHoraFim: string;
          profissionalNome: string;
          servicosNomes: string[];
          valorTotal: number;
        };
      };

      if (!res.ok || !data.ok || !data.agendamento) {
        setErro(data.error ?? "Não foi possível confirmar o agendamento.");
        return;
      }

      setConfirmacao({
        ...data.agendamento,
        codigo:
          data.agendamento.codigo ??
          data.agendamento.agendamentoId?.slice(-8).toUpperCase() ??
          "",
      });
      setEtapa(6);
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  // Quem vai ser atendido, pra conferir antes de confirmar.
  const petsDaReserva = !isPetshop
    ? []
    : emGrupo || tipoEstadia
      ? [
          ...petsTutor.filter((pet) => petIdsGrupo.includes(pet.id)).map((pet) => pet.nome),
          ...(petNovoGrupo || petsTutor.length === 0 ? [petNome.trim()] : []),
        ].filter(Boolean)
      : [petsTutor.find((pet) => pet.id === petId)?.nome ?? petNome.trim()].filter(Boolean);

  const titulo =
    etapa === 6
      ? tipoEstadia
        ? "Reserva feita"
        : "Tudo certo"
      : etapa === 1
        ? vocabEstetica
          ? `Escolha o ${vocabEstetica.servico.toLowerCase()}`
          : "Escolha o serviço"
        : etapa === 2
          ? vocabEstetica
            ? "Escolha a profissional"
            : "Escolha o profissional"
          : etapa === 3
            ? tipoEstadia === "HOSPEDAGEM"
              ? "Check-in e check-out"
              : tipoEstadia === "CRECHE"
                ? "Dia da creche"
                : "Data e horário"
            : etapa === 4
              ? "Seus dados"
              : "Confirmação";

  return (
    <StoreSheet
      open={agendamentoOpen}
      onClose={closeAgendamento}
      variant="modal"
      title={titulo}
      description={
        etapa < 6
          ? `Etapa ${Math.min(etapa, 5)} de 5 · ${nomeNegocio}`
          : undefined
      }
    >
      <div className={`flex min-h-full flex-col gap-5 ${etapa < 6 ? "" : "pb-6"}`}>
        {etapa === 1 ? (
          <ul className="space-y-2">
            {servicos.map((servico) => {
              const ativo = servicoIds.includes(servico.id);
              return (
                <li key={servico.id}>
                  <button
                    type="button"
                    onClick={() => toggleServico(servico.id)}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-3.5 text-left transition-colors ${
                      ativo
                        ? "border-[var(--store-accent,var(--accent))] bg-[color-mix(in_srgb,var(--store-accent,var(--accent))_12%,transparent)]"
                        : "border-[var(--store-border,var(--border))] hover:border-[var(--store-accent,var(--accent))]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[1rem] font-medium">{servico.nome}</p>
                      <p className="mt-0.5 text-[0.9rem] text-[var(--store-text-muted,var(--muted))]">
                        {servico.tipo === "HOSPEDAGEM"
                          ? "Diária por noite"
                          : servico.tipo === "CRECHE"
                            ? "Por dia"
                            : formatarDuracao(servico.duracaoMinutos)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[1rem] font-semibold tabular-nums">
                        {formatarMoeda(servico.preco)}
                      </span>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                          ativo
                            ? "border-[var(--store-accent,var(--accent))] bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]"
                            : "border-[var(--store-border,var(--border))]"
                        }`}
                      >
                        {ativo ? <Check className="h-3.5 w-3.5" /> : null}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {etapa === 2 ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setProfissionalId(SEM_PREFERENCIA)}
              className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-center transition-colors ${
                profissionalId === SEM_PREFERENCIA
                  ? "border-[var(--store-accent,var(--accent))] bg-[color-mix(in_srgb,var(--store-accent,var(--accent))_12%,transparent)]"
                  : "border-[var(--store-border,var(--border))]"
              }`}
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--store-bg-alt,var(--surface))] text-[1.4rem]">
                ★
              </span>
              <span className="text-[0.95rem] font-medium">Sem preferência</span>
              <span className="text-[0.85rem] text-[var(--store-text-muted,var(--muted))]">
                Qualquer disponível
              </span>
            </button>
            {profissionais.map((pro) => {
              const ativo = profissionalId === pro.id;
              return (
                <button
                  key={pro.id}
                  type="button"
                  onClick={() => setProfissionalId(pro.id)}
                  className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-4 text-center transition-colors ${
                    ativo
                      ? "border-[var(--store-accent,var(--accent))] bg-[color-mix(in_srgb,var(--store-accent,var(--accent))_12%,transparent)]"
                      : "border-[var(--store-border,var(--border))]"
                  }`}
                >
                  <span className="relative h-16 w-16 overflow-hidden rounded-full bg-[var(--store-bg-alt,var(--surface))]">
                    {pro.foto ? (
                      <Image
                        src={pro.foto}
                        alt={pro.nome}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-xl font-semibold">
                        {pro.nome.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </span>
                  <span className="text-[0.95rem] font-medium leading-tight">
                    {pro.nome}
                  </span>
                  {pro.especialidade ? (
                    <span className="line-clamp-2 text-[0.85rem] text-[var(--store-text-muted,var(--muted))]">
                      {pro.especialidade}
                    </span>
                  ) : null}
                  {pro.notaMedia != null && (pro.totalAvaliacoes ?? 0) > 0 ? (
                    <span className="text-[0.9rem] font-medium">
                      ★ {pro.notaMedia.toFixed(1)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {etapa === 3 && tipoEstadia ? (
          <div className="space-y-5">
            {diasEstadiaLoading ? (
              <div className="flex items-center gap-2 py-6 text-[var(--store-text-muted,var(--muted))]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando vagas…
              </div>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-[0.95rem] font-medium">
                    {hospedagem ? "Check-in" : "Escolha o dia"}
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {diasEstadia.slice(0, 30).map((d) => {
                      const ativo = dateKey === d.dateKey;
                      const lotado = d.livres <= 0;
                      return (
                        <button
                          key={d.dateKey}
                          type="button"
                          disabled={lotado}
                          onClick={() => {
                            setDateKey(d.dateKey);
                            setCheckoutKey(null);
                          }}
                          className={`rounded-lg border px-1.5 py-2 text-center text-[0.85rem] leading-tight transition-colors ${
                            lotado
                              ? "cursor-not-allowed border-transparent bg-[var(--store-bg-alt,var(--surface))] text-[var(--store-text-muted,var(--muted))] line-through opacity-60"
                              : ativo
                                ? "border-[var(--store-accent,var(--accent))] bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]"
                                : "border-[var(--store-border,var(--border))] hover:border-[var(--store-accent,var(--accent))]"
                          }`}
                        >
                          <span className="block">{formatDateLabel(d.dateKey)}</span>
                          <span className="mt-0.5 block text-[0.75rem] opacity-80">
                            {lotado ? "sem vaga" : d.livres === 1 ? "1 vaga" : `${d.livres} vagas`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {hospedagem && dateKey ? (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-[0.95rem] font-medium">Hora de chegada</span>
                      <select
                        value={checkinHora}
                        onChange={(e) => setCheckinHora(e.target.value)}
                        className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                      >
                        {HORAS_CHECKIN.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div>
                      <p className="mb-2 text-[0.95rem] font-medium">Check-out</p>
                      {checkoutsPossiveis.length === 0 ? (
                        <p className="text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
                          Sem noites livres a partir dessa data. Escolha outro check-in.
                        </p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                          {checkoutsPossiveis.map((key) => {
                            const ativo = checkoutKey === key;
                            const noites = Math.round(
                              (new Date(`${key}T12:00:00Z`).getTime() -
                                new Date(`${dateKey}T12:00:00Z`).getTime()) /
                                86_400_000,
                            );
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setCheckoutKey(key)}
                                className={`rounded-lg border px-1.5 py-2 text-center text-[0.85rem] leading-tight transition-colors ${
                                  ativo
                                    ? "border-[var(--store-accent,var(--accent))] bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]"
                                    : "border-[var(--store-border,var(--border))] hover:border-[var(--store-accent,var(--accent))]"
                                }`}
                              >
                                <span className="block">{formatDateLabel(key)}</span>
                                <span className="mt-0.5 block text-[0.75rem] opacity-80">
                                  {noites} {noites === 1 ? "noite" : "noites"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : null}

                {dateKey && (!hospedagem || checkoutKey) ? (
                  <p className="rounded-xl border border-[var(--store-border,var(--border))] bg-[var(--store-bg-alt,var(--surface))] px-4 py-3 text-[0.95rem]">
                    {formatarMoeda(totalPreco)}
                    {hospedagem
                      ? ` × ${noitesEstadia.length} ${noitesEstadia.length === 1 ? "noite" : "noites"}`
                      : ""}{" "}
                    por pet ={" "}
                    <strong className="tabular-nums">
                      {formatarMoeda(totalPreco * fatorPreco)}
                    </strong>
                    <span className="block text-[0.85rem] text-[var(--store-text-muted,var(--muted))]">
                      {vagasEstadia === 1
                        ? "Resta 1 vaga nessas datas."
                        : `Restam ${vagasEstadia} vagas nessas datas.`}{" "}
                      Você escolhe os pets no próximo passo.
                    </span>
                  </p>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {etapa === 3 && !tipoEstadia ? (
          <div className="space-y-4">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {dias.map((key) => {
                const ativo = dateKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setDateKey(key);
                      setHorario(null);
                    }}
                    className={`min-w-[4.6rem] shrink-0 rounded-xl border px-2.5 py-2.5 text-center text-[0.9rem] transition-colors ${
                      ativo
                        ? "border-[var(--store-accent,var(--accent))] bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]"
                        : "border-[var(--store-border,var(--border))]"
                    }`}
                  >
                    {formatDateLabel(key)}
                  </button>
                );
              })}
            </div>

            {!dateKey ? (
              <p className="text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
                Selecione uma data para ver os horários.
              </p>
            ) : slotsLoading ? (
              <div className="flex items-center gap-2 py-6 text-[var(--store-text-muted,var(--muted))]">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando horários…
              </div>
            ) : slots.length === 0 ? (
              <p className="text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
                Nenhum horário disponível neste dia. Tente outra data.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((slot) => {
                  const ativo = horario === slot.hora;
                  const disabled = !slot.disponivel;
                  return (
                    <button
                      key={slot.hora}
                      type="button"
                      disabled={disabled}
                      onClick={() => setHorario(slot.hora)}
                      className={`rounded-lg border px-2 py-2.5 text-[0.95rem] tabular-nums transition-colors ${
                        disabled
                          ? "cursor-not-allowed border-transparent bg-[var(--store-bg-alt,var(--surface))] text-[var(--store-text-muted,var(--muted))] opacity-50"
                          : ativo
                            ? "border-[var(--store-accent,var(--accent))] bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]"
                            : "border-[var(--store-border,var(--border))] hover:border-[var(--store-accent,var(--accent))]"
                      }`}
                    >
                      <span className="block">{slot.hora}</span>
                      {slot.ocupacao ? (
                        <span className="mt-0.5 block text-[0.75rem] leading-tight opacity-80">
                          {(() => {
                            const restam = slot.ocupacao.max - slot.ocupacao.atual;
                            return restam === 1 ? "resta 1 vaga" : `restam ${restam} vagas`;
                          })()}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}

        {etapa === 4 ? (
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[0.95rem] font-medium">
                Seu nome
              </span>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                autoComplete="name"
                className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                placeholder="Como devemos te chamar?"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[0.95rem] font-medium">
                WhatsApp / telefone
              </span>
              <input
                type="tel"
                value={telefoneCliente}
                onChange={(e) => setTelefoneCliente(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                placeholder="(11) 99999-9999"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[0.95rem] font-medium">
                E-mail <span className="font-normal opacity-70">(opcional)</span>
              </span>
              <input
                type="email"
                value={emailCliente}
                onChange={(e) => setEmailCliente(e.target.value)}
                autoComplete="email"
                inputMode="email"
                className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                placeholder="voce@email.com"
              />
            </label>

            {isPetshop && multiPets ? (
              <div className="space-y-3 rounded-xl border border-[var(--store-border,var(--border))] p-3">
                <p className="text-[0.95rem] font-medium">
                  {tipoEstadia === "HOSPEDAGEM"
                    ? "Quais pets vão se hospedar?"
                    : tipoEstadia === "CRECHE"
                      ? "Quais pets vão para a creche?"
                      : "Quais pets vão no passeio?"}
                </p>
                <p className="text-[0.85rem] text-[var(--store-text-muted,var(--muted))]">
                  {vagasDisponiveis === 1
                    ? `Resta 1 vaga ${tipoEstadia ? "nessas datas" : "nesse horário"}.`
                    : `Restam ${vagasDisponiveis} vagas ${tipoEstadia ? "nessas datas" : "nesse horário"}.`}
                </p>
                {petsTutor.length > 0 ? (
                  <div className="grid gap-2">
                    {petsTutor.map((pet) => {
                      const marcado = petIdsGrupo.includes(pet.id);
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          aria-pressed={marcado}
                          onClick={() => alternarPetGrupo(pet.id)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[0.95rem] ${
                            marcado
                              ? "border-[var(--store-accent,var(--accent))] bg-[color-mix(in_srgb,var(--store-accent,var(--accent))_12%,transparent)]"
                              : "border-[var(--store-border,var(--border))]"
                          }`}
                        >
                          <span
                            aria-hidden
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                              marcado
                                ? "border-[var(--store-accent,var(--accent))] bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]"
                                : "border-[var(--store-border,var(--border))]"
                            }`}
                          >
                            {marcado ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                          </span>
                          {pet.nome}
                          {pet.raca ? ` (${pet.raca})` : ""}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setPetNovoGrupo((v) => !v)}
                      className="text-left text-[0.85rem] underline"
                    >
                      {petNovoGrupo ? "Não cadastrar outro pet" : "Cadastrar outro pet"}
                    </button>
                  </div>
                ) : null}
                {petNovoGrupo || petsTutor.length === 0 ? (
                  <div className="grid gap-2">
                    <input
                      value={petNome}
                      onChange={(e) => setPetNome(e.target.value)}
                      placeholder="Nome do pet"
                      className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                    />
                    <input
                      value={petRaca}
                      onChange={(e) => setPetRaca(e.target.value)}
                      placeholder="Raça (opcional)"
                      className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                    />
                    <select
                      value={petPorte}
                      onChange={(e) => setPetPorte(e.target.value)}
                      className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                    >
                      <option value="">Porte</option>
                      {PORTE_VALUES.map((value) => (
                        <option key={value} value={value}>
                          {PORTE_LABELS[value]}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                {petsNoGrupo > vagasDisponiveis ? (
                  <p className="text-[0.85rem] font-medium text-red-600">
                    Você escolheu {petsNoGrupo} pets e {tipoEstadia ? "as datas têm" : "o horário tem"}{" "}
                    {vagasDisponiveis} {vagasDisponiveis === 1 ? "vaga" : "vagas"}.
                  </p>
                ) : null}
              </div>
            ) : isPetshop ? (
              <div className="space-y-3 rounded-xl border border-[var(--store-border,var(--border))] p-3">
                <p className="text-[0.95rem] font-medium">Pet</p>
                {petsTutor.length > 0 ? (
                  <div className="grid gap-2">
                    {petsTutor.map((pet) => (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => setPetId(pet.id)}
                        className={`rounded-xl border px-3 py-2 text-left text-[0.95rem] ${
                          petId === pet.id
                            ? "border-[var(--store-accent,var(--accent))] bg-[color-mix(in_srgb,var(--store-accent,var(--accent))_12%,transparent)]"
                            : "border-[var(--store-border,var(--border))]"
                        }`}
                      >
                        {pet.nome}
                        {pet.raca ? ` (${pet.raca})` : ""}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPetId("")}
                      className="text-left text-[0.85rem] underline"
                    >
                      Cadastrar outro pet
                    </button>
                  </div>
                ) : null}
                {!petId ? (
                  <div className="grid gap-2">
                    <input
                      value={petNome}
                      onChange={(e) => setPetNome(e.target.value)}
                      placeholder="Nome do pet"
                      className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                    />
                    <input
                      value={petRaca}
                      onChange={(e) => setPetRaca(e.target.value)}
                      placeholder="Raça (opcional)"
                      className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                    />
                    <select
                      value={petPorte}
                      onChange={(e) => setPetPorte(e.target.value)}
                      className="w-full rounded-xl border border-[var(--store-border,var(--border))] bg-transparent px-3.5 py-3 text-[1rem] outline-none focus:border-[var(--store-accent,var(--accent))]"
                    >
                      <option value="">Porte</option>
                      {PORTE_VALUES.map((value) => (
                        <option key={value} value={value}>
                          {PORTE_LABELS[value]}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {etapa === 5 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--store-border,var(--border))] bg-[var(--store-bg-alt,var(--surface))] px-4 py-3.5 text-[0.95rem]">
              <p className="font-medium">
                {selecionados.map((s) => s.nome).join(" · ")}
              </p>
              {tipoEstadia ? (
                <p className="mt-1 text-[var(--store-text-muted,var(--muted))]">
                  {hospedagem
                    ? `Check-in ${dateKey ? formatDateLabel(dateKey) : ""} às ${checkinHora} · Check-out ${checkoutKey ? formatDateLabel(checkoutKey) : ""} (${noitesEstadia.length} ${noitesEstadia.length === 1 ? "noite" : "noites"})`
                    : `Creche · ${dateKey ? formatDateLabel(dateKey) : ""}`}
                </p>
              ) : (
              <p className="mt-1 text-[var(--store-text-muted,var(--muted))]">
                {profissionalSelecionado
                  ? profissionalSelecionado.nome
                  : "Qualquer profissional"}
                {" · "}
                {dateKey ? formatDateLabel(dateKey) : ""} às {horario}
              </p>
              )}
              <p className="mt-2 font-semibold tabular-nums">
                {tipoEstadia
                  ? `${formatarMoeda(totalPreco)}${hospedagem ? ` × ${noitesEstadia.length} ${noitesEstadia.length === 1 ? "noite" : "noites"}` : ""} × ${totalPets} ${totalPets === 1 ? "pet" : "pets"} = ${formatarMoeda(totalPreco * fatorPreco * totalPets)}`
                  : emGrupo && totalPets > 1
                  ? `${totalPets} pets × ${formatarMoeda(totalPreco)} = ${formatarMoeda(totalPreco * totalPets)}`
                  : formatarMoeda(totalPreco)}
                {tipoEstadia ? null : ` · ${formatarDuracao(totalDuracao)}`}
              </p>
              {petsDaReserva.length > 0 ? <p className="mt-3">{petsDaReserva.join(", ")}</p> : null}
              <p className={petsDaReserva.length > 0 ? "" : "mt-3"}>
                {nome}
                <br />
                {telefoneCliente}
                {emailCliente.trim() ? (
                  <>
                    <br />
                    {emailCliente.trim()}
                  </>
                ) : null}
              </p>
            </div>
            <p className="text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
              Confira os dados e finalize. Não é necessário criar conta.
            </p>
          </div>
        ) : null}

        {etapa === 6 && confirmacao ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--store-accent,var(--accent))] text-[var(--store-accent-text,#fff)]">
              <Check className="h-8 w-8" strokeWidth={2.5} />
            </span>
            <div>
              <p className="text-[1.25rem] font-semibold">
                {tipoEstadia ? "Reserva confirmada!" : "Agendamento confirmado!"}
              </p>
              {confirmacao.codigo ? (
                <p className="mt-2 text-[1.05rem] font-semibold tracking-wide">
                  Código {confirmacao.codigo}
                </p>
              ) : null}
              <p className="mt-2 text-[0.95rem] text-[var(--store-text-muted,var(--muted))]">
                {confirmacao.servicosNomes.join(" · ")}
                <br />
                {confirmacao.profissionalNome} ·{" "}
                {new Intl.DateTimeFormat("pt-BR", {
                  dateStyle: "full",
                  timeStyle: "short",
                  timeZone: "America/Sao_Paulo",
                }).format(new Date(confirmacao.dataHoraInicio))}
              </p>
              {confirmacao.demo ? (
                <p className="mt-3 text-xs text-[var(--store-text-muted,var(--muted))]">
                  Demonstração — nenhum horário foi marcado.
                </p>
              ) : null}
            </div>

            <div className="flex w-full flex-col gap-2 pt-2">
              <a
                href={buildIcsLink({
                  titulo: `${confirmacao.servicosNomes.join(" + ")} — ${nomeNegocio}`,
                  inicio: new Date(confirmacao.dataHoraInicio),
                  fim: new Date(confirmacao.dataHoraFim),
                  descricao: `Agendamento em ${nomeNegocio} com ${confirmacao.profissionalNome}. Código ${confirmacao.codigo}`,
                })}
                download="agendamento.ics"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--store-border,var(--border))] px-4 py-3 text-[0.95rem] font-medium"
              >
                <CalendarPlus className="h-4 w-4" />
                Adicionar ao calendário
              </a>
              {telefone ? (
                <a
                  href={buildWhatsAppLink(
                    telefone,
                    `Olá! Confirmei um agendamento em ${nomeNegocio} (código ${confirmacao.codigo}): ${confirmacao.servicosNomes.join(", ")} com ${confirmacao.profissionalNome} em ${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(confirmacao.dataHoraInicio))}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-[0.95rem] font-medium text-white"
                >
                  <Share2 className="h-4 w-4" />
                  Compartilhar via WhatsApp
                </a>
              ) : null}
              <button
                type="button"
                onClick={closeAgendamento}
                className="rounded-xl bg-[var(--store-accent,var(--accent))] px-4 py-3 text-[0.95rem] font-semibold text-[var(--store-accent-text,#fff)]"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : null}

        {erro && etapa < 6 ? (
          <p className="rounded-lg bg-red-500/10 px-3 py-2 text-[0.9rem] text-red-600">
            {erro}
          </p>
        ) : null}

        {etapa < 6 ? (
          <div className="sticky -bottom-4 -mb-4 mt-auto flex gap-2 border-t border-[var(--store-border,var(--border))] bg-[var(--store-card,var(--surface,#fff))] pb-5 pt-3">
            {etapa > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setErro(null);
                  setEtapa((e) => (tipoEstadia && e === 3 ? 1 : e - 1));
                }}
                className="inline-flex h-12 items-center justify-center gap-1 rounded-xl border border-[var(--store-border,var(--border))] px-4 text-[0.95rem] font-medium"
              >
                <ChevronLeft className="h-4 w-4" />
                Voltar
              </button>
            ) : null}
            {etapa < 5 ? (
              <button
                type="button"
                disabled={!podeAvancar()}
                onClick={() => {
                  setErro(null);
                  setEtapa((e) => (tipoEstadia && e === 1 ? 3 : e + 1));
                }}
                className="inline-flex h-12 flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--store-accent,var(--accent))] px-4 text-[0.95rem] font-semibold text-[var(--store-accent-text,#fff)] disabled:opacity-40"
              >
                Próximo
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!podeAvancar() || enviando}
                onClick={() => void confirmar()}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--store-accent,var(--accent))] px-4 text-[0.95rem] font-semibold text-[var(--store-accent-text,#fff)] disabled:opacity-40"
              >
                {enviando ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Confirmando…
                  </>
                ) : (
                  tipoEstadia ? "Confirmar reserva" : "Finalizar agendamento"
                )}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </StoreSheet>
  );
}
