"use client";

import { resolverDestinoPosLogin } from "@/actions/auth/destino-pos-login";
import { cadastrarConta, type CadastroState } from "@/actions/cadastro";
import {
  NichoCadastroCards,
  SubSegmentoPetshopCards,
} from "@/components/forms/nicho-cadastro-cards";
import { SubSegmentoEsteticaCards } from "@/components/forms/sub-segmento-estetica-cards";
import { AceiteTermos } from "@/components/legal/aceite-termos";
import { PasswordInput } from "@/components/ui/password-input";
import { cn } from "@/lib/cn";
import { copyCadastroEstetica } from "@/lib/estetica";
import {
  isNichoSelecionavelNoCadastro,
  nichoExigeSubSegmento,
  NICHO_NOME_EXEMPLO,
  NICHO_SLUG_EXEMPLO,
  type NichoValue,
  type SubSegmentoEsteticaValue,
  type SubSegmentoPetshopValue,
} from "@/lib/nicho";
import type { SiteBrandLogos } from "@/lib/site-config";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { dispararConversaoCadastro } from "@/lib/tracking/conversao";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { WizardAtmosphere } from "@/components/forms/wizard-atmosphere";

const initialState: CadastroState = {
  success: false,
  message: "",
};

const inputClassName =
  "wizard-input w-full rounded-xl px-4 py-4 text-[16px] text-white outline-none placeholder:text-white/40";

function glassCardClass(nicho: NichoValue | null) {
  const base = "wizard-glass-card wizard-glass-card--compact";
  switch (nicho) {
    case "BARBEARIA":
      return cn(base, "wizard-glass-card--barbearia");
    case "ACADEMIA":
      return cn(base, "wizard-glass-card--academia");
    case "PETSHOP":
      return cn(base, "wizard-glass-card--petshop");
    case "ESTETICA":
      return cn(base, "wizard-glass-card--estetica");
    default:
      return base;
  }
}

const primaryBtnClass =
  "wizard-btn-primary min-h-14 w-full rounded-xl bg-[#1F5C3F] px-4 py-4 text-lg font-bold text-white hover:bg-[#2558d4] focus:outline-none focus:ring-2 focus:ring-[rgba(47,106,247,0.40)] disabled:opacity-60";

const NICHO_COPY: Record<
  NichoValue,
  { titulo: string; placeholderNome: string; placeholderSubdominio: string }
> = {
  BARBEARIA: {
    titulo: "Vamos preparar sua barbearia.",
    placeholderNome: NICHO_NOME_EXEMPLO.BARBEARIA,
    placeholderSubdominio: NICHO_SLUG_EXEMPLO.BARBEARIA,
  },
  ACADEMIA: {
    titulo: "Vamos preparar sua academia.",
    placeholderNome: NICHO_NOME_EXEMPLO.ACADEMIA,
    placeholderSubdominio: NICHO_SLUG_EXEMPLO.ACADEMIA,
  },
  PETSHOP: {
    titulo: "Vamos preparar seu pet shop.",
    placeholderNome: NICHO_NOME_EXEMPLO.PETSHOP,
    placeholderSubdominio: NICHO_SLUG_EXEMPLO.PETSHOP,
  },
  ESTETICA: {
    titulo: "Vamos preparar seu estúdio.",
    placeholderNome: NICHO_NOME_EXEMPLO.ESTETICA,
    placeholderSubdominio: NICHO_SLUG_EXEMPLO.ESTETICA,
  },
};

function nicheTintClass(nicho: NichoValue | null) {
  switch (nicho) {
    case "BARBEARIA":
      return "wizard-bg-niche-tint--barbearia";
    case "ACADEMIA":
      return "wizard-bg-niche-tint--academia";
    case "PETSHOP":
      return "wizard-bg-niche-tint--petshop";
    case "ESTETICA":
      return "wizard-bg-niche-tint--estetica";
    default:
      return "";
  }
}

type PlanoSelecionado = {
  id: string;
  nome: string;
  preco: string;
};

type FundosNicho = {
  barbearia: string | null;
  academia: string | null;
  petshop: string | null;
  estetica: string | null;
};

