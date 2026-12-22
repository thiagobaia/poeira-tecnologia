"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/ui/password-input";

type Etapa = "login" | "email" | "codigo" | "nova-senha" | "sucesso";

type ForgotPasswordStyles = {
  title?: string;
  subtitle?: string;
  label?: string;
  input?: string;
  button?: string;
  link?: string;
  field?: string;
  fieldError?: string;
  codigoInput?: string;
  successIcon?: string;
  form?: string;
};

type ForgotPasswordContextValue = {
  etapa: Etapa;
  setEtapa: (etapa: Etapa) => void;
  startRecovery: () => void;
};

const ForgotPasswordContext = createContext<ForgotPasswordContextValue | null>(
  null,
);

export function ForgotPasswordProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [etapa, setEtapa] = useState<Etapa>("login");

  const startRecovery = useCallback(() => {
    setEtapa("email");
  }, []);

  const value = useMemo(
    () => ({ etapa, setEtapa, startRecovery }),
    [etapa, startRecovery],
  );

  return (
    <ForgotPasswordContext.Provider value={value}>
      {children}
    </ForgotPasswordContext.Provider>
  );
}

function useForgotPasswordContext() {
  const ctx = useContext(ForgotPasswordContext);
  if (!ctx) {
    throw new Error(
      "Componentes de recuperação devem estar dentro de ForgotPasswordProvider",
    );
  }
  return ctx;
}

type ForgotPasswordLinkProps = {
  className?: string;
  children?: ReactNode;
};

export function ForgotPasswordLink({
  className = "",
  children = "Esqueci minha senha",
}: ForgotPasswordLinkProps) {
  const { startRecovery } = useForgotPasswordContext();

  return (
    <button type="button" className={className} onClick={startRecovery}>
      {children}
    </button>
  );
}

type ForgotPasswordFormAreaProps = {
  tenantSlug: string;
  nome: string;
  loginHeader: ReactNode;
  loginForm: ReactNode;
  styles: ForgotPasswordStyles;
  titleClassName?: string;
  subtitleClassName?: string;
  labelClassName?: string;
  inputClassName?: string;
  buttonClassName?: string;
  linkClassName?: string;
};

