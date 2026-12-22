"use client";

import { useStoreInteractivity } from "@/components/store/store-interactivity";
import { toDateKeyBR } from "@/lib/agenda-date";
import { formatarDuracao, formatarMoeda, tempoDoServico } from "@/lib/format";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import s from "./classico-agendamento.module.css";

/**
 * Agendamento do tema Clássico. Mesmas APIs do assistente padrão
 * (disponibilidade → agendar, nome + WhatsApp, sem login), em passos:
 * profissional → serviços (um ou mais) → dia e horário → dados → confirmado.
 * Dá para voltar e alterar qualquer escolha antes de confirmar.
 */

const SEM_PREFERENCIA = "qualquer";
const DIAS = 30;

type Etapa = "profissional" | "servicos" | "horario" | "dados" | "confirmado";
type Slot = { hora: string; disponivel: boolean };
type Confirmacao = {
  /** Demo do contato frio: nada foi gravado. */
  demo?: boolean;
  codigo: string;
  dataHoraInicio: string;
  dataHoraFim: string;
  profissionalNome: string;
  servicosNomes: string[];
  valorTotal: number;
};

const PASSOS: Array<{ etapa: Exclude<Etapa, "confirmado">; rotulo: string }> = [
  { etapa: "profissional", rotulo: "Profissional" },
  { etapa: "servicos", rotulo: "Serviços" },
  { etapa: "horario", rotulo: "Horário" },
  { etapa: "dados", rotulo: "Seus dados" },
];

function proximosDias(count: number) {
  const hoje = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(hoje);
    d.setDate(hoje.getDate() + i);
    return toDateKeyBR(d);
  });
}

