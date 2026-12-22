"use client";

import {
  criarPlano,
  editarPlano,
  type PlanoActionState,
} from "@/actions/admin/planos";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { TextareaField } from "@/components/ui/textarea-field";
import { cn } from "@/lib/cn";
import { parsePlanoFeatures, serializePlanoFeatures } from "@/lib/plan-features";
import {
  TENANT_PALETAS,
  TENANT_TEMAS,
  type PaletaSlug,
  type TemaSlug,
} from "@/lib/tenant-site-themes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: PlanoActionState = {
  success: false,
  message: "",
};

type AbaId = "identidade" | "limites" | "temas" | "paletas";

const ABAS: { id: AbaId; label: string }[] = [
  { id: "identidade", label: "Identidade" },
  { id: "limites", label: "Limites & Recursos" },
  { id: "temas", label: "Temas" },
  { id: "paletas", label: "Paletas" },
];

type PlanoFormProps = {
  mode: "create" | "edit";
  plano?: {
    id: string;
    nome: string;
    preco: string;
    descricao: string;
    maxUnidades: number;
    temDominioCustom: boolean;
    temCrmWhatsapp: boolean;
    liberaChefes: boolean;
    limiteUsoChefesUsd?: string | null;
    destaque: boolean;
    oculto: boolean;
    features: string;
    temasLiberados?: string[];
    paletasLiberadas?: string[];
    precoPromocional?: string | null;
    precoPromocionalInicio?: string | null;
    precoPromocionalFim?: string | null;
  };
};

