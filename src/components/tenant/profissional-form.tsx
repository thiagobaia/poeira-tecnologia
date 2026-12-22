"use client";

import {
  criarProfissional,
  editarProfissional,
  voltarASeguirHorarioUnidade,
  type ProfissionalActionState,
} from "@/actions/tenant/profissionais";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { PageHeader } from "@/components/ui/page-header";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { Switch } from "@/components/ui/switch";
import { naRegua } from "@/lib/regua-dia";
import { DIAS_SEMANA, DIA_SEMANA_LABELS } from "@/lib/dia-semana";
import type { DiaSemana } from "@/generated/prisma/client";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  detectarHorariosInconsistentes,
  type HorarioFuncionamentoDia,
} from "@/lib/validations/profissional-horario";
import { timeStringToDate } from "@/lib/validations/profissional";
import { cn } from "@/lib/cn";
import { mascaraCnpj, mascaraCpf } from "@/lib/document-mask";
import { TIPOS_PRESTADOR } from "@/lib/fiscal-constants";
import { Camera } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { especialidadesDoProfissional } from "@/lib/profissional-especialidades";
import { toast } from "sonner";

const initialState: ProfissionalActionState = {
  success: false,
  message: "",
};

type HorarioDia = {
  ativo: boolean;
  horaInicio: string;
  horaFim: string;
};

type HorarioProfissional = {
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFim: string;
};

type ProfissionalFormProps = {
  tenantSlug: string;
  basePath: string;
  mode: "create" | "edit";
  horariosFuncionamento: Partial<Record<DiaSemana, HorarioFuncionamentoDia>>;
  profissional?: {
    id: string;
    nome: string;
    especialidade: string;
    percentualComissao: string | null;
    ativo: boolean;
    foto: string | null;
    almocoAtivo: boolean;
    almocoInicio: string | null;
    almocoFim: string | null;
    horarios: HorarioProfissional[];
    segueHorarioUnidade: boolean;
    tipoPrestador: string | null;
    cpf: string | null;
    cnpj: string | null;
  };
  nicho?: string | null;
  subSegmento?: string | null;
};

