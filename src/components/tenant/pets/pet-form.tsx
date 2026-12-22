"use client";

import { buscarClientes } from "@/actions/tenant/agenda";
import {
  atualizarPet,
  criarPet,
  excluirPet,
  type PetActionState,
} from "@/actions/tenant/pets";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { Janela } from "@/components/ui/janela";
import {
  PANEL_INPUT_CLASS,
  PANEL_TEXTAREA_CLASS,
} from "@/components/ui/panel-input";
import {
  PORTE_LABELS,
  PORTE_VALUES,
  SEXO_LABELS,
  SEXO_VALUES,
  TEMPERAMENTO_LABELS,
  TEMPERAMENTO_VALUES,
  toDateInputValue,
} from "@/lib/petshop";
import { formatarTelefoneExibicao, mascaraTelefoneBR } from "@/lib/phone-mask";
import { resolveTenantHref } from "@/lib/tenant-href";
import { normalizeUploadPublicUrl } from "@/lib/upload-public-url";
import { ImagePlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const initialState: PetActionState = { success: false, message: "" };

type TutorOption = { id: string; nome: string; telefone: string };

export type PetFormValues = {
  id: string;
  clienteId: string;
  tutorNome: string;
  nome: string;
  raca: string | null;
  porte: string | null;
  peso: number | null;
  nascimento: Date | string | null;
  sexo: string | null;
  temperamento: string | null;
  alergias: string | null;
  observacoes: string | null;
  fotoUrl: string | null;
};

type PetFormProps = {
  tenantSlug: string;
  basePath: string;
  mode: "create" | "edit";
  pet?: PetFormValues;
  tutorInicial?: TutorOption | null;
  showDelete?: boolean;
};

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm text-aco">
      {children}
    </label>
  );
}