type SwitchFieldProps = {
  id: string;
  name: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function SwitchField({
  id,
  name,
  label,
  description,
  checked,
  onChange,
}: SwitchFieldProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">
        <input type="hidden" name={name} value={checked ? "true" : "false"} />
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          onClick={() => onChange(!checked)}
          className="relative h-6 w-11 rounded-full transition-colors"
          style={{ backgroundColor: checked ? "#1F5C3F" : "var(--border)" }}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              checked ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}

export function PlanoForm({ mode, plano }: PlanoFormProps) {
  const router = useRouter();
  const action = mode === "create" ? criarPlano : editarPlano;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [aba, setAba] = useState<AbaId>("identidade");

  const [destaque, setDestaque] = useState(plano?.destaque ?? false);
  const [oculto, setOculto] = useState(plano?.oculto ?? false);
  const [temDominioCustom, setTemDominioCustom] = useState(
    plano?.temDominioCustom ?? false,
  );
  const [temCrmWhatsapp, setTemCrmWhatsapp] = useState(
    plano?.temCrmWhatsapp ?? false,
  );
  const [maxUnidades, setMaxUnidades] = useState(plano?.maxUnidades ?? 1);
  const [temasLiberados, setTemasLiberados] = useState<TemaSlug[]>(
    (plano?.temasLiberados ?? []).filter((t): t is TemaSlug =>
      TENANT_TEMAS.some((tema) => tema.slug === t),
    ),
  );
  const [paletasLiberadas, setPaletasLiberadas] = useState<PaletaSlug[]>(
    (plano?.paletasLiberadas ?? []).filter((p): p is PaletaSlug =>
      TENANT_PALETAS.some((paleta) => paleta.slug === p),
    ),
  );
  const [features, setFeatures] = useState<string[]>(
    plano ? parsePlanoFeatures(plano.features) : [],
  );
  const [novaFeature, setNovaFeature] = useState("");
  const [mostrarInputFeature, setMostrarInputFeature] = useState(false);
  const [editandoIndex, setEditandoIndex] = useState<number | null>(null);
  const [textoEdicao, setTextoEdicao] = useState("");

  useEffect(() => {
    if (!state.message) {
      return;
    }

    if (state.success) {
      toast.success(state.message);
      router.push("/admin/planos");
      return;
    }

    toast.error(state.message);
  }, [state, router]);

  function toggleTema(slug: TemaSlug) {
    setTemasLiberados((atual) =>
      atual.includes(slug)
        ? atual.filter((t) => t !== slug)
        : [...atual, slug],
    );
  }

  function togglePaleta(slug: PaletaSlug) {
    setPaletasLiberadas((atual) =>
      atual.includes(slug)
        ? atual.filter((p) => p !== slug)
        : [...atual, slug],
    );
  }

  function adicionarFeature() {
    const texto = novaFeature.trim();

    if (!texto) {
      return;
    }

    if (features.includes(texto)) {
      toast.error("Esta feature já foi adicionada.");
      return;
    }

    setFeatures((atual) => [...atual, texto]);
    setNovaFeature("");
    setMostrarInputFeature(false);
  }

  function removerFeature(index: number) {
    setFeatures((atual) => atual.filter((_, i) => i !== index));
  }

  function moverFeature(index: number, direcao: "up" | "down") {
    const novo = [...features];
    const alvo = direcao === "up" ? index - 1 : index + 1;
    [novo[index], novo[alvo]] = [novo[alvo], novo[index]];
    setFeatures(novo);
  }

  function salvarEdicao(index: number) {
    const texto = textoEdicao.trim();
    if (texto) {
      setFeatures((atual) =>
        atual.map((f, i) => (i === index ? texto : f)),
      );
    }
    setEditandoIndex(null);
    setTextoEdicao("");
  }

  function dispatchPlano(formData: FormData) {
    formData.set("temasLiberados", JSON.stringify(temasLiberados));
    formData.set("paletasLiberadas", JSON.stringify(paletasLiberadas));
    formAction(formData);
  }

  return (
    <form action={dispatchPlano} noValidate className="space-y-6">
      {mode === "edit" && plano ? (
        <input type="hidden" name="id" value={plano.id} />
      ) : null}

      <input
        type="hidden"
        name="features"
        value={serializePlanoFeatures(features)}
      />
      <input type="hidden" name="maxUnidades" value={String(maxUnidades)} />
      <input
        type="hidden"
        name="temasLiberados"
        value={JSON.stringify(temasLiberados)}
      />
      <input
        type="hidden"
        name="paletasLiberadas"
        value={JSON.stringify(paletasLiberadas)}
      />

      {mode === "edit" ? (
        <div className="rounded-2xl border border-border bg-background px-4 py-3 text-sm text-muted">
          Alterar o preço <strong className="text-foreground">não afeta</strong>{" "}
          assinaturas já existentes — só novas assinaturas a partir de agora.
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1 border-b border-border">
        {ABAS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setAba(item.id)}
            className={cn(
              "border-b-2 px-4 py-3 text-sm font-medium transition-colors",
              aba === item.id
                ? "border-[#1F5C3F] text-[#1F5C3F]"
                : "border-transparent text-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className={aba === "identidade" ? "block" : "hidden"}>
        <section className="rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">
            Identidade do plano
          </h2>
          <p className="mt-1 text-sm text-muted">
            Informações exibidas na página de preços.
          </p>

          <div className="mt-6 space-y-5">
            <FormField
              id="nome"
              name="nome"
              label="Nome do plano"
              placeholder="Ex.: Plano Profissional"
              defaultValue={plano?.nome}
              error={state.fieldErrors?.nome?.[0]}
            />

            <FormField
              id="preco"
              name="preco"
              type="number"
              label="Preço (R$)"
              placeholder="99.90"
              hint="Use ponto para centavos. Ex.: 99.90"
              defaultValue={plano?.preco}
              error={state.fieldErrors?.preco?.[0]}
            />

            <div className="rounded-xl border border-border bg-surface/50 p-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Preço promocional (opcional)
                </h3>
                <p className="mt-1 text-sm text-muted">
                  Se houver campanha ativa ao mesmo tempo, o cliente vê o menor
                  preço.
                </p>
              </div>
              <FormField
                id="precoPromocional"
                name="precoPromocional"
                type="number"
                label="Valor promocional (R$)"
                placeholder="79.90"
                required={false}
                defaultValue={plano?.precoPromocional ?? ""}
                error={state.fieldErrors?.precoPromocional?.[0]}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="precoPromocionalInicio"
                  name="precoPromocionalInicio"
                  type="datetime-local"
                  label="Início da promoção"
                  required={false}
                  defaultValue={plano?.precoPromocionalInicio ?? ""}
                  error={state.fieldErrors?.precoPromocionalInicio?.[0]}
                />
                <FormField
                  id="precoPromocionalFim"
                  name="precoPromocionalFim"
                  type="datetime-local"
                  label="Fim da promoção"
                  required={false}
                  defaultValue={plano?.precoPromocionalFim ?? ""}
                  error={state.fieldErrors?.precoPromocionalFim?.[0]}
                />
              </div>
            </div>

            <TextareaField
              id="descricao"
              name="descricao"
              label="Descrição curta"
              placeholder="Descreva o plano em uma frase..."
              defaultValue={plano?.descricao}
              error={state.fieldErrors?.descricao?.[0]}
            />

            <div className="space-y-4 border-t border-border pt-5">
              <SwitchField
                id="destaque"
                name="destaque"
                label="Plano em destaque"
                description="Exibe badge especial na página de preços."
                checked={destaque}
                onChange={setDestaque}
              />

              <SwitchField
                id="oculto"
                name="oculto"
                label="Oculto / interno"
                description="Não aparece na página pública de preços."
                checked={oculto}
                onChange={setOculto}
              />
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">Features</h2>
          <p className="mt-1 text-sm text-muted">
            Lista de benefícios exibidos no card do plano.
          </p>

          {features.length > 0 ? (
            <ul className="mt-5 space-y-2">
              {features.map((feature, index) => (
                <li
                  key={`${feature}-${index}`}
                  className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2"
                >
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={() => moverFeature(index, "up")}
                      disabled={index === 0}
                      className="text-xs leading-none text-muted hover:text-foreground disabled:opacity-30"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      onClick={() => moverFeature(index, "down")}
                      disabled={index === features.length - 1}
                      className="text-xs leading-none text-muted hover:text-foreground disabled:opacity-30"
                    >
                      ▼
                    </button>
                  </div>

                  {editandoIndex === index ? (
                    <input
                      autoFocus
                      value={textoEdicao}
                      onChange={(e) => setTextoEdicao(e.target.value)}
                      onBlur={() => salvarEdicao(index)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && salvarEdicao(index)
                      }
                      className="flex-1 border-b border-[#1F5C3F] bg-transparent text-sm outline-none"
                    />
                  ) : (
                    <span
                      className="flex-1 cursor-pointer text-sm text-foreground hover:text-[#1F5C3F]"
                      onClick={() => {
                        setEditandoIndex(index);
                        setTextoEdicao(feature);
                      }}
                    >
                      {feature}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => removerFeature(index)}
                    className="px-1 text-sm text-muted hover:text-error"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-sm text-muted">
              Nenhuma feature adicionada ainda.
            </p>
          )}

          {mostrarInputFeature ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={novaFeature}
                onChange={(event) => setNovaFeature(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    adicionarFeature();
                  }
                }}
                placeholder="Ex.: Agenda inteligente"
                className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-[#1F5C3F]"
                autoFocus
              />
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={adicionarFeature}>
                  Adicionar
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setMostrarInputFeature(false);
                    setNovaFeature("");
                  }}
                  className="rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:text-foreground"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMostrarInputFeature(true)}
              className="mt-4 text-sm font-medium text-[#1F5C3F] transition-colors hover:text-[#2558d4]"
            >
              + Adicionar feature
            </button>
          )}
        </section>
      </div>

      <div className={aba === "limites" ? "block" : "hidden"}>
        <section className="rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">
            Limites & recursos
          </h2>
          <p className="mt-1 text-sm text-muted">
            Unidades, domínio e CRM liberados por este plano.
          </p>

          <div className="mt-6 space-y-6">
            <div>
              <label
                htmlFor="maxUnidadesInput"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Máximo de unidades
              </label>
              <input
                id="maxUnidadesInput"
                type="number"
                min={1}
                max={100}
                value={maxUnidades}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (Number.isFinite(n) && n >= 1) {
                    setMaxUnidades(Math.min(100, Math.floor(n)));
                  } else if (e.target.value === "") {
                    setMaxUnidades(1);
                  }
                }}
                className="w-full max-w-xs rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#1F5C3F]"
              />
              {state.fieldErrors?.maxUnidades?.[0] ? (
                <p className="mt-1.5 text-sm text-error">
                  {state.fieldErrors.maxUnidades[0]}
                </p>
              ) : (
                <p className="mt-1.5 text-sm text-muted">
                  Pacotes avulsos de unidades somam por cima deste limite.
                </p>
              )}
            </div>

            <div className="space-y-4 border-t border-border pt-5">
              <SwitchField
                id="temDominioCustom"
                name="temDominioCustom"
                label="Domínio próprio"
                description="Permite configurar domínio customizado no site."
                checked={temDominioCustom}
                onChange={setTemDominioCustom}
              />

              <SwitchField
                id="temCrmWhatsapp"
                name="temCrmWhatsapp"
                label="CRM WhatsApp"
                description="Libera integração de CRM via WhatsApp."
                checked={temCrmWhatsapp}
                onChange={setTemCrmWhatsapp}
              />
            </div>
          </div>
        </section>
      </div>

      <div className={aba === "temas" ? "block" : "hidden"}>
        <section className="rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">
            Temas liberados
          </h2>
          <p className="mt-1 text-sm text-muted">
            Marque os temas que este plano concede. Pacotes avulsos somam por
            cima. A vitrine do tenant só lista o catálogo do nicho da unidade;
            a liberação segue exatamente estas marcações.
          </p>

          {(["padrao", "estetica"] as const).map((catalogo) => (
            <div key={catalogo} className="mt-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                {catalogo === "estetica" ? "Estética" : "Barbearia e petshop"}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TENANT_TEMAS.filter((tema) => tema.catalogo === catalogo).map((tema) => {
                  const checked = temasLiberados.includes(tema.slug);
                  return (
                    <label
                      key={tema.slug}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors",
                        checked
                          ? "border-[#1F5C3F] bg-[#1F5C3F]/5 text-foreground"
                          : "border-border text-muted hover:text-foreground",
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTema(tema.slug)}
                        className="h-4 w-4 accent-[#1F5C3F]"
                      />
                      <span>{tema.nome}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      </div>

      <div className={aba === "paletas" ? "block" : "hidden"}>
        <section className="rounded-2xl border border-border bg-background p-6">
          <h2 className="text-base font-semibold text-foreground">
            Paletas liberadas
          </h2>
          <p className="mt-1 text-sm text-muted">
            Marque as paletas que este plano concede. Pacotes avulsos somam por
            cima.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TENANT_PALETAS.map((paleta) => {
              const checked = paletasLiberadas.includes(paleta.slug);
              return (
                <label
                  key={paleta.slug}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-colors",
                    checked
                      ? "border-[#1F5C3F] bg-[#1F5C3F]/5 text-foreground"
                      : "border-border text-muted hover:text-foreground",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePaleta(paleta.slug)}
                    className="h-4 w-4 accent-[#1F5C3F]"
                  />
                  <span
                    className="h-4 w-4 shrink-0 rounded-full ring-1 ring-border"
                    style={{ backgroundColor: paleta.accent }}
                    aria-hidden
                  />
                  <span>{paleta.nome}</span>
                </label>
              );
            })}
          </div>
        </section>
      </div>

      <div className="flex items-center gap-3 border-t border-border pt-4">
        <Button type="submit" disabled={isPending}>
          {isPending
            ? "Salvando..."
            : mode === "create"
              ? "Criar plano"
              : "Salvar alterações"}
        </Button>
        <Link
          href="/admin/planos"
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:text-accent"
        >
          Cancelar
        </Link>
      </div>
    </form>
  );
}