function Bloco({ titulo, acao, children }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="cartao p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium tracking-[-0.03em]">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

function buildInitialHorarios(
  horariosFuncionamento: Partial<Record<DiaSemana, HorarioFuncionamentoDia>>,
  horarios?: HorarioProfissional[],
): Record<DiaSemana, HorarioDia> {
  const map = {} as Record<DiaSemana, HorarioDia>;

  for (const dia of DIAS_SEMANA) {
    const existente = horarios?.find((horario) => horario.diaSemana === dia);
    const funcionamento = horariosFuncionamento[dia];

    map[dia] = {
      ativo: Boolean(existente),
      horaInicio: existente?.horaInicio ?? funcionamento?.horaInicio ?? "09:00",
      horaFim: existente?.horaFim ?? funcionamento?.horaFim ?? "18:00",
    };
  }

  return map;
}

export function ProfissionalForm({
  tenantSlug,
  basePath,
  mode,
  horariosFuncionamento,
  profissional,
  nicho,
  subSegmento,
}: ProfissionalFormProps) {
  const v = vocabDe(nicho, subSegmento);
  const especialidadeOpcoes = useMemo(() => {
    const base = especialidadesDoProfissional(nicho, subSegmento);
    const atual = profissional?.especialidade?.trim();
    if (atual && !base.includes(atual)) return [atual, ...base];
    return base;
  }, [nicho, subSegmento, profissional?.especialidade]);
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const action =
    mode === "create"
      ? criarProfissional.bind(null, tenantSlug)
      : editarProfissional.bind(null, tenantSlug);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [horarios, setHorarios] = useState<Record<DiaSemana, HorarioDia>>(() =>
    buildInitialHorarios(horariosFuncionamento, profissional?.horarios),
  );
  const [segueUnidade, setSegueUnidade] = useState(
    profissional?.segueHorarioUnidade ?? true,
  );
  const [voltandoAUnidade, startVoltarAUnidade] = useTransition();
  const [removerFoto, setRemoverFoto] = useState(false);
  const [previewFoto, setPreviewFoto] = useState<string | null>(
    profissional?.foto ?? null,
  );
  const [dragOver, setDragOver] = useState(false);
  const [ativo, setAtivo] = useState(profissional?.ativo ?? true);
  const [almocoAtivo, setAlmocoAtivo] = useState(profissional?.almocoAtivo ?? false);
  const [almocoInicio, setAlmocoInicio] = useState(
    profissional?.almocoInicio ?? "12:00",
  );
  const [almocoFim, setAlmocoFim] = useState(profissional?.almocoFim ?? "13:00");
  const [nome, setNome] = useState(profissional?.nome ?? "");
  const [especialidade, setEspecialidade] = useState(profissional?.especialidade ?? especialidadeOpcoes[0] ?? "");
  const [comissao, setComissao] = useState(profissional?.percentualComissao ?? "");
  const [tipoPrestador, setTipoPrestador] = useState(
    profissional?.tipoPrestador ?? "",
  );
  const [cpf, setCpf] = useState(
    profissional?.cpf ? mascaraCpf(profissional.cpf) : "",
  );
  const [cnpj, setCnpj] = useState(
    profissional?.cnpj ? mascaraCnpj(profissional.cnpj) : "",
  );

  const mostraCpf =
    tipoPrestador === "AUTONOMO" || tipoPrestador === "CLT";
  const mostraCnpj = tipoPrestador === "MEI" || tipoPrestador === "PJ";

  const listPath = resolveTenantHref(basePath, "/profissionais");

  const comissaoPreview = useMemo(() => {
    const pct = Number(comissao);
    if (!comissao.trim() || !Number.isFinite(pct) || pct <= 0) return null;
    const valor = Math.round((100 * pct) / 100);
    return valor;
  }, [comissao]);

  const horariosParaValidacao = useMemo(
    () =>
      DIAS_SEMANA.map((dia) => ({
        diaSemana: dia,
        ativo: horarios[dia].ativo,
        horaInicio: horarios[dia].horaInicio,
        horaFim: horarios[dia].horaFim,
      })),
    [horarios],
  );

  const horariosFuncionamentoRefs = useMemo(
    () =>
      DIAS_SEMANA.flatMap((dia) => {
        const item = horariosFuncionamento[dia];
        if (!item) return [];
        return [
          {
            diaSemana: dia,
            horaInicio: timeStringToDate(item.horaInicio),
            horaFim: timeStringToDate(item.horaFim),
          },
        ];
      }),
    [horariosFuncionamento],
  );

  const diasInconsistentes = useMemo(
    () =>
      detectarHorariosInconsistentes(
        horariosParaValidacao,
        horariosFuncionamentoRefs,
      ),
    [horariosParaValidacao, horariosFuncionamentoRefs],
  );

  const temInconsistencia = !segueUnidade && diasInconsistentes.length > 0;
  const diasForaTexto =
    diasInconsistentes.length === 1 ? DIA_SEMANA_LABELS[diasInconsistentes[0]].replace("-feira", "") : `${diasInconsistentes.length} dias`;
  const diasFuncionamento = DIAS_SEMANA.filter((dia) => horariosFuncionamento[dia]);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      router.push(listPath);
      return;
    }

    toast.error(state.message);
  }, [state, router, listPath]);

  useEffect(() => {
    return () => {
      if (previewFoto?.startsWith("blob:")) {
        URL.revokeObjectURL(previewFoto);
      }
    };
  }, [previewFoto]);

  function applyFotoFile(file: File) {
    if (previewFoto?.startsWith("blob:")) {
      URL.revokeObjectURL(previewFoto);
    }
    setPreviewFoto(URL.createObjectURL(file));
    setRemoverFoto(false);

    const dt = new DataTransfer();
    dt.items.add(file);
    if (fileRef.current) {
      fileRef.current.files = dt.files;
    }
  }

  function handleFotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setPreviewFoto(profissional?.foto ?? null);
      return;
    }
    applyFotoFile(file);
  }

  function handleDrop(event: React.DragEvent) {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file?.type.startsWith("image/")) {
      applyFotoFile(file);
    }
  }

  function toggleDia(dia: DiaSemana) {
    const funcionamento = horariosFuncionamento[dia];
    const atual = horarios[dia];

    if (!funcionamento && !atual.ativo) return;

    if (atual.ativo) {
      setHorarios((current) => ({
        ...current,
        [dia]: { ...current[dia], ativo: false },
      }));
      return;
    }

    if (!funcionamento) return;

    setHorarios((current) => ({
      ...current,
      [dia]: {
        ativo: true,
        horaInicio: funcionamento.horaInicio,
        horaFim: funcionamento.horaFim,
      },
    }));
  }

  function updateHorario(
    dia: DiaSemana,
    field: "horaInicio" | "horaFim",
    value: string,
  ) {
    setHorarios((current) => ({
      ...current,
      [dia]: { ...current[dia], [field]: value },
    }));
  }

  function copiarHorarioBarbearia() {
    setHorarios((current) => {
      const next = { ...current };
      for (const dia of DIAS_SEMANA) {
        const funcionamento = horariosFuncionamento[dia];
        if (funcionamento) {
          next[dia] = {
            ativo: true,
            horaInicio: funcionamento.horaInicio,
            horaFim: funcionamento.horaFim,
          };
        } else {
          next[dia] = { ...next[dia], ativo: false };
        }
      }
      return next;
    });
    toast.success(`Horários preenchidos com o funcionamento ${v.negocioPrep}.`);
  }

  function definirHorarioProprio() {
    // Parte do funcionamento quando ainda não há horário próprio para ajustar.
    if (!DIAS_SEMANA.some((dia) => horarios[dia].ativo)) {
      setHorarios((current) => {
        const next = { ...current };
        for (const dia of DIAS_SEMANA) {
          const funcionamento = horariosFuncionamento[dia];
          if (funcionamento) {
            next[dia] = {
              ativo: true,
              horaInicio: funcionamento.horaInicio,
              horaFim: funcionamento.horaFim,
            };
          }
        }
        return next;
      });
    }
    setSegueUnidade(false);
  }

  function voltarASeguirUnidade() {
    // Só o horário próprio já salvo precisa ir ao servidor; o resto é estado do form.
    if (mode !== "edit" || !profissional || profissional.segueHorarioUnidade) {
      setSegueUnidade(true);
      return;
    }

    startVoltarAUnidade(async () => {
      const result = await voltarASeguirHorarioUnidade(tenantSlug, profissional.id);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      setSegueUnidade(true);
      toast.success(result.message);
      router.refresh();
    });
  }

  function isDiaCheckboxDisabled(dia: DiaSemana) {
    const funcionamento = horariosFuncionamento[dia];
    const ativoDia = horarios[dia].ativo;
    return !funcionamento && !ativoDia;
  }

  const erro = (campo: "nome" | "especialidade" | "percentualComissao") => {
    const texto = state.fieldErrors?.[campo]?.[0];
    return texto ? (
      <p role="alert" className="mt-3 text-center text-[15px] text-status-cancelado">
        {texto}
      </p>
    ) : null;
  };
  const diasQueTrabalha = segueUnidade ? diasFuncionamento : DIAS_SEMANA.filter((dia) => horarios[dia].ativo);

  return (
    <main>
      <PageHeader voltar={{ href: listPath, label: "Equipe" }} title={mode === "create" ? "Novo profissional" : "Editar profissional"} />

      <form action={formAction} className="config-corpo grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {mode === "edit" && profissional ? <input type="hidden" name="id" value={profissional.id} /> : null}
        <input type="hidden" name="removerFoto" value={removerFoto ? "true" : "false"} />
        <input type="hidden" name="almocoAtivo" value={almocoAtivo ? "true" : "false"} />
        <input type="hidden" name="segueHorarioUnidade" value={segueUnidade ? "true" : "false"} />
        <input type="hidden" name="ativo" value={ativo ? "on" : ""} />
        <input type="hidden" name="tipoPrestador" value={tipoPrestador} />
        <input type="hidden" name="cpf" value={mostraCpf ? cpf : ""} />
        <input type="hidden" name="cnpj" value={mostraCnpj ? cnpj : ""} />

        <div className="grid min-w-0 gap-4">
          <section className="cartao p-6 text-center sm:p-9">
            <input ref={fileRef} id="foto" name="foto" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleFotoChange} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              aria-label={previewFoto ? "Trocar a foto" : "Colocar uma foto"}
              className={cn("mx-auto grid size-32 place-items-center overflow-hidden rounded-full bg-[var(--trilho)] text-aco transition-colors hover:bg-[var(--suave)]", dragOver && "ring-2 ring-[var(--accent)]")}
            >
              {previewFoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewFoto} alt="" className="size-full object-cover" />
              ) : (
                <span className="grid justify-items-center gap-1.5 text-sm">
                  <Camera className="size-7" strokeWidth={1.5} aria-hidden />
                  Foto
                </span>
              )}
            </button>
            {previewFoto && !removerFoto ? (
              <button
                type="button"
                onClick={() => {
                  setRemoverFoto(true);
                  if (previewFoto.startsWith("blob:")) URL.revokeObjectURL(previewFoto);
                  setPreviewFoto(null);
                  if (fileRef.current) fileRef.current.value = "";
                }}
                className="mt-2 min-h-9 px-3 text-sm text-aco hover:text-foreground"
              >
                Tirar foto
              </button>
            ) : null}
            <input
              id="nome"
              name="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome"
              aria-label="Nome"
              autoComplete="off"
              className="busca-lisa nome-grande mt-5 w-full min-w-0 bg-transparent text-center leading-tight tracking-[-0.045em] outline-none placeholder:text-aco/50"
            />
            {erro("nome")}
            {especialidadeOpcoes.length > 0 ? (
              <>
                <input type="hidden" name="especialidade" value={especialidade} />
                <div role="group" aria-label="Especialidade" className="mt-5 flex flex-wrap justify-center gap-2">
                  {especialidadeOpcoes.map((opcao) => (
                    <button key={opcao} type="button" aria-pressed={especialidade === opcao} onClick={() => setEspecialidade(opcao)} className="escolha">
                      {opcao}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <input name="especialidade" value={especialidade} onChange={(e) => setEspecialidade(e.target.value)} placeholder="Especialidade" aria-label="Especialidade" className={cn(PANEL_INPUT_CLASS, "mx-auto mt-5 max-w-sm text-center")} />
            )}
            {erro("especialidade")}
          </section>

          <section className="cartao p-6 text-center sm:p-9">
            <h2 className="text-xl font-medium tracking-[-0.03em]">Comissão</h2>
            <label className="mt-4 flex items-baseline justify-center gap-1">
              <input
                id="percentualComissao"
                name="percentualComissao"
                type="number"
                min="0"
                max="100"
                step="0.01"
                inputMode="decimal"
                value={comissao}
                onChange={(e) => setComissao(e.target.value)}
                placeholder="0"
                aria-label="Comissão em %"
                style={{ width: `${Math.max(1, comissao.length) + 0.4}ch` }}
                className="busca-lisa numero-grande sem-setas min-w-0 bg-transparent text-right leading-none tracking-[-0.05em] tabular-nums outline-none placeholder:text-aco/50"
              />
              <span className="text-[28px] text-aco">%</span>
            </label>
            <p className="mt-3 text-[15px] text-aco">{comissaoPreview != null ? `De cada R$ 100, R$ ${comissaoPreview} ficam com ${nome.trim().split(" ")[0] || "o profissional"}` : "Sem comissão"}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {["30", "35", "40", "50"].map((p) => (
                <button key={p} type="button" aria-pressed={Number(comissao) === Number(p)} onClick={() => setComissao(p)} className="escolha">
                  {p}%
                </button>
              ))}
            </div>
            {erro("percentualComissao")}
          </section>

          <Bloco titulo="Quando trabalha">
            <div role="group" aria-label="Quando trabalha" className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  [true, "Quando a casa abre", "Muda sozinho com o seu horário"],
                  [false, "Horário próprio", "Você escolhe os dias e as horas"],
                ] as const
              ).map(([segue, titulo, frase]) => (
                <button
                  key={titulo}
                  type="button"
                  aria-pressed={segueUnidade === segue}
                  disabled={voltandoAUnidade}
                  onClick={() => {
                    if (segue === segueUnidade) return;
                    if (segue) voltarASeguirUnidade();
                    else definirHorarioProprio();
                  }}
                  className="rounded-[22px] bg-[var(--trilho)] px-5 py-7 text-center transition-colors hover:bg-[var(--suave)] disabled:opacity-60 aria-pressed:bg-foreground aria-pressed:text-[var(--background)]"
                >
                  <span className="block text-[19px] font-medium tracking-[-0.025em]">{titulo}</span>
                  <span className="mt-1 block text-[15px] opacity-65">{frase}</span>
                </button>
              ))}
            </div>

            {segueUnidade ? (
              diasFuncionamento.length === 0 ? (
                <p className="mt-5 text-center text-[15px] text-aco">O horário {v.negocioPrep} ainda não foi definido.</p>
              ) : null
            ) : (
              <>
                {temInconsistencia ? (
                  <p id="dias-fora" role="alert" className="mt-5 scroll-mt-24 rounded-[22px] bg-[color-mix(in_srgb,var(--pop)_22%,var(--surface))] px-5 py-4 text-center text-[15px]">
                    {diasForaTexto} fora do horário {v.negocioPrep}. Ajuste pra salvar.
                  </p>
                ) : null}
                <ul className="mt-5 grid gap-1">
                  {DIAS_SEMANA.map((dia) => {
                    const funcionamento = horariosFuncionamento[dia];
                    const h = horarios[dia];
                    const inconsistente = diasInconsistentes.includes(dia);
                    return (
                      <li key={dia} className="flex min-h-[60px] flex-wrap items-center gap-x-5 gap-y-2 py-1">
                        <span className="flex w-40 items-center gap-3 text-[15px] font-medium">
                          <Switch checked={h.ativo} disabled={isDiaCheckboxDisabled(dia)} onCheckedChange={() => toggleDia(dia)} aria-label={DIA_SEMANA_LABELS[dia]} />
                          {DIA_SEMANA_LABELS[dia].replace("-feira", "")}
                        </span>
                        {h.ativo ? <input type="hidden" name={`horario_${dia}_ativo`} value="on" /> : null}
                        <span className="relative order-last h-3 w-full overflow-hidden rounded-full bg-[var(--trilho)] xl:order-none xl:w-auto xl:flex-1" aria-hidden>
                          {h.ativo && naRegua(h.horaFim) > naRegua(h.horaInicio) ? (
                            <span className={cn("absolute inset-y-0 rounded-full", inconsistente ? "bg-[var(--pop)]" : "bg-[var(--accent)]")} style={{ left: `${naRegua(h.horaInicio)}%`, right: `${100 - naRegua(h.horaFim)}%` }} />
                          ) : null}
                        </span>
                        {h.ativo ? (
                          <span className="ml-auto flex items-center gap-2 text-[15px] text-aco">
                            <input
                              type="time"
                              name={`horario_${dia}_inicio`}
                              value={h.horaInicio}
                              min={funcionamento?.horaInicio}
                              max={funcionamento?.horaFim}
                              onChange={(event) => updateHorario(dia, "horaInicio", event.target.value)}
                              aria-label={`${DIA_SEMANA_LABELS[dia]}, começa`}
                              className="config-hora"
                            />
                            até
                            <input
                              type="time"
                              name={`horario_${dia}_fim`}
                              value={h.horaFim}
                              min={funcionamento?.horaInicio}
                              max={funcionamento?.horaFim}
                              onChange={(event) => updateHorario(dia, "horaFim", event.target.value)}
                              aria-label={`${DIA_SEMANA_LABELS[dia]}, termina`}
                              className="config-hora"
                            />
                          </span>
                        ) : (
                          <>
                            <input type="hidden" name={`horario_${dia}_inicio`} value="" />
                            <input type="hidden" name={`horario_${dia}_fim`} value="" />
                            <span className="ml-auto text-[15px] text-aco xl:w-[272px] xl:text-center">{funcionamento ? "Folga" : v.negocioFechado}</span>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <button type="button" onClick={copiarHorarioBarbearia} className="btn-suave mt-3">
                  Copiar o horário {v.negocioPrep}
                </button>
              </>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-[22px] bg-[var(--trilho)] p-5">
              <span className="flex flex-1 items-center gap-4">
                <Switch id="almoco-toggle" checked={almocoAtivo} onCheckedChange={setAlmocoAtivo} aria-label="Almoço em horário próprio" />
                <span>
                  <span className="block text-[15px] font-medium">Almoço em horário próprio</span>
                  <span className="block text-sm text-aco">Desligado, vale o almoço {v.negocioPrep}</span>
                </span>
              </span>
              {almocoAtivo ? (
                <span className="flex items-center gap-2 text-[15px] text-aco">
                  <input name="almocoInicio" type="time" aria-label="Início do almoço" value={almocoInicio} onChange={(event) => setAlmocoInicio(event.target.value)} className="config-hora" />
                  até
                  <input name="almocoFim" type="time" aria-label="Fim do almoço" value={almocoFim} onChange={(event) => setAlmocoFim(event.target.value)} className="config-hora" />
                </span>
              ) : (
                <>
                  <input type="hidden" name="almocoInicio" value="" />
                  <input type="hidden" name="almocoFim" value="" />
                </>
              )}
            </div>
          </Bloco>

          <Bloco titulo="Como é contratado">
            <div role="group" aria-label="Como é contratado" className="flex flex-wrap gap-2">
              {TIPOS_PRESTADOR.map((item) => (
                <button key={item.value} type="button" aria-pressed={tipoPrestador === item.value} onClick={() => setTipoPrestador(tipoPrestador === item.value ? "" : item.value)} className="escolha">
                  {item.label}
                </button>
              ))}
            </div>
            {mostraCpf ? (
              <input type="text" inputMode="numeric" aria-label="CPF" value={cpf} onChange={(event) => setCpf(mascaraCpf(event.target.value))} placeholder="CPF" className={cn(PANEL_INPUT_CLASS, "mt-4 max-w-sm")} />
            ) : null}
            {mostraCnpj ? (
              <input type="text" inputMode="numeric" aria-label="CNPJ" value={cnpj} onChange={(event) => setCnpj(mascaraCnpj(event.target.value))} placeholder="CNPJ" className={cn(PANEL_INPUT_CLASS, "mt-4 max-w-sm")} />
            ) : null}
          </Bloco>
        </div>

        <aside data-tom="noite" className="cartao p-7 text-center lg:sticky lg:top-24">
          <AvatarIniciais nome={nome.trim() || "?"} foto={previewFoto} className="iniciais-grande mx-auto !size-24 !text-3xl" />
          <p className="mt-4 text-pretty text-[26px] leading-tight tracking-[-0.04em]">{nome.trim() || "Nome"}</p>
          <p className="cartao-apoio mt-1 text-[15px]">{especialidade}</p>
          <div className="mt-7 grid grid-cols-7 gap-1.5" role="img" aria-label={`Trabalha ${diasQueTrabalha.length} dias por semana`}>
            {DIAS_SEMANA.map((dia) => {
              const sim = diasQueTrabalha.includes(dia);
              return (
                <span key={dia} className={cn("grid aspect-square place-items-center rounded-full text-sm", sim ? "bg-white/90 font-medium text-[#10252f]" : "bg-white/10 opacity-60")}>
                  {DIA_SEMANA_LABELS[dia].charAt(0)}
                </span>
              );
            })}
          </div>
          <label className="mt-7 flex cursor-pointer items-center justify-between gap-4 text-left text-[15px]">
            <span className="!text-current">Atendendo</span>
            <Switch checked={ativo} onCheckedChange={setAtivo} />
          </label>
          {temInconsistencia ? (
            <button
              type="button"
              onClick={() => document.getElementById("dias-fora")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="btn-pop mt-7 w-full justify-center"
            >
              Ajustar {diasForaTexto.toLowerCase()}
            </button>
          ) : (
            <button type="submit" disabled={isPending} className="btn-pop mt-7 w-full justify-center disabled:opacity-50">
              {isPending ? "Salvando…" : mode === "create" ? "Colocar na equipe" : "Salvar"}
            </button>
          )}
          <Link href={listPath} className="cartao-apoio mt-2 inline-flex min-h-11 items-center px-4 text-[15px] hover:underline">
            Cancelar
          </Link>
        </aside>
      </form>
    </main>
  );
}
