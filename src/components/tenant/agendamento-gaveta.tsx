"use client";

import {
  buscarClientes,
  buscarSlotsAgendamento,
  criarAgendamento,
  remarcarAgendamento,
  type AgendaActionState,
} from "@/actions/tenant/agenda";
import { criarAtendimentoRapido } from "@/actions/tenant/atendimentos";
import {
  carregarGaveta,
  criarClienteRapido,
  type GavetaDados,
} from "@/actions/tenant/gaveta";
import { criarReservaPainel, remarcarReserva } from "@/actions/tenant/hospedagem";
import { buscarPetsDoCliente, criarPetRapido } from "@/actions/tenant/pets";
import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import { processAgendaWhatsappOutcome } from "@/components/tenant/agenda-whatsapp-outcome";
import { isDateKeySelectable } from "@/lib/agenda-calendario";
import { getDiaSemanaFromDateKey, toDateKeyBR } from "@/lib/agenda-date";
import type { SlotAgendamento } from "@/lib/agenda-disponibilidade";
import { cn } from "@/lib/cn";
import { formatarDuracao, formatarMoeda } from "@/lib/format";
import { isDogWalker, vocabDe } from "@/lib/nicho-vocabulario";
import { PORTE_LABELS, PORTE_VALUES } from "@/lib/petshop";
import { Plus, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

/**
 * Gaveta única de agendamento: abre por cima da tela atual (sem navegar) em
 * qualquer ponto de entrada. Uma coluna só — cliente, serviço, profissional,
 * dia, horário — e o botão de confirmar fixo no rodapé.
 *
 * Modos: "novo" · "fila" (chegou sem horário: sem dia/hora) · "editar"
 * (remarcar) · "reserva" (hotel/creche) · "passeio" (dog walker, com o
 * passeio já escolhido).
 */
export type GavetaModo = "novo" | "fila" | "editar" | "reserva" | "passeio";

export type GavetaAgendamentoEdicao = {
  id: string;
  clienteNome: string;
  servicoNome: string;
  profissionalId: string;
  profissionalNome: string;
  servicoIds: string[];
  dateKey: string;
  horaInicio: string;
};

export type GavetaReservaEdicao = {
  id: string;
  petNome: string;
  tutorNome: string;
  tipo: "HOSPEDAGEM" | "CRECHE";
  checkinKey: string;
  checkoutKey: string;
};

export type GavetaPrefill = {
  clienteId?: string;
  clienteNome?: string;
  petId?: string;
  dateKey?: string;
  horaInicio?: string;
  profissionalId?: string;
  servicoIds?: string[];
  agendamento?: GavetaAgendamentoEdicao;
  reserva?: GavetaReservaEdicao;
};

type ClienteBusca = { id: string; nome: string; telefone: string; endereco: string | null };
type PetOpcao = { id: string; nome: string; raca: string | null };

const DIAS_FAIXA = 14;
const initialState: AgendaActionState = { success: false, message: "" };
const DIA_CURTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function somarDias(dateKey: string, dias: number): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function rotuloDia(dateKey: string, hojeKey: string) {
  const d = new Date(`${dateKey}T12:00:00Z`);
  const semana = dateKey === hojeKey ? "hoje" : dateKey === somarDias(hojeKey, 1) ? "amanhã" : DIA_CURTO[d.getUTCDay()];
  return { semana, numero: d.getUTCDate() };
}

function noitesEntre(a: string, b: string) {
  if (!a || !b) return 0;
  return Math.round(
    (new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86_400_000,
  );
}

function Chip({
  ativo,
  onClick,
  children,
  disabled,
  className,
  rotulo,
}: {
  ativo: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
  rotulo?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      aria-label={rotulo}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "escolha shrink-0 disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Campo({ titulo, children, acao }: { titulo: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[17px] font-medium tracking-[-0.02em]">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Faixa rolável de chips numa linha só (dias, horários). */
function Faixa({ children, rotulo }: { children: ReactNode; rotulo: string }) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none]"
    >
      {children}
    </div>
  );
}

export function AgendamentoGaveta({
  tenantSlug,
  modo,
  prefill = {},
  dados: dadosIniciais,
  onClose,
  onSuccess,
}: {
  tenantSlug: string;
  modo: GavetaModo;
  prefill?: GavetaPrefill;
  /** Já carregados pela tela (Agenda); sem eles a gaveta busca sozinha. */
  dados?: GavetaDados;
  onClose: () => void;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [dados, setDados] = useState<GavetaDados | null>(dadosIniciais ?? null);

  useEffect(() => {
    if (dadosIniciais) return;
    let cancelado = false;
    void carregarGaveta(tenantSlug).then((d) => {
      if (!cancelado) setDados(d);
    });
    return () => {
      cancelado = true;
    };
  }, [dadosIniciais, tenantSlug]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const vocab = vocabDe(dados?.nicho, dados?.subSegmento);
  const titulo =
    modo === "fila"
      ? "Chegou sem horário"
      : modo === "editar"
        ? "Remarcar"
        : modo === "reserva"
          ? prefill.reserva
            ? "Remarcar reserva"
            : "Nova reserva"
          : modo === "passeio"
            ? "Pôr pet no passeio"
            : "Novo agendamento";

  // Portal: cards e cabeçalhos do painel criam contexto de empilhamento
  // (transform/z-index) que prenderia o fixed da gaveta.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[200] flex justify-end" data-gaveta={modo}>
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="gaveta-titulo"
        className="config-corpo relative z-10 flex h-full w-full max-w-[500px] flex-col bg-surface text-foreground sm:m-3 sm:h-[calc(100%-1.5rem)] sm:rounded-[28px] animate-[sheet-slide-in_220ms_ease-out]"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 px-6 pb-2 pt-6">
          <h2 id="gaveta-titulo" className="text-[26px] leading-tight tracking-[-0.04em]">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="-mr-2 grid size-10 place-items-center rounded-full text-aco hover:bg-[var(--trilho)] hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </header>
        {dados ? (
          modo === "reserva" ? (
            <CorpoReserva
              tenantSlug={tenantSlug}
              dados={dados}
              prefill={prefill}
              onClose={onClose}
              onSuccess={() => {
                onSuccess?.();
                router.refresh();
              }}
            />
          ) : (
            <CorpoAgendamento
              tenantSlug={tenantSlug}
              dados={dados}
              modo={modo}
              prefill={prefill}
              rotuloCliente={vocab.cliente}
              onClose={onClose}
              onSuccess={() => {
                onSuccess?.();
                router.refresh();
              }}
            />
          )
        ) : (
          <p className="px-5 py-10 text-center text-sm text-aco">Carregando…</p>
        )}
      </aside>
    </div>,
    document.querySelector(".painel-novo") ?? document.body,
  );
}

/** Busca com "+ Novo: <texto>" como primeira opção. */
function ClienteCampo({
  tenantSlug,
  rotulo,
  escolhido,
  onEscolher,
  onNovo,
  onTrocar,
}: {
  tenantSlug: string;
  rotulo: string;
  escolhido: { nome: string; telefone?: string; novo?: boolean } | null;
  onEscolher: (c: ClienteBusca) => void;
  onNovo: (nome: string) => void;
  onTrocar: () => void;
}) {
  const [busca, setBusca] = useState("");
  const [resultado, setResultado] = useState<ClienteBusca[]>([]);
  const [buscando, startBusca] = useTransition();

  useEffect(() => {
    if (escolhido || busca.trim().length < 2) {
      setResultado([]);
      return;
    }
    const t = setTimeout(() => {
      startBusca(async () => setResultado(await buscarClientes(tenantSlug, busca)));
    }, 250);
    return () => clearTimeout(t);
  }, [busca, escolhido, tenantSlug]);

  if (escolhido) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[22px] bg-[var(--trilho)] py-2.5 pl-3 pr-5">
        <span className="min-w-0 truncate text-sm font-medium text-foreground">
          {escolhido.novo ? "Novo: " : ""}
          {escolhido.nome}
          {escolhido.telefone ? <span className="font-normal text-aco"> · {escolhido.telefone}</span> : null}
        </span>
        <button type="button" onClick={onTrocar} className="min-h-10 shrink-0 text-[15px] text-aco hover:text-foreground">
          Trocar
        </button>
      </div>
    );
  }

  const texto = busca.trim();
  return (
    <div>
      <input
        id="gaveta-cliente"
        autoFocus
        autoComplete="off"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder={`Nome ou telefone do ${rotulo.toLowerCase()}`}
        aria-label={`Buscar ${rotulo.toLowerCase()}`}
        className="w-full px-4 py-3 text-base outline-none"
      />
      {texto.length >= 2 ? (
        <ul role="listbox" aria-label="Resultados" className="-mx-2 mt-2">
          {resultado.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => onEscolher(c)}
                className="linha-folha min-h-12 w-full rounded-2xl px-3 text-left text-[15px]"
              >
                {c.nome}
                <span className="ml-2 text-aco">{c.telefone}</span>
              </button>
            </li>
          ))}
          {buscando && resultado.length === 0 ? (
            <li className="px-3 py-3 text-sm text-aco">Buscando…</li>
          ) : null}
          {/* Depois de quem já existe: em cima, virava cadastro repetido. */}
          <li>
            <button
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => onNovo(texto)}
              className="linha-folha flex min-h-12 w-full items-center gap-2 rounded-2xl px-3 text-left text-[15px] font-medium"
            >
              <Plus className="size-4" aria-hidden />
              Novo: {texto}
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  );
}