function dataDe(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const semanaCurta = new Intl.DateTimeFormat("pt-BR", { weekday: "short" });

function diaSemana(dateKey: string) {
  return semanaCurta.format(dataDe(dateKey)).replace(".", "");
}

function rotuloDiaHora(dateKey: string, hora: string) {
  const dia = diaSemana(dateKey);
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${dataDe(dateKey).getDate()}, ${hora}`;
}

function precoCurto(valor: number | string) {
  return formatarMoeda(valor).replace(/,00$/, "");
}

const CHAVE_CLIENTE = "plataforma:cliente";

/** Nome e WhatsApp de quem já agendou neste aparelho (para não digitar de novo). */
function lerClienteSalvo(): { nome: string; whatsapp: string } {
  try {
    if (typeof window === "undefined") return { nome: "", whatsapp: "" };
    const dados = JSON.parse(window.localStorage.getItem(CHAVE_CLIENTE) ?? "{}") as {
      nome?: string;
      whatsapp?: string;
    };
    return { nome: dados.nome ?? "", whatsapp: dados.whatsapp ?? "" };
  } catch {
    return { nome: "", whatsapp: "" };
  }
}

function salvarCliente(nome: string, whatsapp: string) {
  try {
    window.localStorage.setItem(CHAVE_CLIENTE, JSON.stringify({ nome, whatsapp }));
  } catch {
    // Navegação privada: segue sem lembrar.
  }
}

function turno(hora: string) {
  const h = Number(hora.slice(0, 2));
  return h < 12 ? "Manhã" : h < 18 ? "Tarde" : "Noite";
}

function linkCalendario(c: Confirmacao, nomeNegocio: string) {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Poeira Tecnologia//Agendamento//PT",
    "BEGIN:VEVENT",
    `DTSTART:${fmt(new Date(c.dataHoraInicio))}`,
    `DTEND:${fmt(new Date(c.dataHoraFim))}`,
    `SUMMARY:${c.servicosNomes.join(" + ")} — ${nomeNegocio}`,
    `DESCRIPTION:Com ${c.profissionalNome}. Código ${c.codigo}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export function ClassicoAgendamento() {
  const { agendamentoOpen, agendamentoPrefill, profissionais } = useStoreInteractivity();
  if (!agendamentoOpen) return null;
  // Um profissional só: não pergunta, já vem escolhido.
  const profissionalUnico = profissionais.length === 1 ? profissionais[0].id : null;
  // Fechado = desmontado: cada abertura começa do que veio da página.
  return (
    <PainelAgendamento
      servicoInicial={agendamentoPrefill?.servicoId ?? null}
      profissionalInicial={profissionalUnico ?? agendamentoPrefill?.profissionalId ?? null}
    />
  );
}

function PainelAgendamento({
  servicoInicial,
  profissionalInicial,
}: {
  servicoInicial: string | null;
  profissionalInicial: string | null;
}) {
  const { slug, unidadeId, nomeNegocio, servicos, profissionais, closeAgendamento } =
    useStoreInteractivity();

  const dias = useMemo(() => proximosDias(DIAS), []);
  /** Escolha de profissional (com "Sem preferência") só com 2 ou mais. */
  const escolheProfissional = profissionais.length > 1;
  const [profissionalId, setProfissionalId] = useState<string | null>(profissionalInicial);
  const [servicoIds, setServicoIds] = useState<string[]>(servicoInicial ? [servicoInicial] : []);
  const [etapa, setEtapa] = useState<Etapa>(profissionalInicial ? "servicos" : "profissional");
  const [dateKey, setDateKey] = useState<string>(dias[0]);
  const semana = Math.floor(Math.max(0, dias.indexOf(dateKey)) / 7);
  const [semanaVista, setSemanaVista] = useState<number | null>(null);
  const semanaAtual = semanaVista ?? semana;
  const totalSemanas = Math.ceil(dias.length / 7);
  const diasDaSemana = dias.slice(semanaAtual * 7, semanaAtual * 7 + 7);
  const [horario, setHorario] = useState<string | null>(null);
  const [resposta, setResposta] = useState<{ chave: string; slots: Slot[]; erro: string | null } | null>(null);
  const [nome, setNome] = useState(() => lerClienteSalvo().nome);
  const [whatsapp, setWhatsapp] = useState(() => lerClienteSalvo().whatsapp);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const painel = useRef<HTMLDivElement>(null);
  /** Enquanto o cliente não toca num dia, pula sozinho os dias sem vaga. */
  const diaManual = useRef(false);

  // Trava a rolagem da página e fecha no Esc.
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeAgendamento();
    };
    document.addEventListener("keydown", onKey);
    painel.current?.focus();
    return () => {
      document.body.style.overflow = anterior;
      document.removeEventListener("keydown", onKey);
    };
  }, [closeAgendamento]);

  const profissionalBusca = profissionalId ?? SEM_PREFERENCIA;
  const chaveHorarios =
    etapa === "horario" && servicoIds.length > 0
      ? `${servicoIds.join(",")}|${profissionalBusca}|${dateKey}`
      : null;

  useEffect(() => {
    if (!chaveHorarios) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ data: dateKey, servicoIds: servicoIds.join(",") });
    if (unidadeId) params.set("unidadeId", unidadeId);
    if (profissionalBusca !== SEM_PREFERENCIA) params.set("profissionalId", profissionalBusca);
    fetch(`/api/store/${slug}/disponibilidade?${params}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as { slots?: Slot[]; error?: string };
        const semVaga = res.ok && !(data.slots ?? []).some((slot) => slot.disponivel);
        const indice = dias.indexOf(dateKey);
        if (semVaga && !diaManual.current && indice >= 0 && indice < 13) {
          setDateKey(dias[indice + 1]);
          return;
        }
        setResposta({
          chave: chaveHorarios,
          slots: res.ok ? (data.slots ?? []) : [],
          erro: res.ok ? null : (data.error ?? "Não foi possível carregar os horários."),
        });
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setResposta({ chave: chaveHorarios, slots: [], erro: "Não foi possível carregar os horários." });
      });
    return () => controller.abort();
  }, [chaveHorarios, servicoIds, profissionalBusca, dateKey, dias, slug, unidadeId]);

  const carregando = Boolean(chaveHorarios) && resposta?.chave !== chaveHorarios;
  const slots = !carregando && resposta ? resposta.slots : [];
  const erro = erroEnvio ?? (etapa === "horario" && !carregando ? (resposta?.erro ?? null) : null);

  const selecionados = servicos.filter((sv) => servicoIds.includes(sv.id));
  const totalPreco = selecionados.reduce((acc, sv) => acc + Number(sv.preco), 0);
  const totalDuracao = selecionados.reduce((acc, sv) => acc + sv.duracaoMinutos, 0);
  const profissional = profissionais.find((p) => p.id === profissionalId) ?? null;
  const livres = slots.filter((slot) => slot.disponivel);
  const turnos = (["Manhã", "Tarde", "Noite"] as const)
    .map((t) => ({ turno: t, horas: livres.filter((slot) => turno(slot.hora) === t) }))
    .filter((t) => t.horas.length > 0);
  const dadosOk = nome.trim().length >= 2 && whatsapp.replace(/\D/g, "").length >= 10;

  const passos = PASSOS.filter((p) => p.etapa !== "profissional" || escolheProfissional);
  const indiceAtual = passos.findIndex((p) => p.etapa === etapa);
  /** Passo já preenchido: pode tocar para voltar e alterar. */
  const passoFeito = (e: Etapa) =>
    e === "profissional"
      ? profissionalId !== null
      : e === "servicos"
        ? servicoIds.length > 0
        : e === "horario"
          ? horario !== null
          : false;

  function irPara(e: Etapa) {
    setErroEnvio(null);
    setEtapa(e);
  }

  function voltar() {
    const anterior = passos[indiceAtual - 1];
    if (anterior) irPara(anterior.etapa);
  }

  function escolherProfissional(id: string) {
    setProfissionalId(id);
    setHorario(null);
    irPara("servicos");
  }

  function alternarServico(id: string) {
    setServicoIds((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));
    setHorario(null);
  }

  async function confirmar() {
    if (selecionados.length === 0 || !horario) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      const res = await fetch(`/api/store/${slug}/agendar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          servicoIds,
          profissionalId: profissionalBusca === SEM_PREFERENCIA ? null : profissionalBusca,
          dateKey,
          horaInicio: horario,
          clienteNome: nome.trim(),
          clienteTelefone: whatsapp.trim(),
          unidadeId,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        agendamento?: Omit<Confirmacao, "codigo"> & { codigo?: string; agendamentoId?: string };
      };
      if (!res.ok || !data.ok || !data.agendamento) {
        setErroEnvio(data.error ?? "Não foi possível confirmar o horário.");
        return;
      }
      setConfirmacao({
        ...data.agendamento,
        codigo: data.agendamento.codigo ?? data.agendamento.agendamentoId?.slice(-8).toUpperCase() ?? "",
      });
      salvarCliente(nome.trim(), whatsapp.trim());
      setEtapa("confirmado");
    } catch {
      setErroEnvio("Falha de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  const dataHoraConfirmada = confirmacao
    ? new Intl.DateTimeFormat("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(confirmacao.dataHoraInicio))
    : "";

  const titulo =
    etapa === "profissional"
      ? "Com quem?"
      : etapa === "servicos"
        ? "Quais serviços?"
        : etapa === "horario"
          ? "Quando?"
          : etapa === "dados"
            ? "Confirme"
            : "Horário confirmado";

  return (
    <div className={s.camada} data-classico-agendamento>
      <button type="button" className={s.fundo} aria-label="Fechar" onClick={closeAgendamento} />
      <div
        ref={painel}
        className={s.painel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="agendamento-titulo"
        tabIndex={-1}
      >
        <span className={s.puxador} aria-hidden />
        <header className={s.topo}>
          <p id="agendamento-titulo" className={s.topoServico}>
            {titulo}
          </p>
          <button type="button" className={s.fechar} onClick={closeAgendamento} aria-label="Fechar">
            ×
          </button>
        </header>

        {etapa !== "confirmado" ? (
          <ol className={s.passos}>
            {passos.map((p, i) => {
              const atual = p.etapa === etapa;
              const podeIr = !atual && (i < indiceAtual || passoFeito(p.etapa));
              return (
                <li key={p.etapa}>
                  <button
                    type="button"
                    className={s.passo}
                    aria-current={atual ? "step" : undefined}
                    data-feito={passoFeito(p.etapa) ? "sim" : "nao"}
                    disabled={!podeIr}
                    onClick={() => irPara(p.etapa)}
                  >
                    <span className={s.passoNumero}>{i + 1}</span>
                    {p.rotulo}
                  </button>
                </li>
              );
            })}
          </ol>
        ) : null}

        <div className={s.corpo}>
          {etapa === "profissional" ? (
            <ul className={s.profissionais}>
              {[
                { id: SEM_PREFERENCIA, nome: "Sem preferência", foto: null, especialidade: "Quem estiver livre no horário" },
                ...profissionais,
              ].map(
                (pro) => (
                  <li key={pro.id}>
                    <button
                      type="button"
                      className={s.profissional}
                      aria-pressed={profissionalId === pro.id}
                      onClick={() => escolherProfissional(pro.id)}
                    >
                      <span className={s.profissionalFoto}>
                        {pro.foto ? (
                          <Image src={pro.foto} alt="" fill sizes="64px" className={s.profissionalImagem} />
                        ) : (
                          <span aria-hidden>{pro.id === SEM_PREFERENCIA ? "★" : pro.nome.charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                      <span className={s.profissionalTexto}>
                        <span className={s.servicoNome}>{pro.nome}</span>
                        {pro.especialidade ? <span className={s.servicoSub}>{pro.especialidade}</span> : null}
                      </span>
                    </button>
                  </li>
                ),
              )}
            </ul>
          ) : null}

          {etapa === "servicos" ? (
            <>
              <p className={s.contexto}>
                Com <strong>{profissional?.nome ?? "sem preferência"}</strong>
                {servicoIds.length > 0 ? (
                  <>
                    {" · Total "}
                    <strong>
                      {formatarDuracao(totalDuracao)} · {precoCurto(totalPreco)}
                    </strong>
                  </>
                ) : null}
              </p>
              <p className={s.aviso}>Marque um ou mais.</p>
              <ul className={s.servicos}>
                {servicos.map((sv) => {
                  const marcado = servicoIds.includes(sv.id);
                  return (
                    <li key={sv.id}>
                      <button
                        type="button"
                        className={s.servico}
                        aria-pressed={marcado}
                        onClick={() => alternarServico(sv.id)}
                      >
                        <span className={s.caixa} aria-hidden>
                          {marcado ? "✓" : ""}
                        </span>
                        <span className={s.servicoTexto}>
                          <span className={s.servicoNome}>{sv.nome}</span>
                          <span className={s.servicoSub}>{tempoDoServico(sv)}</span>
                        </span>
                        <span className={s.servicoPreco}>{precoCurto(sv.preco)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}

          {etapa === "horario" ? (
            <>
              <p className={s.contexto}>
                {selecionados.map((sv) => sv.nome).join(" + ")} · {formatarDuracao(totalDuracao)}
                {` · ${profissional?.nome ?? "sem preferência"}`}
              </p>
              <section className={s.bloco}>
                <div className={s.dias}>
                  {diasDaSemana.map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={s.dia}
                      aria-pressed={dateKey === key}
                      onClick={() => {
                        diaManual.current = true;
                        setDateKey(key);
                        setSemanaVista(null);
                        setHorario(null);
                      }}
                    >
                      <span className={s.diaSemana}>{key === dias[0] ? "Hoje" : diaSemana(key)}</span>
                      <span className={s.diaNumero}>{dataDe(key).getDate()}</span>
                    </button>
                  ))}
                </div>
                <div className={s.semanas}>
                  <button
                    type="button"
                    className={s.semanaBotao}
                    disabled={semanaAtual === 0}
                    onClick={() => setSemanaVista(semanaAtual - 1)}
                  >
                    ← Semana anterior
                  </button>
                  <button
                    type="button"
                    className={s.semanaBotao}
                    disabled={semanaAtual >= totalSemanas - 1}
                    onClick={() => setSemanaVista(semanaAtual + 1)}
                  >
                    Próxima semana →
                  </button>
                </div>
              </section>
              <section className={s.bloco}>
                {horario ? (
                  <p className={s.escolhido}>
                    Escolhido: <strong>{rotuloDiaHora(dateKey, horario)}</strong>
                  </p>
                ) : null}
                {carregando ? (
                  <p className={s.aviso}>Carregando horários…</p>
                ) : turnos.length === 0 ? (
                  <p className={s.aviso}>Sem horários livres neste dia. Escolha outro dia.</p>
                ) : (
                  turnos.map((t) => (
                    <div key={t.turno} className={s.turno}>
                      <h3 className={s.turnoRotulo}>
                        {t.turno}
                        <span>
                          {t.horas.length} {t.horas.length === 1 ? "horário" : "horários"}
                        </span>
                      </h3>
                      <div className={s.horas}>
                        {t.horas.map((slot) => (
                          <button
                            key={slot.hora}
                            type="button"
                            className={s.hora}
                            aria-pressed={horario === slot.hora}
                            onClick={() => setHorario(slot.hora)}
                          >
                            {slot.hora}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </section>
            </>
          ) : null}

          {etapa === "dados" && horario ? (
            <section className={s.bloco}>
              <dl className={s.resumo}>
                <div className={s.resumoLinha}>
                  <dt>Profissional</dt>
                  <dd>{profissional?.nome ?? "Sem preferência"}</dd>
                  {escolheProfissional ? (
                    <button type="button" className={s.trocar} onClick={() => irPara("profissional")}>
                      Alterar
                    </button>
                  ) : null}
                </div>
                <div className={s.resumoLinha}>
                  <dt>Serviços</dt>
                  <dd>
                    {selecionados.map((sv) => sv.nome).join(" + ")}
                    <span className={s.resumoSub}>
                      {formatarDuracao(totalDuracao)} · {precoCurto(totalPreco)}
                    </span>
                  </dd>
                  <button type="button" className={s.trocar} onClick={() => irPara("servicos")}>
                    Alterar
                  </button>
                </div>
                <div className={s.resumoLinha}>
                  <dt>Horário</dt>
                  <dd>{rotuloDiaHora(dateKey, horario)}</dd>
                  <button type="button" className={s.trocar} onClick={() => irPara("horario")}>
                    Alterar
                  </button>
                </div>
              </dl>
              <label className={s.campo}>
                <span className={s.rotulo}>Seu nome</span>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  autoComplete="name"
                  className={s.input}
                />
              </label>
              <label className={s.campo}>
                <span className={s.rotulo}>WhatsApp</span>
                <input
                  type="tel"
                  inputMode="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  autoComplete="tel"
                  placeholder="(11) 90000-0000"
                  className={s.input}
                />
              </label>
              <p className={s.aviso}>A confirmação chega no seu WhatsApp. Não precisa criar conta.</p>
            </section>
          ) : null}

          {etapa === "confirmado" && confirmacao ? (
            <section className={s.confirmado}>
              <p className={s.confirmadoTitulo}>Até lá!</p>
              <p className={s.confirmadoData}>{dataHoraConfirmada}</p>
              <p className={s.aviso}>
                {confirmacao.servicosNomes.join(" + ")} com {confirmacao.profissionalNome}
                {confirmacao.codigo ? ` · código ${confirmacao.codigo}` : ""}
              </p>
              {confirmacao.demo ? (
                <p className={s.aviso}>Demonstração — nenhum horário foi marcado.</p>
              ) : null}
              <a href={linkCalendario(confirmacao, nomeNegocio)} download="agendamento.ics" className={s.botaoSecundario}>
                Adicionar ao calendário
              </a>
            </section>
          ) : null}

          {erro ? <p className={s.erro}>{erro}</p> : null}
        </div>

        <footer className={s.rodape}>
          {etapa !== "confirmado" && indiceAtual > 0 ? (
            <button type="button" className={s.voltar} onClick={voltar}>
              ← Voltar
            </button>
          ) : null}
          {etapa === "profissional" ? (
            <p className={s.dica}>Toque em quem vai te atender</p>
          ) : etapa === "servicos" ? (
            <button
              type="button"
              className={s.principal}
              disabled={servicoIds.length === 0}
              onClick={() => irPara("horario")}
            >
              {servicoIds.length === 0 ? "Marque um serviço" : "Ver horários →"}
            </button>
          ) : etapa === "horario" ? (
            <button type="button" className={s.principal} disabled={!horario} onClick={() => irPara("dados")}>
              {horario ? "Continuar →" : "Escolha um horário"}
            </button>
          ) : etapa === "dados" ? (
            <button
              type="button"
              className={s.principal}
              disabled={!dadosOk || enviando}
              onClick={() => void confirmar()}
            >
              {enviando ? "Confirmando…" : "Confirmar horário"}
            </button>
          ) : (
            <button type="button" className={s.principal} onClick={closeAgendamento}>
              Fechar
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
