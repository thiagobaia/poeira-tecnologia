"use client";

import {
  criarCliente,
  editarCliente,
  type ClienteActionState,
} from "@/actions/tenant/clientes";
import { ClienteCardPreview } from "@/components/tenant/cliente-card-preview";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/textarea-field";
import { cn } from "@/lib/cn";
import { Panel } from "@/components/ui/panel";
import { formatarCpf, normalizarCpf, validarCpf } from "@/lib/cpf";
import { mascaraCpf } from "@/lib/document-mask";
import { mascaraTelefoneBR } from "@/lib/phone-mask";
import {
  type CampoValidacaoEstado,
  validacaoTelefoneEstado,
} from "@/lib/phone-validation";
import { resolveTenantHref } from "@/lib/tenant-href";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { segmentAssets } from "@/lib/segment-assets";
import { PORTE_LABELS, PORTE_VALUES } from "@/lib/petshop";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: ClienteActionState = {
  success: false,
  message: "",
};

const inputBaseClass =
  "w-full rounded-xl border bg-surface px-4 py-3 text-sm text-foreground outline-none transition-colors placeholder:text-aco/50";

function validationBorderClass(estado: CampoValidacaoEstado): string {
  if (estado === "valid") {
    return "border-status-confirmado/50 focus:border-status-confirmado/60 focus:ring-2 focus:ring-status-confirmado/15";
  }
  if (estado === "invalid") {
    return "border-status-cancelado/50 focus:border-status-cancelado/60 focus:ring-2 focus:ring-status-cancelado/15";
  }
  return "border-concreto/12 focus:border-luz-servico/50 focus:ring-2 focus:ring-luz-servico/10";
}

function cpfValidacaoEstado(cpf: string): CampoValidacaoEstado {
  const digits = normalizarCpf(cpf);
  if (!digits) {
    return "idle";
  }
  if (digits.length < 11) {
    return "idle";
  }
  return validarCpf(cpf) ? "valid" : "invalid";
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Panel title={title}>
      {description ? <p className="-mt-1 mb-5 text-sm text-aco">{description}</p> : null}
      {children}
    </Panel>
  );
}

type ClienteFormProps = {
  tenantSlug: string;
  basePath: string;
  mode: "create" | "edit";
  cliente?: {
    id: string;
    nome: string;
    telefone: string;
    cpf: string | null;
    observacoes: string | null;
  };
  nicho?: string | null;
  subSegmento?: string | null;
};