type CadastroWizardProps = {
  plano: PlanoSelecionado | null;
  logos: SiteBrandLogos;
  fundos: FundosNicho;
  codigoAfiliado?: string | null;
  diasTrial?: number;
  nichosDisponiveis?: string[];
  /** Nicho vindo da URL (?nicho=): pula a tela de escolha se estiver aberto. */
  nichoInicial?: NichoValue | null;
  usuarioLogado?: { nome: string; email: string } | null;
};

function isNomeComplete(nome: string) {
  return nome.trim().length >= 2;
}

function isSubdominioComplete(subdominio: string) {
  return (
    subdominio.length >= 3 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(subdominio)
  );
}

function isNomeClienteComplete(nome: string) {
  return nome.trim().length >= 2;
}

function isSenhaComplete(senha: string) {
  return senha.length >= 8;
}

function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function validarPasso2(nome: string, subdominio: string): Record<string, string> {
  const erros: Record<string, string> = {};

  if (nome.trim().length < 2) {
    erros.nome = "Nome deve ter pelo menos 2 caracteres";
  }

  if (subdominio.length < 3) {
    erros.subdominio = "Subdomínio deve ter pelo menos 3 caracteres";
  } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(subdominio)) {
    erros.subdominio = "Use apenas letras minúsculas, números e hífens";
  }

  return erros;
}

function validarPasso3(
  nomeCliente: string,
  email: string,
  senha: string,
  aceitouTermos: boolean,
  contaLogada: boolean,
): Record<string, string> {
  const erros: Record<string, string> = {};

  if (nomeCliente.trim().length < 2) {
    erros.nomeCliente = "Nome deve ter pelo menos 2 caracteres";
  }

  if (!contaLogada) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      erros.email = "E-mail inválido";
    }

    if (senha.length < 8) {
      erros.senha = "Senha deve ter pelo menos 8 caracteres";
    }
  }

  if (!aceitouTermos) {
    erros.aceitouTermos =
      "Aceite os Termos de Uso e a Política de Privacidade.";
  }

  return erros;
}