export function ForgotPasswordFormArea({
  tenantSlug,
  nome,
  loginHeader,
  loginForm,
  styles,
  titleClassName = "",
  subtitleClassName = "",
  labelClassName = "",
  inputClassName = "",
  buttonClassName = "",
  linkClassName = "",
}: ForgotPasswordFormAreaProps) {
  const { etapa, setEtapa } = useForgotPasswordContext();

  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);

  const handleVoltarLogin = useCallback(() => {
    setEmail("");
    setCodigo("");
    setNovaSenha("");
    setConfirmarSenha("");
    setToken("");
    setLoading(false);
    setEtapa("login");
  }, [setEtapa]);

  async function solicitarReset(targetEmail?: string) {
    const emailAlvo = (targetEmail ?? email).trim().toLowerCase();

    if (!emailAlvo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAlvo)) {
      toast.error("Informe um e-mail válido.");
      return false;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/tenant/auth/solicitar-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailAlvo, tenantSlug }),
      });

      if (!res.ok) {
        toast.error("Erro ao enviar código. Tente novamente.");
        return false;
      }

      setEmail(emailAlvo);
      toast.success("Se o e-mail estiver cadastrado, você receberá um código.");
      setEtapa("codigo");
      return true;
    } catch {
      toast.error("Erro ao enviar código. Tente novamente.");
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function handleEnviarCodigo(e: FormEvent) {
    e.preventDefault();
    await solicitarReset();
  }

  async function handleVerificarCodigo(e: FormEvent) {
    e.preventDefault();

    const codigoLimpo = codigo.replace(/\D/g, "");
    if (codigoLimpo.length !== 6) {
      toast.error("Informe o código de 6 dígitos.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/tenant/auth/verificar-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, codigo: codigoLimpo }),
      });

      const data = await res.json();

      if (!data.ok || !data.token) {
        toast.error(data.erro ?? "Código inválido ou expirado.");
        return;
      }

      setToken(data.token);
      setEtapa("nova-senha");
    } catch {
      toast.error("Erro ao verificar código. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSalvarSenha(e: FormEvent) {
    e.preventDefault();

    if (novaSenha.length < 8) {
      toast.error("A senha deve ter no mínimo 8 caracteres.");
      return;
    }

    if (novaSenha !== confirmarSenha) {
      toast.error("As senhas não conferem.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/tenant/auth/nova-senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, novaSenha }),
      });

      const data = await res.json();

      if (!data.ok) {
        toast.error(data.erro ?? "Erro ao salvar senha.");
        return;
      }

      setEtapa("sucesso");
    } catch {
      toast.error("Erro ao salvar senha. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  if (etapa === "login") {
    return (
      <>
        {loginHeader}
        {loginForm}
      </>
    );
  }

  const backLinkClass = linkClassName || styles.link || "";

  if (etapa === "email") {
    return (
      <>
        <h1 className={`${titleClassName} ${styles.title ?? ""}`.trim()}>
          Recuperar senha
        </h1>
        <p className={`${subtitleClassName} ${styles.subtitle ?? ""}`.trim()}>
          Digite o e-mail da sua conta
        </p>

        <form
          onSubmit={handleEnviarCodigo}
          className={styles.form}
          noValidate
        >
          <div className={styles.field}>
            <label
              htmlFor="reset-email"
              className={`${labelClassName} ${styles.label ?? ""}`.trim()}
            >
              E-mail
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@empresa.com"
              className={`${inputClassName} ${styles.input ?? ""}`.trim()}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${buttonClassName} ${styles.button ?? ""}`.trim()}
          >
            {loading ? "Enviando..." : "Enviar código"}
          </button>

          <button
            type="button"
            className={backLinkClass}
            onClick={handleVoltarLogin}
          >
            ← Voltar ao login
          </button>
        </form>
      </>
    );
  }

  if (etapa === "codigo") {
    return (
      <>
        <h1 className={`${titleClassName} ${styles.title ?? ""}`.trim()}>
          Verifique seu e-mail
        </h1>
        <p className={`${subtitleClassName} ${styles.subtitle ?? ""}`.trim()}>
          Enviamos um código de 6 dígitos para {email}
        </p>

        <form
          onSubmit={handleVerificarCodigo}
          className={styles.form}
          noValidate
        >
          <div className={styles.field}>
            <label
              htmlFor="reset-codigo"
              className={`${labelClassName} ${styles.label ?? ""}`.trim()}
            >
              Código
            </label>
            <input
              id="reset-codigo"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={codigo}
              onChange={(e) =>
                setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              className={`${inputClassName} ${styles.input ?? ""} ${styles.codigoInput ?? ""}`.trim()}
              style={{
                textAlign: "center",
                fontSize: "28px",
                letterSpacing: "0.3em",
                fontWeight: 700,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${buttonClassName} ${styles.button ?? ""}`.trim()}
          >
            {loading ? "Verificando..." : "Verificar código"}
          </button>

          <button
            type="button"
            className={backLinkClass}
            disabled={loading}
            onClick={() => void solicitarReset()}
          >
            Reenviar código
          </button>

          <button
            type="button"
            className={backLinkClass}
            onClick={() => setEtapa("email")}
          >
            ← Voltar
          </button>
        </form>
      </>
    );
  }

  if (etapa === "nova-senha") {
    return (
      <>
        <h1 className={`${titleClassName} ${styles.title ?? ""}`.trim()}>
          Criar nova senha
        </h1>
        <p className={`${subtitleClassName} ${styles.subtitle ?? ""}`.trim()}>
          {nome}
        </p>

        <form
          onSubmit={handleSalvarSenha}
          className={styles.form}
          noValidate
        >
          <div className={styles.field}>
            <label
              htmlFor="nova-senha"
              className={`${labelClassName} ${styles.label ?? ""}`.trim()}
            >
              Nova senha
            </label>
            <PasswordInput
              id="nova-senha"
              autoComplete="new-password"
              required
              minLength={8}
              value={novaSenha}
              onChange={(e) => setNovaSenha(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className={`${inputClassName} ${styles.input ?? ""}`.trim()}
            />
          </div>

          <div className={styles.field}>
            <label
              htmlFor="confirmar-senha"
              className={`${labelClassName} ${styles.label ?? ""}`.trim()}
            >
              Confirmar senha
            </label>
            <PasswordInput
              id="confirmar-senha"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmarSenha}
              onChange={(e) => setConfirmarSenha(e.target.value)}
              placeholder="Repita a senha"
              className={`${inputClassName} ${styles.input ?? ""}`.trim()}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`${buttonClassName} ${styles.button ?? ""}`.trim()}
          >
            {loading ? "Salvando..." : "Salvar senha"}
          </button>
        </form>
      </>
    );
  }

  return (
    <div style={{ textAlign: "center" }}>
      <div
        className={styles.successIcon}
        style={{
          width: 56,
          height: 56,
          margin: "0 auto 20px",
          borderRadius: "50%",
          background: "#dcfce7",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 28,
          color: "#16a34a",
        }}
        aria-hidden
      >
        ✓
      </div>
      <h1 className={`${titleClassName} ${styles.title ?? ""}`.trim()}>
        Senha alterada com sucesso!
      </h1>
      <button
        type="button"
        className={`${buttonClassName} ${styles.button ?? ""}`.trim()}
        style={{ marginTop: 24 }}
        onClick={handleVoltarLogin}
      >
        Ir para o login
      </button>
    </div>
  );
}