/** Escolha única em pílulas; tocar de novo na escolhida limpa. */
function Opcoes<T extends string>({ nome, rotulo, valores, rotulos, inicial }: { nome: string; rotulo: string; valores: readonly T[]; rotulos: Record<T, string>; inicial: string | null | undefined }) {
  const [valor, setValor] = useState(inicial ?? "");
  return (
    <div role="group" aria-label={rotulo}>
      <p className="mb-1.5 text-sm text-aco">{rotulo}</p>
      <input type="hidden" name={nome} value={valor} />
      <div className="flex flex-wrap gap-2">
        {valores.map((v) => (
          <button key={v} type="button" aria-pressed={valor === v} onClick={() => setValor(valor === v ? "" : v)} className="escolha">
            {rotulos[v]}
          </button>
        ))}
      </div>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-error">{message}</p>;
}

export function PetForm({
  tenantSlug,
  basePath,
  mode,
  pet,
  tutorInicial,
  showDelete = false,
}: PetFormProps) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const action =
    mode === "create"
      ? criarPet.bind(null, tenantSlug)
      : atualizarPet.bind(null, tenantSlug, pet!.id);
  const [state, formAction, pending] = useActionState(action, initialState);
  const listHref = resolveTenantHref(basePath, "/pets");

  const lockedTutor = Boolean(tutorInicial);
  const [tutorModo, setTutorModo] = useState<"existente" | "novo">(
    "existente",
  );
  const [tutor, setTutor] = useState<TutorOption | null>(
    tutorInicial ??
      (pet ? { id: pet.clienteId, nome: pet.tutorNome, telefone: "" } : null),
  );
  const [buscaTutor, setBuscaTutor] = useState(tutorInicial?.nome ?? "");
  const [resultados, setResultados] = useState<TutorOption[]>([]);
  const [tutorNome, setTutorNome] = useState("");
  const [tutorTelefone, setTutorTelefone] = useState("");
  const [previewFoto, setPreviewFoto] = useState<string | null>(
    normalizeUploadPublicUrl(pet?.fotoUrl) ?? pet?.fotoUrl ?? null,
  );
  const [removerFoto, setRemoverFoto] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      if (mode === "create") {
        router.push(state.petId ? resolveTenantHref(basePath, `/pets/${state.petId}`) : listHref);
      } else {
        router.refresh();
      }
      return;
    }
    toast.error(state.message);
  }, [basePath, listHref, mode, router, state]);

  useEffect(() => {
    if (tutorModo !== "existente" || lockedTutor) return;
    const termo = buscaTutor.trim();
    if (termo.length < 2 || tutor) {
      setResultados([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void buscarClientes(tenantSlug, termo).then(setResultados);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [buscaTutor, lockedTutor, tenantSlug, tutor, tutorModo]);

  function onFotoChange(file: File | undefined) {
    if (!file) return;
    setRemoverFoto(false);
    setPreviewFoto(URL.createObjectURL(file));
  }

  async function handleExcluir() {
    if (!pet) return;
    setExcluindo(true);
    const result = await excluirPet(tenantSlug, pet.id);
    if (result.success) {
      toast.success(result.message);
      router.push(listHref);
      return;
    }
    setExcluindo(false);
    setConfirmar(false);
    toast.error(result.message);
  }

  const err = (name: string) => state.fieldErrors?.[name]?.[0];

  return (
    <form action={formAction} className="config-corpo grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <input type="hidden" name="removerFoto" value={removerFoto ? "true" : "false"} />
      {tutorModo === "existente" && tutor ? <input type="hidden" name="clienteId" value={tutor.id} /> : null}

      <div className="grid gap-4">
        <section className="cartao p-2" aria-label="Foto">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="grid aspect-[16/9] w-full lg:aspect-square place-items-center overflow-hidden rounded-[22px] bg-[var(--trilho)]"
          >
            {previewFoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewFoto} alt={pet?.nome ?? "Foto do pet"} className="size-full object-cover object-[50%_22%]" />
            ) : (
              <span className="grid justify-items-center gap-3 text-[15px] font-medium">
                <ImagePlus className="size-8" strokeWidth={1.5} aria-hidden />
                Pôr foto
              </span>
            )}
          </button>
          <input
            ref={fileRef}
            id="foto"
            name="foto"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            tabIndex={-1}
            aria-label="Foto do pet"
            onChange={(event) => onFotoChange(event.target.files?.[0])}
          />
          {previewFoto ? (
            <div className="flex justify-center gap-2 py-3">
              <button type="button" className="btn-suave" onClick={() => fileRef.current?.click()}>
                Trocar
              </button>
              <button
                type="button"
                className="btn-suave"
                onClick={() => {
                  setPreviewFoto(null);
                  setRemoverFoto(true);
                  if (fileRef.current) fileRef.current.value = "";
                }}
              >
                Tirar
              </button>
            </div>
          ) : null}
        </section>

        <section className="cartao p-6" aria-label="Tutor">
          <h2 className="mb-4 text-[17px] font-medium tracking-[-0.015em]">Tutor</h2>
          {lockedTutor || tutor ? (
            <div className="flex items-center gap-3">
              <AvatarIniciais nome={tutor?.nome ?? ""} className="!size-12" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-medium">{tutor?.nome}</p>
                {tutor?.telefone ? <p className="text-sm tabular-nums text-aco">{formatarTelefoneExibicao(tutor.telefone)}</p> : null}
              </div>
              {lockedTutor ? null : (
                <button
                  type="button"
                  className="btn-suave"
                  onClick={() => {
                    setTutor(null);
                    setBuscaTutor("");
                  }}
                >
                  Trocar
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mb-3 flex gap-2">
                {(
                  [
                    ["existente", "Já é cliente"],
                    ["novo", "É novo"],
                  ] as const
                ).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={tutorModo === value} onClick={() => setTutorModo(value)} className="escolha">
                    {label}
                  </button>
                ))}
              </div>
              {tutorModo === "existente" ? (
                <>
                  <input
                    id="buscaTutor"
                    type="search"
                    aria-label="Buscar tutor"
                    value={buscaTutor}
                    onChange={(event) => setBuscaTutor(event.target.value)}
                    placeholder="Nome ou telefone"
                    className={PANEL_INPUT_CLASS}
                    autoComplete="off"
                  />
                  {resultados.length > 0 ? (
                    <ul className="-mx-3 mt-2">
                      {resultados.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className="linha-folha flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left"
                            onClick={() => {
                              setTutor(item);
                              setBuscaTutor(item.nome);
                              setResultados([]);
                            }}
                          >
                            <AvatarIniciais nome={item.nome} />
                            <span className="min-w-0">
                              <span className="block truncate text-[15px] font-medium">{item.nome}</span>
                              <span className="block text-sm tabular-nums text-aco">{formatarTelefoneExibicao(item.telefone)}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <FieldError message={err("clienteId")} />
                </>
              ) : (
                <div className="grid gap-3">
                  <div>
                    <input id="tutorNome" name="tutorNome" aria-label="Nome do tutor" value={tutorNome} onChange={(event) => setTutorNome(event.target.value)} className={PANEL_INPUT_CLASS} placeholder="Nome do tutor" />
                    <FieldError message={err("tutorNome")} />
                  </div>
                  <div>
                    <input
                      id="tutorTelefone"
                      name="tutorTelefone"
                      inputMode="tel"
                      aria-label="Telefone do tutor"
                      value={tutorTelefone}
                      onChange={(event) => setTutorTelefone(mascaraTelefoneBR(event.target.value))}
                      className={PANEL_INPUT_CLASS}
                      placeholder="(11) 99999-9999"
                    />
                    <FieldError message={err("tutorTelefone")} />
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <div className="grid gap-4">
        <section className="cartao grid gap-6 p-6 sm:p-8" aria-label="Dados do pet">
          <div>
            <input id="nome" name="nome" required aria-label="Nome do pet" defaultValue={pet?.nome ?? ""} placeholder="Nome do pet" className="busca-lisa nome-grande w-full text-[clamp(1.75rem,1.4rem+1vw,2.25rem)] tracking-[-0.04em] outline-none" />
            <FieldError message={err("nome")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="raca">Raça</FieldLabel>
              <input id="raca" name="raca" defaultValue={pet?.raca ?? ""} className={PANEL_INPUT_CLASS} placeholder="Vira-lata, Poodle…" />
            </div>
            <div>
              <FieldLabel htmlFor="nascimento">Nascimento</FieldLabel>
              <input id="nascimento" name="nascimento" type="date" defaultValue={toDateInputValue(pet?.nascimento)} className={PANEL_INPUT_CLASS} />
            </div>
            <div>
              <FieldLabel htmlFor="peso">Peso em kg</FieldLabel>
              <input id="peso" name="peso" inputMode="decimal" defaultValue={pet?.peso ? String(pet.peso).replace(".", ",") : ""} className={PANEL_INPUT_CLASS} placeholder="8,5" />
              <FieldError message={err("peso")} />
            </div>
          </div>
          <Opcoes nome="porte" rotulo="Porte" valores={PORTE_VALUES} rotulos={PORTE_LABELS} inicial={pet?.porte} />
          <Opcoes nome="sexo" rotulo="Sexo" valores={SEXO_VALUES} rotulos={SEXO_LABELS} inicial={pet?.sexo} />
        </section>

        <section className="cartao grid gap-6 p-6 sm:p-8" aria-label="Cuidados">
          <h2 className="text-[17px] font-medium tracking-[-0.015em]">Cuidados</h2>
          <Opcoes nome="temperamento" rotulo="Jeito" valores={TEMPERAMENTO_VALUES} rotulos={TEMPERAMENTO_LABELS} inicial={pet?.temperamento} />
          <div>
            <FieldLabel htmlFor="alergias">Alergias</FieldLabel>
            <input id="alergias" name="alergias" defaultValue={pet?.alergias ?? ""} className={PANEL_INPUT_CLASS} placeholder="Shampoo, perfume, alimento…" />
          </div>
          <div>
            <FieldLabel htmlFor="observacoes">O que a equipe precisa saber</FieldLabel>
            <textarea id="observacoes" name="observacoes" rows={3} defaultValue={pet?.observacoes ?? ""} className={PANEL_TEXTAREA_CLASS} placeholder="Medo de secador, morde se pegar na pata…" />
          </div>
        </section>

        <div className="flex flex-wrap items-center gap-2">
          {showDelete && pet ? (
            <button type="button" className="btn-suave !bg-[var(--surface)] text-error" disabled={pending || excluindo} onClick={() => setConfirmar(true)}>
              Excluir pet
            </button>
          ) : null}
          <Link href={mode === "edit" && pet ? resolveTenantHref(basePath, `/pets/${pet.id}`) : listHref} className="btn-suave ml-auto inline-flex items-center !bg-[var(--surface)]">
            Cancelar
          </Link>
          <button type="submit" disabled={pending || excluindo} className="btn-tinta disabled:opacity-60">
            {pending ? "Salvando…" : mode === "create" ? "Cadastrar pet" : "Salvar"}
          </button>
        </div>
      </div>

      {confirmar && pet ? (
        <Janela titulo={`Excluir ${pet.nome}?`} onClose={() => setConfirmar(false)}>
          <p className="text-[15px] text-aco">A ficha e as vacinas somem. Não dá pra desfazer.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" className="btn-suave" onClick={() => setConfirmar(false)}>Cancelar</button>
            <button type="button" className="btn-tinta" disabled={excluindo} onClick={() => void handleExcluir()}>{excluindo ? "Excluindo…" : "Excluir"}</button>
          </div>
        </Janela>
      ) : null}
    </form>
  );
}