export function ClienteForm({
  tenantSlug,
  basePath,
  mode,
  cliente,
  nicho,
  subSegmento,
}: ClienteFormProps) {
  const router = useRouter();
  const v = vocabDe(nicho, subSegmento);
  const assets = segmentAssets(nicho, subSegmento);
  const action =
    mode === "create"
      ? criarCliente.bind(null, tenantSlug)
      : editarCliente.bind(null, tenantSlug);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const listPath = resolveTenantHref(basePath, "/clientes");

  const [nome, setNome] = useState(cliente?.nome ?? "");
  const [telefone, setTelefone] = useState(() =>
    cliente?.telefone ? mascaraTelefoneBR(cliente.telefone) : "",
  );
  const [cpf, setCpf] = useState(() =>
    cliente?.cpf ? formatarCpf(cliente.cpf) : "",
  );
  const [observacoes, setObservacoes] = useState(cliente?.observacoes ?? "");
  const [pets, setPets] = useState<Array<{ nome: string; porte: string; alergias: string }>>([]);
  function mudarPet(i: number, campo: Partial<{ nome: string; porte: string; alergias: string }>) {
    setPets((a) => a.map((p, j) => (j === i ? { ...p, ...campo } : p)));
  }

  const telefoneEstado = validacaoTelefoneEstado(telefone);
  const cpfEstado = cpfValidacaoEstado(cpf);

  useEffect(() => {
    if (!state.message) {
      return;
    }

    if (state.success) {
      toast.success(state.message);
      router.push(listPath);
      return;
    }

    toast.error(state.message);
  }, [state, router, listPath]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (telefoneEstado === "invalid") {
      event.preventDefault();
      toast.error("Telefone inválido. Informe DDD + número (10 ou 11 dígitos).");
      return;
    }

    if (cpf.trim() && cpfEstado === "invalid") {
      event.preventDefault();
      toast.error("CPF inválido. Verifique os dígitos informados.");
      return;
    }
  }

  return (
    <form action={formAction} onSubmit={handleSubmit}>
      {mode === "edit" && cliente ? (
        <input type="hidden" name="id" value={cliente.id} />
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <FormSection
            title="Identificação"
            description={`Nome e documento ${v.cliente === "Tutor" ? "do tutor" : "do cliente"}.`}
          >
            <div className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="nome"
                  className="block text-sm font-medium tracking-wide text-concreto"
                >
                  Nome
                </label>
                <input
                  id="nome"
                  name="nome"
                  type="text"
                  value={nome}
                  onChange={(event) => setNome(event.target.value)}
                  placeholder={assets.placeholders.clientName}
                  required
                  aria-invalid={state.fieldErrors?.nome?.[0] ? true : undefined}
                  className={cn(inputBaseClass, validationBorderClass("idle"))}
                />
                {state.fieldErrors?.nome?.[0] ? (
                  <p className="text-xs text-error">{state.fieldErrors.nome[0]}</p>
                ) : null}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="cpf"
                  className="block text-sm font-medium tracking-wide text-concreto"
                >
                  CPF (opcional)
                </label>
                <input
                  id="cpf"
                  name="cpf"
                  type="text"
                  inputMode="numeric"
                  value={cpf}
                  onChange={(event) => setCpf(mascaraCpf(event.target.value))}
                  placeholder="000.000.000-00"
                  aria-invalid={cpfEstado === "invalid" ? true : undefined}
                  className={cn(inputBaseClass, validationBorderClass(cpfEstado))}
                />
                {cpfEstado === "valid" ? (
                  <p className="text-xs text-status-confirmado">CPF válido</p>
                ) : cpfEstado === "invalid" ? (
                  <p className="text-xs text-error">
                    CPF inválido. Verifique os dígitos informados.
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed text-aco">
                    Usado para identificação futura entre unidades. Deixe em branco
                    se não souber.
                  </p>
                )}
                {state.fieldErrors?.cpf?.[0] ? (
                  <p className="text-xs text-error">{state.fieldErrors.cpf[0]}</p>
                ) : null}
              </div>
            </div>
          </FormSection>

          <FormSection
            title="Contato"
            description="Telefone principal para agendamentos e comunicação."
          >
            <div className="space-y-2">
              <label
                htmlFor="telefone"
                className="block text-sm font-medium tracking-wide text-concreto"
              >
                Telefone
              </label>
              <input
                id="telefone"
                name="telefone"
                type="text"
                inputMode="tel"
                value={telefone}
                onChange={(event) =>
                  setTelefone(mascaraTelefoneBR(event.target.value))
                }
                placeholder={assets.placeholders.clientPhone}
                required
                aria-invalid={telefoneEstado === "invalid" ? true : undefined}
                className={cn(inputBaseClass, validationBorderClass(telefoneEstado))}
              />
              {telefoneEstado === "valid" ? (
                <p className="text-xs text-status-confirmado">Telefone válido</p>
              ) : telefoneEstado === "invalid" ? (
                <p className="text-xs text-error">
                  Telefone inválido. Informe DDD + número (10 ou 11 dígitos).
                </p>
              ) : null}
              {state.fieldErrors?.telefone?.[0] ? (
                <p className="text-xs text-error">
                  {state.fieldErrors.telefone[0]}
                </p>
              ) : null}
            </div>
          </FormSection>

          {mode === "create" && nicho === "PETSHOP" ? (
            <FormSection
              title="Pets"
              description="Cadastre o pet junto com o tutor (dá pra pôr mais de um)."
            >
              <input type="hidden" name="pets" value={JSON.stringify(pets)} />
              <div className="space-y-3">
                {pets.map((pet, i) => (
                  <div
                    key={i}
                    className="space-y-2 rounded-xl border border-concreto/10 bg-concreto/[0.03] p-3"
                    data-pet-linha
                  >
                    <div className="flex gap-2">
                      <input
                        aria-label="Nome do pet"
                        placeholder="Nome do pet"
                        value={pet.nome}
                        onChange={(e) => mudarPet(i, { nome: e.target.value })}
                        className={cn(inputBaseClass, "flex-1")}
                      />
                      <button
                        type="button"
                        onClick={() => setPets((a) => a.filter((_, j) => j !== i))}
                        className="shrink-0 rounded-xl px-3 text-sm text-aco hover:text-error"
                        aria-label="Tirar este pet"
                      >
                        Tirar
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Porte">
                      {PORTE_VALUES.map((v) => (
                        <button
                          key={v}
                          type="button"
                          aria-pressed={pet.porte === v}
                          onClick={() => mudarPet(i, { porte: v })}
                          className={cn(
                            "rounded-xl border px-3 py-1.5 text-sm font-medium",
                            pet.porte === v
                              ? "border-accent bg-accent/15 text-foreground"
                              : "border-concreto/12 text-foreground",
                          )}
                        >
                          {PORTE_LABELS[v]}
                        </button>
                      ))}
                    </div>
                    <input
                      aria-label="Alerta do pet"
                      placeholder="Alerta: alergia, temperamento (opcional)"
                      value={pet.alergias}
                      onChange={(e) => mudarPet(i, { alergias: e.target.value })}
                      className={inputBaseClass}
                    />
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setPets((a) => [...a, { nome: "", porte: "", alergias: "" }])}
                  className="text-sm font-semibold text-accent"
                >
                  + Adicionar pet
                </button>
              </div>
            </FormSection>
          ) : null}

          <FormSection
            title="Observações"
            description="Preferências, alergias ou anotações internas."
          >
            <TextareaField
              id="observacoes"
              name="observacoes"
              label="Anotações"
              placeholder="Preferências, alergias, anotações..."
              value={observacoes}
              onChange={(event) => setObservacoes(event.target.value)}
              required={false}
              error={state.fieldErrors?.observacoes?.[0]}
            />
          </FormSection>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isPending} size="lg">
              {isPending
                ? "Salvando..."
                : mode === "create"
                  ? `Criar ${v.cliente.toLowerCase()}`
                  : "Salvar alterações"}
            </Button>
            <Link
              href={listPath}
              className="rounded-xl px-5 py-3 text-base font-medium text-muted transition-colors hover:text-accent"
            >
              Cancelar
            </Link>
          </div>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-base font-semibold text-foreground">
            É assim que este {v.cliente.toLowerCase()} vai aparecer
          </p>
          <ClienteCardPreview nome={nome} telefone={telefone} />
        </aside>
      </div>
    </form>
  );
}