export function CadastroWizard({
  plano,
  logos,
  fundos,
  codigoAfiliado,
  diasTrial = 7,
  nichosDisponiveis,
  nichoInicial = null,
  usuarioLogado = null,
}: CadastroWizardProps) {
  const router = useRouter();
  const nichoPreSelecionado =
    nichoInicial && isNichoSelecionavelNoCadastro(nichoInicial, nichosDisponiveis)
      ? nichoInicial
      : null;
  const [step, setStep] = useState(() =>
    nichoPreSelecionado
      ? nichoExigeSubSegmento(nichoPreSelecionado)
        ? 2
        : 3
      : 1,
  );
  const [nicho, setNicho] = useState<NichoValue | null>(nichoPreSelecionado);
  const [subSegmento, setSubSegmento] = useState<
    SubSegmentoPetshopValue | SubSegmentoEsteticaValue | null
  >(null);
  const [nome, setNome] = useState("");
  const [subdominio, setSubdominio] = useState("");
  const [subdominioManual, setSubdominioManual] = useState(false);
  const [nomeCliente, setNomeCliente] = useState(usuarioLogado?.nome ?? "");
  const [email, setEmail] = useState(usuarioLogado?.email ?? "");
  const [senha, setSenha] = useState("");
  const [emailVerificado, setEmailVerificado] = useState(Boolean(usuarioLogado));
  const [codigoEnviado, setCodigoEnviado] = useState(false);
  const [codigoInput, setCodigoInput] = useState("");
  const [enviandoCodigo, setEnviandoCodigo] = useState(false);
  const [verificandoCodigo, setVerificandoCodigo] = useState(false);
  const [errosLocais, setErrosLocais] = useState<Record<string, string>>({});

  const [state, formAction, isPending] = useActionState(
    cadastrarConta,
    initialState,
  );
  // Conversão do Ads: uma vez por cadastro, mesmo se o efeito rodar de novo.
  const conversaoDisparada = useRef(false);

  useEffect(() => {
    if (!state.message) {
      return;
    }

    if (state.success) {
      toast.success(
        usuarioLogado ? "Trial ativado! Entrando..." : "Conta criada! Entrando...",
      );
      void (async () => {
        if (!conversaoDisparada.current) {
          conversaoDisparada.current = true;
          await dispararConversaoCadastro();
        }
        if (!usuarioLogado) {
          const result = await signIn("credentials", {
            email,
            senha,
            redirect: false,
          });
          if (!result?.ok) {
            router.push("/login");
            return;
          }
        }
        // Mesmo destino do login: o painel no subdomínio que ele acabou de criar.
        const destino = await resolverDestinoPosLogin().catch(() => "/dashboard");
        if (/^https?:\/\//.test(destino)) {
          window.location.assign(destino);
          return;
        }
        router.refresh();
        router.push(destino);
      })();
      return;
    }

    toast.error(state.message);

    if (state.fieldErrors?.nicho) {
      setStep(1);
    } else if (state.fieldErrors?.subSegmento) {
      setStep(2);
    } else if (state.fieldErrors?.nome || state.fieldErrors?.subdominio) {
      setStep(3);
    }
  }, [state, router, email, senha, usuarioLogado]);

  function selecionarNicho(value: NichoValue) {
    if (!isNichoSelecionavelNoCadastro(value, nichosDisponiveis)) {
      return;
    }
    setNicho(value);
    setSubSegmento(null);
    setErrosLocais({});
    if (nichoExigeSubSegmento(value)) {
      setStep(2);
    } else {
      setStep(3);
    }
  }

  function selecionarSubSegmento(
    value: SubSegmentoPetshopValue | SubSegmentoEsteticaValue,
  ) {
    setSubSegmento(value);
    setErrosLocais({});
    setStep(3);
  }

  function handleNomeChange(value: string) {
    setNome(value);
    if (!subdominioManual) {
      setSubdominio(slugify(value));
    }
  }

  function handleSubdominioChange(value: string) {
    setSubdominioManual(true);
    setSubdominio(value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
  }

  async function enviarCodigo() {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Digite um e-mail válido primeiro.");
      return;
    }
    setEnviandoCodigo(true);
    try {
      const res = await fetch("/api/verificar-email/enviar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erro ao enviar código.");
      } else {
        setCodigoEnviado(true);
        toast.success("Código enviado! Verifique seu e-mail.");
      }
    } catch {
      toast.error("Erro ao enviar código.");
    }
    setEnviandoCodigo(false);
  }

  async function confirmarCodigo() {
    if (!codigoInput || codigoInput.length !== 6) {
      toast.error("Digite o código de 6 dígitos.");
      return;
    }
    setVerificandoCodigo(true);
    try {
      const res = await fetch("/api/verificar-email/confirmar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, codigo: codigoInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Código incorreto.");
      } else {
        setEmailVerificado(true);
        toast.success("E-mail verificado com sucesso!");
      }
    } catch {
      toast.error("Erro ao verificar código.");
    }
    setVerificandoCodigo(false);
  }

  function continuarPasso2() {
    const erros = validarPasso2(nome, subdominio);
    setErrosLocais(erros);
    if (Object.keys(erros).length === 0) {
      setStep(4);
    }
  }

  function voltar() {
    setErrosLocais({});
    if (step === 3 && !nichoExigeSubSegmento(nicho)) {
      setStep(1);
      return;
    }
    setStep((s) => Math.max(1, s - 1));
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (step !== 4) {
      return;
    }

    const aceite = e.currentTarget.elements.namedItem("aceitouTermos");
    const aceitouTermos =
      aceite instanceof HTMLInputElement && aceite.checked;
    const erros = validarPasso3(
      nomeCliente,
      email,
      senha,
      aceitouTermos,
      Boolean(usuarioLogado),
    );
    if (Object.keys(erros).length > 0) {
      e.preventDefault();
      setErrosLocais(erros);
    }
  }

  const fieldError = (field: string) =>
    state.fieldErrors?.[field]?.[0] ?? errosLocais[field];

  const nomesPassos = nichoExigeSubSegmento(nicho)
    ? ["Segmento", "Tipo", "Seu negócio", "Sua conta"]
    : ["Segmento", "Seu negócio", "Sua conta"];
  const visualStep =
    nichoExigeSubSegmento(nicho) ? step : step >= 3 ? step - 1 : step;

  const showNichePhotos = step > 1 && nicho !== null;

  const fundoAtual = showNichePhotos
    ? nicho === "BARBEARIA"
      ? fundos.barbearia
      : nicho === "ACADEMIA"
        ? fundos.academia
        : nicho === "PETSHOP"
          ? fundos.petshop
          : nicho === "ESTETICA"
            ? fundos.estetica
            : null
    : null;

  const [displayedFundo, setDisplayedFundo] = useState<string | null>(null);
  const [exitingFundo, setExitingFundo] = useState<string | null>(null);
  const crossfadeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (fundoAtual === displayedFundo) return;

    if (crossfadeTimer.current) {
      clearTimeout(crossfadeTimer.current);
    }

    if (displayedFundo && fundoAtual) {
      setExitingFundo(displayedFundo);
      crossfadeTimer.current = setTimeout(() => setExitingFundo(null), 1300);
      setDisplayedFundo(fundoAtual);
      return;
    }

    if (displayedFundo && !fundoAtual) {
      setExitingFundo(displayedFundo);
      crossfadeTimer.current = setTimeout(() => {
        setExitingFundo(null);
        setDisplayedFundo(null);
      }, 1200);
      return;
    }

    setDisplayedFundo(fundoAtual);

    return () => {
      if (crossfadeTimer.current) {
        clearTimeout(crossfadeTimer.current);
      }
    };
  }, [fundoAtual, displayedFundo]);

  if (!plano) {
    return (
      <div className="relative flex min-h-screen flex-col overflow-hidden text-white">
        <WizardAtmosphere variant="welcome" />
        <div className="wizard-bg-treatment" />
        <div className="relative z-10 flex flex-1 flex-col">
          <WizardHeader logos={logos} />
          <div className="mx-auto max-w-lg px-6 py-16 text-center">
            <p className="text-[16px] text-[rgba(255,255,255,0.70)]">
              Nenhum plano disponível no momento. Tente novamente mais tarde.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden text-white">
      {exitingFundo && (
        <div
          className="wizard-bg-layer wizard-bg-exit"
          style={{ backgroundImage: `url(${exitingFundo})`, zIndex: 0 }}
        />
      )}
      {displayedFundo && showNichePhotos && (
        <div
          className="wizard-bg-layer wizard-bg-enter wizard-bg-parallax"
          style={{ backgroundImage: `url(${displayedFundo})`, zIndex: 0 }}
        />
      )}
      {displayedFundo && showNichePhotos && (
        <div className={cn("wizard-bg-niche-tint", nicheTintClass(nicho))} />
      )}
      <div
        className={cn(
          "wizard-bg-treatment",
          showNichePhotos && displayedFundo && "wizard-bg-treatment--photo",
        )}
      />
      <WizardAtmosphere variant={showNichePhotos ? "photo" : "welcome"} />
      <div className="relative z-10 flex flex-1 flex-col">
        <WizardHeader logos={logos} />

        <div
          className={cn(
            "mx-auto flex w-full flex-1 flex-col px-6",
            step <= 2
              ? "max-w-2xl py-8 sm:py-10"
              : "wizard-form-panel max-w-[44rem] py-6 sm:py-8",
          )}
        >
          <ProgressIndicator step={visualStep} nomes={nomesPassos} />

          <form
            action={formAction}
            className={cn(step <= 2 ? "mt-10 sm:mt-12" : "mt-6 sm:mt-8")}
            onSubmit={handleFormSubmit}
          >
            <input type="hidden" name="planId" value={plano.id} />
            <input type="hidden" name="nicho" value={nicho ?? ""} />
            <input type="hidden" name="subSegmento" value={subSegmento ?? ""} />
            <input type="hidden" name="nome" value={nome} />
            <input type="hidden" name="subdominio" value={subdominio} />
            <input type="hidden" name="nomeCliente" value={nomeCliente} />

            {step === 1 && (
              <div key="step-1" className="wizard-step-enter">
                <StepNicho
                  nicho={nicho}
                  onSelect={selecionarNicho}
                  error={fieldError("nicho")}
                  nichosDisponiveis={nichosDisponiveis}
                />
              </div>
            )}

            {step === 2 && nicho === "PETSHOP" && (
              <div key="step-2" className="wizard-step-enter">
                <StepSubSegmento
                  value={subSegmento as SubSegmentoPetshopValue | null}
                  onSelect={selecionarSubSegmento}
                  error={fieldError("subSegmento")}
                />
              </div>
            )}

            {step === 2 && nicho === "ESTETICA" && (
              <div key="step-2" className="wizard-step-enter">
                <StepSubSegmentoEstetica
                  value={subSegmento as SubSegmentoEsteticaValue | null}
                  onSelect={selecionarSubSegmento}
                  error={fieldError("subSegmento")}
                />
              </div>
            )}

            {step === 3 && (
              <div key="step-3" className="wizard-step-enter">
                <StepNegocio
                  nicho={nicho}
                  subSegmento={subSegmento}
                  nome={nome}
                  subdominio={subdominio}
                  onNomeChange={handleNomeChange}
                  onSubdominioChange={handleSubdominioChange}
                  onContinuar={continuarPasso2}
                  nomeError={fieldError("nome")}
                  subdominioError={fieldError("subdominio")}
                />
              </div>
            )}

            {step === 4 && (
              <div key="step-4" className="wizard-step-enter">
                <StepConta
                  nicho={nicho}
                  codigoAfiliado={codigoAfiliado}
                  diasTrial={diasTrial}
                nomeCliente={nomeCliente}
                onNomeClienteChange={(value) => {
                  setNomeCliente(value);
                  setErrosLocais((prev) => {
                    const next = { ...prev };
                    delete next.nomeCliente;
                    return next;
                  });
                }}
                email={email}
                senha={senha}
                onEmailChange={(value) => {
                  setEmail(value);
                  setEmailVerificado(false);
                  setCodigoEnviado(false);
                  setCodigoInput("");
                  setErrosLocais((prev) => {
                    const next = { ...prev };
                    delete next.email;
                    return next;
                  });
                }}
                onSenhaChange={(value) => {
                  setSenha(value);
                  setErrosLocais((prev) => {
                    const next = { ...prev };
                    delete next.senha;
                    return next;
                  });
                }}
                emailVerificado={emailVerificado}
                codigoEnviado={codigoEnviado}
                codigoInput={codigoInput}
                enviandoCodigo={enviandoCodigo}
                verificandoCodigo={verificandoCodigo}
                onEnviarCodigo={enviarCodigo}
                onConfirmarCodigo={confirmarCodigo}
                onCodigoChange={setCodigoInput}
                nomeClienteError={fieldError("nomeCliente")}
                emailError={fieldError("email")}
                senhaError={fieldError("senha")}
                aceitouTermosError={fieldError("aceitouTermos")}
                isPending={isPending}
                contaLogada={Boolean(usuarioLogado)}
              />
              </div>
            )}
          </form>

          {step > 1 && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={voltar}
                className="min-h-12 rounded-xl border border-white/25 bg-black/40 px-6 py-3 text-[16px] font-semibold text-white/90 transition-colors duration-300 hover:bg-black/60 hover:text-white"
              >
                ← Voltar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function WizardHeader({ logos }: { logos: SiteBrandLogos }) {
  return (
    <header className="flex items-center justify-between px-6 py-6 sm:px-8">
      <Link href="/" className="flex items-center opacity-90 transition-opacity duration-300 hover:opacity-100">
        {logos.logoTextoBranco ? (
          <img
            src={logos.logoTextoBranco}
            alt="Poeira Tecnologia"
            className="h-7 w-auto sm:h-8"
          />
        ) : (
          <span className="font-display text-xl font-bold text-white">Poeira Tecnologia</span>
        )}
      </Link>
      <p className="text-[16px] text-white/75">
        Já tem conta?{" "}
        <Link
          href="/login"
          className="inline-block py-2 font-semibold text-white underline underline-offset-4 transition-colors duration-300 hover:text-white"
        >
          Entrar
        </Link>
      </p>
    </header>
  );
}

function WizardField({
  id,
  label,
  complete,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  complete: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="wizard-label">
        {label}
      </label>
      <div
        className={cn(
          "wizard-field-wrap",
          complete && !error && "wizard-field-wrap--complete",
        )}
      >
        {children}
        {complete && !error ? (
          <span className="wizard-field-check" aria-hidden>
            ✓
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-[16px] font-medium text-red-300" role="alert">
          {error}
        </p>
      ) : hint ? (
        hint
      ) : null}
    </div>
  );
}

function ProgressIndicator({ step, nomes }: { step: number; nomes: string[] }) {
  const total = nomes.length;
  return (
    <nav aria-label={`Passo ${step} de ${total}: ${nomes[step - 1]}`} className="mx-auto w-fit rounded-2xl bg-black/55 px-5 py-3 backdrop-blur-md">
      <ol className="flex items-center justify-center">
        {nomes.map((nome, i) => {
          const s = i + 1;
          const feito = s < step;
          const atual = s === step;
          return (
            <li key={nome} className="flex items-center">
              {i > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    "h-0.5 w-6 sm:w-12",
                    s <= step ? "bg-[#1F5C3F]" : "bg-white/25",
                  )}
                />
              )}
              <span
                aria-current={atual ? "step" : undefined}
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-lg font-bold tabular-nums",
                  atual && "border-[#1F5C3F] bg-[#1F5C3F] text-white shadow-[0_0_0_4px_rgba(47,106,247,0.25)]",
                  feito && "border-[#1F5C3F] bg-[#0e1016] text-[#8fb0ff]",
                  !atual && !feito && "border-white/35 bg-[#0e1016] text-white/70",
                )}
              >
                {feito ? "✓" : s}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-center text-[17px] font-semibold text-white">
        Passo {step} de {total}: {nomes[step - 1]}
      </p>
    </nav>
  );
}

function StepNicho({
  nicho,
  onSelect,
  error,
  nichosDisponiveis,
}: {
  nicho: NichoValue | null;
  onSelect: (value: NichoValue) => void;
  error?: string;
  nichosDisponiveis?: string[];
}) {
  return (
    <div className="wizard-hero-card px-6 py-8 sm:px-10 sm:py-10">
      <h1 className="font-display text-center text-3xl font-extrabold tracking-tight text-white sm:text-[2.125rem]">
        Qual o segmento do seu negócio?
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-center text-lg leading-relaxed text-white/85">
        Sua operação começa agora.
      </p>
      <div className="mt-8 sm:mt-10">
        <NichoCadastroCards
          value={nicho}
          onSelect={onSelect}
          nichosDisponiveis={nichosDisponiveis}
          variant="dark"
          error={error}
        />
      </div>
    </div>
  );
}

function StepSubSegmento({
  value,
  onSelect,
  error,
}: {
  value: SubSegmentoPetshopValue | null;
  onSelect: (value: SubSegmentoPetshopValue) => void;
  error?: string;
}) {
  return (
    <div className="wizard-hero-card px-6 py-8 sm:px-10 sm:py-10">
      <h1 className="font-display text-center text-3xl font-extrabold tracking-tight text-white sm:text-[2.125rem]">
        Que tipo de negócio pet?
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-center text-lg leading-relaxed text-white/85">
        Isso personaliza a operação da sua unidade.
      </p>
      <div className="mt-8 sm:mt-10">
        <SubSegmentoPetshopCards
          value={value}
          onSelect={onSelect}
          variant="dark"
          error={error}
        />
      </div>
    </div>
  );
}

function StepSubSegmentoEstetica({
  value,
  onSelect,
  error,
}: {
  value: SubSegmentoEsteticaValue | null;
  onSelect: (value: SubSegmentoEsteticaValue) => void;
  error?: string;
}) {
  return (
    <div className="wizard-hero-card px-6 py-8 sm:px-10 sm:py-10">
      <h1 className="font-display text-center text-3xl font-extrabold tracking-tight text-white sm:text-[2.125rem]">
        Que tipo de negócio de estética?
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-center text-lg leading-relaxed text-white/85">
        Isso personaliza a operação da sua unidade.
      </p>
      <div className="mt-8 sm:mt-10">
        <SubSegmentoEsteticaCards
          value={value}
          onSelect={onSelect}
          variant="dark"
          error={error}
        />
      </div>
    </div>
  );
}

function StepNegocio({
  nicho,
  subSegmento,
  nome,
  subdominio,
  onNomeChange,
  onSubdominioChange,
  onContinuar,
  nomeError,
  subdominioError,
}: {
  nicho: NichoValue | null;
  subSegmento?: string | null;
  nome: string;
  subdominio: string;
  onNomeChange: (value: string) => void;
  onSubdominioChange: (value: string) => void;
  onContinuar: () => void;
  nomeError?: string;
  subdominioError?: string;
}) {
  const copy =
    nicho === "ESTETICA"
      ? copyCadastroEstetica(subSegmento)
      : nicho
        ? NICHO_COPY[nicho]
        : null;
  const nomeOk = isNomeComplete(nome) && !nomeError;
  const subdominioOk = isSubdominioComplete(subdominio) && !subdominioError;

  return (
    <div className="wizard-form-stage">
      <div className={glassCardClass(nicho)}>
        <h1 className="font-display text-center text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-[1.75rem]">
          {copy?.titulo ?? "Vamos configurar sua empresa."}
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-center text-[16px] leading-relaxed text-white/80">
          Em menos de dois minutos sua operação estará pronta.
        </p>

        <div className="mt-6 space-y-6">
          <WizardField
            id="nome"
            label="Nome do negócio"
            complete={nomeOk}
            error={nomeError}
          >
            <input
              id="nome"
              type="text"
              value={nome}
              onChange={(e) => onNomeChange(e.target.value)}
              placeholder={copy?.placeholderNome ?? "Nome da sua empresa"}
              autoComplete="organization"
              aria-invalid={nomeError ? true : undefined}
              aria-describedby={nomeError ? "nome-error" : undefined}
              className={inputClassName}
            />
          </WizardField>

          <WizardField
            id="subdominio"
            label="Endereço do seu site"
            complete={subdominioOk}
            error={subdominioError}
            hint={
              !subdominioError ? (
                <p id="subdominio-hint" className="text-[16px] text-white/80">
                  Seu site vai ficar em:{" "}
                  <span className="font-semibold text-white">
                    {subdominio || copy?.placeholderSubdominio || "seu-endereco"}
                    .poeira.tech
                  </span>
                </p>
              ) : undefined
            }
          >
            <input
              id="subdominio"
              type="text"
              value={subdominio}
              onChange={(e) => onSubdominioChange(e.target.value)}
              placeholder={copy?.placeholderSubdominio ?? "sua-empresa"}
              autoComplete="off"
              aria-invalid={subdominioError ? true : undefined}
              aria-describedby={
                subdominioError ? "subdominio-error" : "subdominio-hint"
              }
              className={inputClassName}
            />
          </WizardField>

          <div className="pt-1">
            <button type="button" onClick={onContinuar} className={primaryBtnClass}>
              Próximo →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepConta({
  nicho,
  codigoAfiliado,
  diasTrial,
  nomeCliente,
  onNomeClienteChange,
  email,
  senha,
  onEmailChange,
  onSenhaChange,
  emailVerificado,
  codigoEnviado,
  codigoInput,
  enviandoCodigo,
  verificandoCodigo,
  onEnviarCodigo,
  onConfirmarCodigo,
  onCodigoChange,
  nomeClienteError,
  emailError,
  senhaError,
  aceitouTermosError,
  isPending,
  contaLogada = false,
}: {
  nicho: NichoValue | null;
  codigoAfiliado?: string | null;
  diasTrial: number;
  nomeCliente: string;
  onNomeClienteChange: (value: string) => void;
  email: string;
  senha: string;
  onEmailChange: (value: string) => void;
  onSenhaChange: (value: string) => void;
  emailVerificado: boolean;
  codigoEnviado: boolean;
  codigoInput: string;
  enviandoCodigo: boolean;
  verificandoCodigo: boolean;
  onEnviarCodigo: () => void;
  onConfirmarCodigo: () => void;
  onCodigoChange: (value: string) => void;
  nomeClienteError?: string;
  emailError?: string;
  senhaError?: string;
  aceitouTermosError?: string;
  isPending: boolean;
  contaLogada?: boolean;
}) {
  const nomeOk = isNomeClienteComplete(nomeCliente) && !nomeClienteError;
  const emailOk = (contaLogada || emailVerificado) && !emailError;
  const senhaOk = contaLogada || (isSenhaComplete(senha) && !senhaError);

  const [cupom, setCupom] = useState("");

  return (
    <div className="wizard-form-stage">

      <div className={glassCardClass(nicho)}>
        <div className="wizard-trial-card text-center">
          <div className="wizard-trial-divider mb-3" aria-hidden />
          <p className="font-display text-2xl font-extrabold uppercase leading-none tracking-tight text-white sm:text-[1.75rem]">
            {diasTrial} dias grátis
          </p>
          <div className="mt-2.5 space-y-0.5">
            <p className="text-[16px] text-white/85">Sem cartão.</p>
            <p className="text-[16px] text-white/85">Cancele quando quiser.</p>
          </div>
          <div className="wizard-trial-divider mt-3" aria-hidden />
        </div>

        <div className="mt-6 space-y-6">
          {codigoAfiliado && (
            <input type="hidden" name="codigoAfiliado" value={codigoAfiliado} />
          )}

          <WizardField
            id="nomeCliente"
            label="Seu nome"
            complete={nomeOk}
            error={nomeClienteError}
          >
            <input
              id="nomeCliente"
              type="text"
              value={nomeCliente}
              onChange={(e) => onNomeClienteChange(e.target.value)}
              placeholder="Ex.: João Silva"
              autoComplete="name"
              aria-invalid={nomeClienteError ? true : undefined}
              aria-describedby={
                nomeClienteError ? "nomeCliente-error" : undefined
              }
              className={inputClassName}
            />
          </WizardField>

          {contaLogada ? (
            <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-[16px] text-white/85">
              Entrando com <span className="font-semibold text-white">{email}</span>
            </p>
          ) : (
            <>
          <div className="space-y-2">
            <WizardField
              id="email"
              label="E-mail"
              complete={emailOk}
              error={emailError}
            >
              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => onEmailChange(e.target.value)}
                placeholder="voce@empresa.com"
                autoComplete="email"
                required
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? "email-error" : undefined}
                className={inputClassName}
              />
            </WizardField>

            {!emailVerificado && (
              <div className="space-y-2">
                {!codigoEnviado ? (
                  <button
                    type="button"
                    onClick={onEnviarCodigo}
                    disabled={enviandoCodigo || !email}
                    className="min-h-12 w-full rounded-xl border-2 border-[#1F5C3F] px-4 py-3 text-[16px] font-semibold text-[#8fb0ff] transition hover:bg-[#1F5C3F]/10 disabled:opacity-60"
                  >
                    {enviandoCodigo ? "Enviando código..." : "Enviar código para meu e-mail"}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <label
                      htmlFor="codigo-verificacao"
                      className="wizard-label"
                    >
                      Código de verificação
                    </label>
                    <p className="text-[16px] text-white/80">
                      Enviamos 6 números para <span className="font-semibold text-white">{email}</span>.
                      Olhe também a caixa de spam.
                    </p>
                    <div className="flex gap-2">
                      <input
                        id="codigo-verificacao"
                        type="text"
                        maxLength={6}
                        value={codigoInput}
                        onChange={(e) =>
                          onCodigoChange(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="000000"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        className={
                          inputClassName +
                          " text-center font-mono text-lg tracking-[0.5em]"
                        }
                      />
                      <button
                        type="button"
                        onClick={onConfirmarCodigo}
                        disabled={
                          verificandoCodigo || codigoInput.length !== 6
                        }
                        className="min-h-12 shrink-0 rounded-xl bg-[#1F5C3F] px-5 py-3 text-[16px] font-semibold text-white disabled:opacity-60"
                      >
                        {verificandoCodigo ? "..." : "Confirmar"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={onEnviarCodigo}
                      className="min-h-11 rounded px-2 py-2 text-[16px] text-white/75 underline underline-offset-4 hover:text-white"
                    >
                      Reenviar código
                    </button>
                  </div>
                )}
              </div>
            )}

            {emailVerificado && (
              <p className="text-[16px] font-semibold text-emerald-400">
                ✓ E-mail verificado
              </p>
            )}
          </div>

          <WizardField
            id="senha"
            label="Senha"
            complete={senhaOk}
            error={senhaError}
          >
            <PasswordInput
              id="senha"
              name="senha"
              value={senha}
              onChange={(e) => onSenhaChange(e.target.value)}
              placeholder="Mínimo de 8 caracteres"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={senhaError ? true : undefined}
              aria-describedby={senhaError ? "senha-error" : undefined}
              className={inputClassName}
            />
          </WizardField>
            </>
          )}

          <div>
            <label
              htmlFor="cupomUsado"
              className="wizard-label mb-2 block"
            >
              Cupom de desconto (opcional)
            </label>
            <input
              id="cupomUsado"
              name="cupomUsado"
              type="text"
              value={cupom}
              onChange={(e) => setCupom(e.target.value)}
              placeholder="Ex.: BARBEIRO5"
              className={inputClassName}
              style={{ textTransform: "uppercase" }}
            />
          </div>

          <AceiteTermos error={aceitouTermosError} variant="dark" />

          <div className="pt-1">
            <button
              type="submit"
              disabled={
                isPending ||
                (!contaLogada && !emailVerificado)
              }
              className={primaryBtnClass}
            >
              {isPending
                ? "Criando sua conta..."
                : contaLogada
                  ? "Ativar meu teste grátis"
                  : "Criar minha conta"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