/** Pets do tutor: 1 já vem marcado; vários viram chips; nenhum pede o cadastro. */
function usePetsDoTutor(tenantSlug: string, clienteId: string, ativo: boolean) {
  const [pets, setPets] = useState<PetOpcao[] | null>(null);
  useEffect(() => {
    if (!ativo || !clienteId) {
      setPets(null);
      return;
    }
    let cancelado = false;
    void buscarPetsDoCliente(tenantSlug, clienteId).then((lista) => {
      if (!cancelado) setPets(lista.map((p) => ({ id: p.id, nome: p.nome, raca: p.raca })));
    });
    return () => {
      cancelado = true;
    };
  }, [tenantSlug, clienteId, ativo]);
  return pets;
}

function PetNovoCampos({
  nome,
  raca,
  porte,
  onChange,
}: {
  nome: string;
  raca: string;
  porte: string;
  onChange: (f: { nome?: string; raca?: string; porte?: string }) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <input
          id="gaveta-pet-nome"
          value={nome}
          onChange={(e) => onChange({ nome: e.target.value })}
          placeholder="Nome do pet"
          aria-label="Nome do pet"
          className="w-full px-4 py-3 text-[15px] outline-none"
        />
        <input
          id="gaveta-pet-raca"
          value={raca}
          onChange={(e) => onChange({ raca: e.target.value })}
          placeholder="Raça (ou SRD)"
          aria-label="Raça do pet"
          className="w-full px-4 py-3 text-[15px] outline-none"
        />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Porte">
        {PORTE_VALUES.map((v) => (
          <Chip key={v} ativo={porte === v} onClick={() => onChange({ porte: v })} className="py-1.5">
            {PORTE_LABELS[v]}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function Rodape({
  resumo,
  rotulo,
  pronto,
  enviando,
  onConfirmar,
  extra,
}: {
  resumo: ReactNode;
  rotulo: string;
  pronto: boolean;
  enviando: boolean;
  onConfirmar: () => void;
  extra?: ReactNode;
}) {
  return (
    <footer className="shrink-0 space-y-3 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
      {extra}
      <p className="min-h-6 truncate text-center text-[15px] text-aco">{resumo}</p>
      <button
        type="button"
        disabled={!pronto || enviando}
        onClick={onConfirmar}
        className="btn-tinta !min-h-12 w-full justify-center"
      >
        {enviando ? "Salvando…" : rotulo}
      </button>
    </footer>
  );
}

function CorpoAgendamento({
  tenantSlug,
  dados,
  modo,
  prefill,
  rotuloCliente,
  onClose,
  onSuccess,
}: {
  tenantSlug: string;
  dados: GavetaDados;
  modo: Exclude<GavetaModo, "reserva">;
  prefill: GavetaPrefill;
  rotuloCliente: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { abrir } = useAbrirConversa(tenantSlug);
  const hojeKey = toDateKeyBR(new Date());
  const edicao = modo === "editar" ? prefill.agendamento : undefined;
  const comHorario = modo !== "fila";
  const { profissionais, servicos, calendarioConfig, isPetshop } = dados;

  const [cliente, setCliente] = useState<
    { id?: string; nome: string; telefone?: string; endereco?: string | null; novo?: boolean } | null
  >(prefill.clienteId ? { id: prefill.clienteId, nome: prefill.clienteNome ?? "" } : null);
  const [telefoneNovo, setTelefoneNovo] = useState("");
  const [petId, setPetId] = useState("");
  const petInicial = useRef(prefill.petId);
  const [petNovo, setPetNovo] = useState({ nome: "", raca: "", porte: "" });
  const [servicoIds, setServicoIds] = useState<string[]>(
    edicao?.servicoIds ?? prefill.servicoIds ?? [],
  );
  const [profissionalId, setProfissionalId] = useState(
    edicao?.profissionalId ?? prefill.profissionalId ?? "",
  );
  const diasFaixa = useMemo(
    () => Array.from({ length: DIAS_FAIXA }, (_, i) => somarDias(hojeKey, i)),
    [hojeKey],
  );
  const diaLivre = useCallback(
    (d: string) => isDateKeySelectable(d, calendarioConfig, hojeKey),
    [calendarioConfig, hojeKey],
  );
  const [dateKey, setDateKey] = useState(() => {
    const inicial = edicao?.dateKey ?? prefill.dateKey;
    if (inicial && inicial >= hojeKey) return inicial;
    return diasFaixa.find(diaLivre) ?? hojeKey;
  });
  const [slots, setSlots] = useState<SlotAgendamento[]>([]);
  // Dia escolhido pelo dono (ou vindo de fora): a gaveta não troca sozinha.
  const diaFixo = useRef(Boolean(edicao?.dateKey || prefill.dateKey));
  const [horaInicio, setHoraInicio] = useState(edicao?.horaInicio ?? prefill.horaInicio ?? "");
  const [carregandoSlots, startSlots] = useTransition();
  const [enviando, startEnvio] = useTransition();
  const [jaEmAtendimento, setJaEmAtendimento] = useState(false);
  const horaPreferida = useRef(edicao?.horaInicio ?? prefill.horaInicio ?? "");

  const pets = usePetsDoTutor(tenantSlug, cliente?.id ?? "", isPetshop && !cliente?.novo);
  useEffect(() => {
    if (pets?.some((p) => p.id === petInicial.current)) setPetId(petInicial.current!);
    else if (pets && pets.length === 1) setPetId(pets[0].id);
    else if (pets) setPetId("");
  }, [pets]);

  // Profissionais que trabalham no dia; 1 só já vem marcado e o campo some.
  const diaSemana = getDiaSemanaFromDateKey(dateKey);
  const profsDoDia = useMemo(
    () =>
      comHorario
        ? profissionais.filter((p) => p.diasTrabalho.length === 0 || p.diasTrabalho.includes(diaSemana))
        : profissionais,
    [profissionais, diaSemana, comHorario],
  );
  const profUnico = profissionais.length === 1;
  useEffect(() => {
    if (edicao) return;
    if (profsDoDia.length === 1 && profissionalId !== profsDoDia[0].value) {
      setProfissionalId(profsDoDia[0].value);
    } else if (profissionalId && !profsDoDia.some((p) => p.value === profissionalId)) {
      setProfissionalId("");
    }
  }, [profsDoDia, profissionalId, edicao]);

  // "Qualquer profissional" (padrão com 2+ no dia): horários livres de toda a
  // equipe; o horário escolhido define quem atende.
  const qualquer = !edicao && !profissionalId && profsDoDia.length > 1;
  const [donoDoHorario, setDonoDoHorario] = useState<Record<string, string>>({});
  const idsDoDia = profsDoDia.map((p) => p.value).join(",");

  useEffect(() => {
    if (!comHorario || servicoIds.length === 0 || (!profissionalId && !qualquer)) {
      setSlots([]);
      return;
    }
    startSlots(async () => {
      let livres: SlotAgendamento[];
      if (profissionalId) {
        const r = await buscarSlotsAgendamento(
          tenantSlug,
          profissionalId,
          dateKey,
          servicoIds,
          edicao?.id,
        );
        livres = r.filter((s) => s.disponivel);
        setDonoDoHorario({});
      } else {
        const ids = idsDoDia.split(",").filter(Boolean);
        const porProf = await Promise.all(
          ids.map((id) => buscarSlotsAgendamento(tenantSlug, id, dateKey, servicoIds)),
        );
        const dono: Record<string, string> = {};
        const mapa = new Map<string, SlotAgendamento>();
        porProf.forEach((lista, i) => {
          for (const slot of lista) {
            if (!slot.disponivel || dono[slot.hora]) continue;
            dono[slot.hora] = ids[i];
            mapa.set(slot.hora, slot);
          }
        });
        livres = [...mapa.values()].sort((a, b) => a.hora.localeCompare(b.hora));
        setDonoDoHorario(dono);
      }
      // Hoje sem horário livre (ex.: já passou do expediente): vai pro
      // próximo dia aberto, em vez de abrir a gaveta sem horário.
      if (livres.length === 0 && !diaFixo.current) {
        const proximo = diasFaixa.find((d) => d > dateKey && diaLivre(d));
        if (proximo) {
          setDateKey(proximo);
          return;
        }
      }
      setSlots(livres);
      // Mantém a hora já escolhida (remarcar, horário vazio da Agenda) se
      // ela existir no dia; senão o primeiro horário livre já vem marcado.
      setHoraInicio((atual) => {
        const preferida = atual || horaPreferida.current;
        if (preferida && livres.some((s) => s.hora === preferida)) return preferida;
        return livres[0]?.hora ?? "";
      });
    });
  }, [comHorario, profissionalId, qualquer, idsDoDia, servicoIds, dateKey, tenantSlug, edicao?.id]);

  // Quem atende de fato: o escolhido, o dono do horário ("qualquer") ou, na
  // fila, o primeiro da equipe.
  const profFinal =
    profissionalId ||
    (comHorario ? (donoDoHorario[horaInicio] ?? "") : (profsDoDia[0]?.value ?? ""));
  const profFinalNome = profissionais.find((p) => p.value === profFinal)?.label;

  const selecionados = servicos.filter((s) => servicoIds.includes(s.id));
  const total = selecionados.reduce((a, s) => a + Number(s.preco), 0);
  const duracao = selecionados.reduce((a, s) => a + s.duracaoMinutos, 0);
  const precisaPetNovo = isPetshop && !edicao && (cliente?.novo || (pets !== null && pets.length === 0));
  const petPronto =
    !isPetshop ||
    Boolean(edicao) ||
    Boolean(petId) ||
    (petNovo.nome.trim().length >= 2 && petNovo.raca.trim().length >= 2 && Boolean(petNovo.porte));
  const clientePronto =
    Boolean(edicao) ||
    (cliente !== null && (cliente.novo ? telefoneNovo.replace(/\D/g, "").length >= 8 : Boolean(cliente.id)));
  const pronto =
    clientePronto &&
    petPronto &&
    servicoIds.length > 0 &&
    Boolean(profFinal) &&
    (!comHorario || Boolean(horaInicio));

  function alternarServico(id: string) {
    setServicoIds((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  }

  function montarFormBase() {
    const fd = new FormData();
    fd.set("clienteModo", cliente?.novo ? "novo" : "existente");
    if (cliente?.novo) {
      fd.set("clienteNome", cliente.nome);
      fd.set("clienteTelefone", telefoneNovo);
    } else if (cliente?.id) {
      fd.set("clienteId", cliente.id);
    }
    fd.set("profissionalId", profFinal);
    for (const id of servicoIds) fd.append("servicoIds", id);
    if (isPetshop) {
      if (petId) fd.set("petId", petId);
      else {
        fd.set("petNome", petNovo.nome);
        fd.set("petRaca", petNovo.raca);
        fd.set("petPorte", petNovo.porte);
      }
      fd.set("usarPacoteSessoes", "true");
    }
    return fd;
  }

  function confirmar() {
    startEnvio(async () => {
      if (modo === "editar" && edicao) {
        const fd = new FormData();
        fd.set("agendamentoId", edicao.id);
        fd.set("dateKey", dateKey);
        fd.set("horaInicio", horaInicio);
        const r = await remarcarAgendamento(tenantSlug, initialState, fd);
        if (!r.success) return void toast.error(r.message);
        processAgendaWhatsappOutcome(r, {
          onClose,
          onRefresh: onSuccess,
          templates: dados.whatsappTemplates,
        onConversar: (quem, mensagem) => void abrir(quem, mensagem),
          successMessage: "Horário remarcado",
        });
        return;
      }
      if (modo === "fila") {
        const fd = montarFormBase();
        fd.set("tipoEntrada", "PRESENCIAL");
        fd.set("jaEmAtendimento", jaEmAtendimento ? "true" : "false");
        const r = await criarAtendimentoRapido(tenantSlug, initialState, fd);
        if (!r.success) return void toast.error(r.message);
        toast.success(r.message);
        onSuccess();
        onClose();
        return;
      }
      const fd = montarFormBase();
      fd.set("dateKey", dateKey);
      fd.set("horaInicio", horaInicio);
      if (isDogWalker(dados.subSegmento) && cliente?.endereco) {
        fd.set("enderecoBusca", cliente.endereco);
      }
      const r = await criarAgendamento(tenantSlug, initialState, fd);
      if (!r.success) return void toast.error(r.message);
      processAgendaWhatsappOutcome(r, {
        onClose,
        onRefresh: onSuccess,
        templates: dados.whatsappTemplates,
        onConversar: (quem, mensagem) => void abrir(quem, mensagem),
        successMessage: "Agendamento criado",
      });
    });
  }

  const diaRotulo = rotuloDia(dateKey, hojeKey);
  const resumo = pronto
    ? [
        comHorario ? `${diaRotulo.semana} ${diaRotulo.numero} · ${horaInicio}` : "Entra na fila agora",
        !profissionalId && profFinalNome && profsDoDia.length > 1 ? `com ${profFinalNome}` : "",
        duracao ? formatarDuracao(duracao) : "",
        modo === "editar" ? "" : formatarMoeda(total),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <>
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-5">
        {edicao ? (
          <div className="rounded-[22px] bg-[var(--trilho)] px-5 py-4 text-[15px]">
            <p className="font-semibold">{edicao.clienteNome}</p>
            <p className="text-aco">
              {edicao.servicoNome} · {edicao.profissionalNome}
            </p>
          </div>
        ) : (
          <Campo titulo={rotuloCliente}>
            <ClienteCampo
              tenantSlug={tenantSlug}
              rotulo={rotuloCliente}
              escolhido={cliente}
              onEscolher={(c) =>
                setCliente({ id: c.id, nome: c.nome, telefone: c.telefone, endereco: c.endereco })
              }
              onNovo={(nome) => setCliente({ nome, novo: true })}
              onTrocar={() => {
                setCliente(null);
                setPetId("");
                setTelefoneNovo("");
              }}
            />
            {cliente?.novo ? (
              <input
                id="gaveta-telefone"
                autoFocus
                inputMode="tel"
                value={telefoneNovo}
                onChange={(e) => setTelefoneNovo(e.target.value)}
                placeholder="Telefone (WhatsApp)"
                aria-label="Telefone"
                className="w-full px-4 py-3 text-base outline-none"
              />
            ) : null}
            {isPetshop && cliente && !cliente.novo && pets && pets.length > 1 ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Pet">
                {pets.map((p) => (
                  <Chip key={p.id} ativo={petId === p.id} onClick={() => setPetId(p.id)}>
                    {p.nome}
                  </Chip>
                ))}
              </div>
            ) : null}
            {isPetshop && cliente && !cliente.novo && pets && pets.length === 1 ? (
              <p className="text-sm text-aco">
                Pet: <strong className="font-semibold text-foreground">{pets[0].nome}</strong>
              </p>
            ) : null}
            {precisaPetNovo && cliente ? (
              <PetNovoCampos
                nome={petNovo.nome}
                raca={petNovo.raca}
                porte={petNovo.porte}
                onChange={(f) => setPetNovo((a) => ({ ...a, ...f }))}
              />
            ) : null}
          </Campo>
        )}

        {!edicao ? (
          <Campo titulo={dados.nicho === "ESTETICA" ? "Procedimento" : "Serviço"}>
            {servicos.length === 0 ? (
              <p className="text-sm text-aco">Nenhum serviço ativo. Cadastre em Serviços.</p>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Serviços">
                {servicos.map((s) => (
                  <Chip
                    key={s.id}
                    ativo={servicoIds.includes(s.id)}
                    onClick={() => alternarServico(s.id)}
                    className="text-left"
                  >
                    {s.nome}
                    <span className="ml-1.5 font-normal opacity-65">{formatarMoeda(Number(s.preco))}</span>
                  </Chip>
                ))}
              </div>
            )}
          </Campo>
        ) : null}

        {!edicao && !(profUnico || profsDoDia.length === 1) ? (
          <Campo titulo="Profissional">
            {profsDoDia.length === 0 ? (
              <p className="text-sm text-aco">Ninguém da equipe trabalha nesse dia.</p>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Profissional">
                <Chip ativo={profissionalId === ""} onClick={() => setProfissionalId("")}>
                  Qualquer
                </Chip>
                {profsDoDia.map((p) => (
                  <Chip key={p.value} ativo={profissionalId === p.value} onClick={() => setProfissionalId(p.value)}>
                    {p.label}
                  </Chip>
                ))}
              </div>
            )}
          </Campo>
        ) : null}

        {comHorario ? (
          <>
            <Campo titulo="Dia">
              <Faixa rotulo="Dias">
                {diasFaixa.map((d) => {
                  const r = rotuloDia(d, hojeKey);
                  return (
                    <Chip
                      key={d}
                      ativo={dateKey === d}
                      disabled={!diaLivre(d)}
                      onClick={() => {
                        diaFixo.current = true;
                        setDateKey(d);
                      }}
                      rotulo={`${r.semana} ${r.numero}`}
                      className="!grid min-w-[62px] content-center justify-items-center !gap-0 !rounded-[20px] !px-2 !py-2.5"
                    >
                      <span className="text-[13px] opacity-65">{r.semana}</span>
                      <span className="text-xl leading-tight tracking-[-0.03em] tabular-nums">{r.numero}</span>
                    </Chip>
                  );
                })}
              </Faixa>
            </Campo>
            <Campo titulo="Horário">
              {(!profissionalId && !qualquer) || servicoIds.length === 0 ? (
                <p className="text-sm text-aco">Escolha o serviço pra ver os horários livres.</p>
              ) : carregandoSlots && slots.length === 0 ? (
                <p className="text-sm text-aco">Carregando horários…</p>
              ) : slots.length === 0 ? (
                <p className="text-sm text-aco">Nenhum horário livre nesse dia.</p>
              ) : (
                <Faixa rotulo="Horários">
                  {slots.map((s) => (
                    <Chip
                      key={s.hora}
                      ativo={horaInicio === s.hora}
                      onClick={() => setHoraInicio(s.hora)}
                      rotulo={s.ocupacao ? `${s.hora}, ${s.ocupacao.atual} de ${s.ocupacao.max} pets` : s.hora}
                      className="tabular-nums"
                    >
                      {s.hora}
                      {s.ocupacao ? (
                        <span className="ml-1 text-xs font-normal opacity-65">
                          {s.ocupacao.atual}/{s.ocupacao.max}
                        </span>
                      ) : null}
                    </Chip>
                  ))}
                </Faixa>
              )}
            </Campo>
          </>
        ) : null}
      </div>
      <Rodape
        resumo={resumo}
        rotulo={modo === "editar" ? "Confirmar remarcação" : modo === "fila" ? "Pôr na fila" : "Confirmar agendamento"}
        pronto={pronto}
        enviando={enviando}
        onConfirmar={confirmar}
        extra={
          modo === "fila" ? (
            <label className="flex cursor-pointer items-center justify-between gap-4 text-[15px]">
              Já está sendo atendido
              <Switch checked={jaEmAtendimento} onCheckedChange={setJaEmAtendimento} />
            </label>
          ) : null
        }
      />
    </>
  );
}

function CorpoReserva({
  tenantSlug,
  dados,
  prefill,
  onClose,
  onSuccess,
}: {
  tenantSlug: string;
  dados: GavetaDados;
  prefill: GavetaPrefill;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const hojeKey = toDateKeyBR(new Date());
  const edicao = prefill.reserva;
  const servicos = dados.servicosEstadia;
  const [servicoId, setServicoId] = useState(
    () =>
      (edicao ? servicos.find((s) => s.tipo === edicao.tipo)?.id : undefined) ?? servicos[0]?.id ?? "",
  );
  const servico = servicos.find((s) => s.id === servicoId);
  const hospedagem = (edicao?.tipo ?? servico?.tipo) === "HOSPEDAGEM";
  const [cliente, setCliente] = useState<
    { id?: string; nome: string; telefone?: string; novo?: boolean } | null
  >(prefill.clienteId ? { id: prefill.clienteId, nome: prefill.clienteNome ?? "" } : null);
  const [telefoneNovo, setTelefoneNovo] = useState("");
  const [petNovo, setPetNovo] = useState({ nome: "", raca: "", porte: "" });
  const [petIds, setPetIds] = useState<string[]>([]);
  const inicio = edicao?.checkinKey ?? (prefill.dateKey && prefill.dateKey >= hojeKey ? prefill.dateKey : hojeKey);
  const [checkin, setCheckin] = useState(inicio);
  const [checkout, setCheckout] = useState(edicao?.checkoutKey ?? (hospedagem ? somarDias(inicio, 1) : ""));
  const [enviando, startEnvio] = useTransition();

  const pets = usePetsDoTutor(tenantSlug, cliente?.id ?? "", !edicao && Boolean(cliente?.id));
  useEffect(() => {
    if (pets && pets.length === 1) setPetIds([pets[0].id]);
    else setPetIds([]);
  }, [pets]);

  const diasCheckin = useMemo(
    () => Array.from({ length: DIAS_FAIXA }, (_, i) => somarDias(hojeKey, i)),
    [hojeKey],
  );
  const diasCheckout = useMemo(
    () => Array.from({ length: DIAS_FAIXA }, (_, i) => somarDias(checkin, i + 1)),
    [checkin],
  );
  useEffect(() => {
    if (hospedagem && (!checkout || checkout <= checkin)) setCheckout(somarDias(checkin, 1));
  }, [checkin, checkout, hospedagem]);

  const noites = hospedagem ? noitesEntre(checkin, checkout) : 1;
  const qtdPets = edicao ? 1 : cliente?.novo || pets?.length === 0 ? 1 : petIds.length;
  const total = (servico?.preco ?? 0) * Math.max(noites, 0) * qtdPets;
  const petPronto =
    Boolean(edicao) ||
    petIds.length > 0 ||
    ((cliente?.novo || pets?.length === 0) &&
      petNovo.nome.trim().length >= 2 &&
      petNovo.raca.trim().length >= 2 &&
      Boolean(petNovo.porte));
  const clientePronto =
    Boolean(edicao) ||
    (cliente !== null && (cliente.novo ? telefoneNovo.replace(/\D/g, "").length >= 8 : Boolean(cliente.id)));
  const pronto = Boolean(servico) && clientePronto && petPronto && (!hospedagem || noites >= 1);

  function confirmar() {
    startEnvio(async () => {
      if (edicao) {
        const r = await remarcarReserva(tenantSlug, {
          agendamentoId: edicao.id,
          checkinKey: checkin,
          checkoutKey: hospedagem ? checkout : undefined,
        });
        if (!r.success) return void toast.error(r.message);
        toast.success(`${r.message} Total ${formatarMoeda(r.total ?? 0)}.`);
        onSuccess();
        onClose();
        return;
      }
      let clienteId = cliente?.id ?? "";
      let ids = petIds;
      if (cliente?.novo || pets?.length === 0) {
        if (cliente?.novo) {
          const c = await criarClienteRapido(tenantSlug, {
            nome: cliente.nome,
            telefone: telefoneNovo,
            pet: petNovo,
          });
          if (!c.success || !c.clienteId || !c.petId) return void toast.error(c.message);
          clienteId = c.clienteId;
          ids = [c.petId];
        } else {
          const p = await criarPetRapido(tenantSlug, { clienteId, ...petNovo });
          if (!p.success || !p.pet) return void toast.error(p.message);
          ids = [p.pet.id];
        }
      }
      const r = await criarReservaPainel(tenantSlug, {
        servicoId,
        clienteId,
        petIds: ids,
        checkinKey: checkin,
        checkoutKey: hospedagem ? checkout : undefined,
      });
      if (!r.success) return void toast.error(r.message);
      toast.success(`${r.message} Total ${formatarMoeda(r.total ?? 0)}.`);
      onSuccess();
      onClose();
    });
  }

  if (servicos.length === 0) {
    return (
      <p className="px-5 py-10 text-center text-sm text-aco">
        Defina o preço da diária ou da creche em Serviços para receber reservas.
      </p>
    );
  }

  return (
    <>
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-5">
        {edicao ? (
          <div className="rounded-[22px] bg-[var(--trilho)] px-5 py-4 text-[15px]">
            <p className="font-semibold">{edicao.petNome}</p>
            <p className="text-aco">Tutor: {edicao.tutorNome}</p>
          </div>
        ) : (
          <>
            {servicos.length > 1 ? (
              <Campo titulo="Tipo">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo">
                  {servicos.map((s) => (
                    <Chip key={s.id} ativo={servicoId === s.id} onClick={() => setServicoId(s.id)}>
                      {s.nome}
                      <span className="ml-1.5 font-normal opacity-65">
                        {formatarMoeda(s.preco)}/{s.tipo === "HOSPEDAGEM" ? "noite" : "dia"}
                      </span>
                    </Chip>
                  ))}
                </div>
              </Campo>
            ) : null}
            <Campo titulo="Tutor">
              <ClienteCampo
                tenantSlug={tenantSlug}
                rotulo="Tutor"
                escolhido={cliente}
                onEscolher={(c) => setCliente({ id: c.id, nome: c.nome, telefone: c.telefone })}
                onNovo={(nome) => setCliente({ nome, novo: true })}
                onTrocar={() => {
                  setCliente(null);
                  setPetIds([]);
                }}
              />
              {cliente?.novo ? (
                <input
                  id="gaveta-telefone"
                  autoFocus
                  inputMode="tel"
                  value={telefoneNovo}
                  onChange={(e) => setTelefoneNovo(e.target.value)}
                  placeholder="Telefone (WhatsApp)"
                  aria-label="Telefone"
                  className="w-full px-4 py-3 text-base outline-none"
                />
              ) : null}
              {pets && pets.length > 1 ? (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Pets">
                  {pets.map((p) => (
                    <Chip
                      key={p.id}
                      ativo={petIds.includes(p.id)}
                      onClick={() =>
                        setPetIds((a) => (a.includes(p.id) ? a.filter((x) => x !== p.id) : [...a, p.id]))
                      }
                    >
                      {p.nome}
                    </Chip>
                  ))}
                </div>
              ) : null}
              {pets && pets.length === 1 ? (
                <p className="text-sm text-aco">
                  Pet: <strong className="font-semibold text-foreground">{pets[0].nome}</strong>
                </p>
              ) : null}
              {cliente && (cliente.novo || pets?.length === 0) ? (
                <PetNovoCampos
                  nome={petNovo.nome}
                  raca={petNovo.raca}
                  porte={petNovo.porte}
                  onChange={(f) => setPetNovo((a) => ({ ...a, ...f }))}
                />
              ) : null}
            </Campo>
          </>
        )}

        <Campo titulo={hospedagem ? "Check-in" : "Dia"}>
          <Faixa rotulo={hospedagem ? "Dia do check-in" : "Dia da creche"}>
            {diasCheckin.map((d) => {
              const r = rotuloDia(d, hojeKey);
              return (
                <Chip
                  key={d}
                  ativo={checkin === d}
                  onClick={() => setCheckin(d)}
                  rotulo={`entrada ${r.semana} ${r.numero}`}
                  className="!grid min-w-[62px] content-center justify-items-center !gap-0 !rounded-[20px] !px-2 !py-2.5"
                >
                  <span className="text-[13px] opacity-65">{r.semana}</span>
                  <span className="text-xl leading-tight tracking-[-0.03em] tabular-nums">{r.numero}</span>
                </Chip>
              );
            })}
          </Faixa>
        </Campo>

        {hospedagem ? (
          <Campo titulo="Check-out">
            <Faixa rotulo="Dia do check-out">
              {diasCheckout.map((d) => {
                const r = rotuloDia(d, hojeKey);
                return (
                  <Chip
                    key={d}
                    ativo={checkout === d}
                    onClick={() => setCheckout(d)}
                    rotulo={`saída ${r.semana} ${r.numero}`}
                    className="!grid min-w-[62px] content-center justify-items-center !gap-0 !rounded-[20px] !px-2 !py-2.5"
                  >
                    <span className="text-[13px] opacity-65">{r.semana}</span>
                    <span className="text-xl leading-tight tracking-[-0.03em] tabular-nums">{r.numero}</span>
                  </Chip>
                );
              })}
            </Faixa>
          </Campo>
        ) : null}
      </div>
      <Rodape
        resumo={
          pronto
            ? hospedagem
              ? `${noites} ${noites === 1 ? "noite" : "noites"} · ${formatarMoeda(total)}`
              : formatarMoeda(total)
            : ""
        }
        rotulo={edicao ? "Confirmar novas datas" : "Confirmar reserva"}
        pronto={pronto}
        enviando={enviando}
        onConfirmar={confirmar}
      />
    </>
  );
}
