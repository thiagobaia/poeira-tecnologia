"use client";

import { resolverDestinoPosLogin } from "@/actions/auth/destino-pos-login";
import { verificarCaptchaAction } from "@/actions/auth/verificar-captcha";
import { CriarContaRapida } from "@/components/auth/criar-conta-rapida";
import { HcaptchaWidget } from "@/components/auth/hcaptcha-widget";
import { PasswordInput } from "@/components/ui/password-input";
import { caminhoInternoSeguro } from "@/lib/redirect-interno";
import { loginSchema } from "@/lib/validations/auth";
import type HCaptcha from "@hcaptcha/react-hcaptcha";
import Image from "next/image";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";
import { toast } from "sonner";
import "./login.css";

type Panel = "login" | "criar" | "recuperar";

/** Gente de verdade dos três segmentos (mesmas fotos das páginas). */
const FOTOS = [
  { nicho: "BARBEARIA", src: "/home/fotos/barbearia.webp" },
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/hero-1.webp" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-1-a.webp" },
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/hero-3.webp" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-2-a.webp" },
  { nicho: null, src: "/publico/fotos/afiliados/dona.webp" },
  // Completam a parede quando há menos segmentos ligados.
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/hero-2.webp" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-3-a.webp" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/entrada-pronto.webp" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/quiz.webp" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/entrada-ajustes.webp" },
  { nicho: "BARBEARIA", src: "/landing/barbearia/fotos/barbeiro.webp" },
  { nicho: "ESTETICA", src: "/home/fotos/estetica.webp" },
  { nicho: "ESTETICA", src: "/landing/estetica/fotos/entrada-manicure.webp" },
  { nicho: "PETSHOP", src: "/home/fotos/petshop.webp" },
  { nicho: "PETSHOP", src: "/landing/petshop/fotos/hero-1-b.webp" },
];

const NEGOCIOS = [
  { nicho: "BARBEARIA", nome: "Barbearia", href: "/sistema-para-barbearia#comecar", foto: "/home/fotos/barbearia.webp" },
  { nicho: "PETSHOP", nome: "Pet shop", href: "/sistema-para-pet-shop#comecar", foto: "/landing/petshop/fotos/hero-1-a.webp" },
  { nicho: "ESTETICA", nome: "Estética e beleza", href: "/sistema-para-estetica#comecar", foto: "/landing/estetica/fotos/hero-2.webp" },
];

type LoginClientProps = {
  diasTrial?: number;
  logo?: string;
  painelInicial?: Panel;
  /** Pra onde voltar depois de entrar ou criar a conta (compra, conta...). */
  destino?: string | null;
  /** Segmentos ligados em Admin > Configurações. */
  segmentos: string[];
};

export default function LoginClient({
  captcha,
  diasTrial = 7,
  logo = "/uploads/plataforma_logo_texto_preto.png",
  painelInicial = "login",
  destino = null,
  segmentos,
}: LoginClientProps & { captcha: string }) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [isRecuperando, setIsRecuperando] = useState(false);
  const [recuperacaoEnviada, setRecuperacaoEnviada] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [panel, setPanel] = useState<Panel>(painelInicial === "criar" ? "login" : painelInicial);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<HCaptcha>(null);

  function goTo(to: Panel) {
    if (to === panel) return;
    setPanel(to);
    setFieldErrors({});
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    const formData = new FormData(event.currentTarget);
    const raw = { email: formData.get("email"), senha: formData.get("senha") };
    const parsed = loginSchema.safeParse(raw);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const [key, messages] of Object.entries(parsed.error.flatten().fieldErrors)) {
        if (messages?.[0]) errors[key] = messages[0];
      }
      setFieldErrors(errors);
      toast.error("Verifique os campos do formulário.");
      return;
    }
    if (!captchaToken) {
      toast.error("Complete a verificação de segurança.");
      return;
    }
    setIsPending(true);
    try {
      const captchaOk = await verificarCaptchaAction(captchaToken);
      captchaRef.current?.resetCaptcha();
      setCaptchaToken(null);
      if (!captchaOk) {
        toast.error("Verificação de segurança falhou");
        return;
      }
      const result = await signIn("credentials", {
        email: parsed.data.email,
        senha: parsed.data.senha,
        redirect: false,
      });
      if (result?.error) { toast.error("E-mail ou senha incorretos."); return; }
      toast.success("Login realizado com sucesso!");
      const redirectParam =
        destino ??
        caminhoInternoSeguro(new URLSearchParams(window.location.search).get("redirect"));
      const proximo = redirectParam
        ? redirectParam
        : await resolverDestinoPosLogin();
      if (/^https?:\/\//.test(proximo)) {
        window.location.assign(proximo);
        return;
      }
      router.push(proximo);
    } catch {
      toast.error("Não foi possível entrar. Tente novamente.");
    } finally {
      setIsPending(false);
    }
  }

  async function handleRecuperar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsRecuperando(true);
    const formData = new FormData(event.currentTarget);
    try {
      const { solicitarRecuperacaoSenha } = await import("@/actions/auth/esqueci-senha");
      const result = await solicitarRecuperacaoSenha({ success: false, message: "" }, formData);
      if (result.success) {
        setRecuperacaoEnviada(true);
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    } catch {
      toast.error("Erro ao enviar. Tente novamente.");
    } finally {
      setIsRecuperando(false);
    }
  }

  return (
    <main className="lg">
      <aside className="lg__fotos" aria-hidden>
        <div className="lg__mosaico">
          {FOTOS.filter((f) => !f.nicho || segmentos.includes(f.nicho)).slice(0, 6).map((f) => (
            <div key={f.src} className="lg__foto">
              <Image src={f.src} alt="" fill sizes="(max-width: 959px) 34vw, 22vw" priority />
            </div>
          ))}
        </div>
        <div className="lg__fotos-texto">
          <p className="lg__eyebrow">Plataforma</p>
          <p className="lg__frase">
            Enquanto você atende, <span>a agenda se enche sozinha.</span>
          </p>
          <ul className="lg__provas">
            <li>{diasTrial} dias grátis</li>
            <li>Sem cartão</li>
            <li>Cancela sem multa</li>
          </ul>
        </div>
      </aside>

      <section className="lg__painel">
        <div className="lg__topo">
          <Link href="/" className="lg__logo" aria-label="Plataforma, voltar para o site">
            <img src={logo} alt="Plataforma" width={779} height={261} />
          </Link>
          <Link href="/" className="lg__voltar">
            ← Voltar para o site
          </Link>
        </div>

        <div className="lg__caixa">
          {panel === "criar" ? (
            <div key="criar" className="lg__entra">
              {destino ? (
                <>
                  <h1 className="lg__titulo">Crie sua conta pra continuar.</h1>
                  <p className="lg__sub">Nome, e-mail e senha. Você volta direto pra onde estava.</p>
                  <CriarContaRapida destino={destino} />
                </>
              ) : (
                <>
                  <h1 className="lg__titulo">Crie sua conta grátis.</h1>
                  <p className="lg__sub">Escolha o seu negócio. O sistema já vem montado para ele.</p>
                  <ul className="lg__negocios">
                    {NEGOCIOS.filter((n) => segmentos.includes(n.nicho)).map((n) => (
                      <li key={n.href}>
                        <Link href={n.href} className="lg__negocio">
                          <span className="lg__negocio-foto">
                            <Image src={n.foto} alt="" fill sizes="96px" />
                          </span>
                          <span>
                            <strong>{n.nome}</strong>
                            <span>{diasTrial} dias grátis, sem cartão</span>
                          </span>
                          <span aria-hidden className="lg__seta">→</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="lg__ou">
                    Quer indicar e ganhar todo mês?{" "}
                    <Link href="/afiliados" className="lg__link">
                      Crie seu link de afiliado
                    </Link>
                  </p>
                  <p className="lg__ou">Ou crie uma conta pra comprar ferramentas e acompanhar pedidos:</p>
                  <CriarContaRapida destino="/ferramentas" textoBotao="Criar minha conta" />
                </>
              )}
            </div>
          ) : panel === "login" ? (
            <div key="login" className="lg__entra">
              <h1 className="lg__titulo">Que bom te ver de novo.</h1>
              <p className="lg__sub">Entre pra ver a agenda e o caixa de hoje.</p>
              <form onSubmit={handleLogin} className="lg__form" noValidate>
                <label className="lg__rotulo">
                  E-mail
                  <input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    placeholder="voce@seunegocio.com"
                    autoComplete="email"
                    required
                    className="lg__campo"
                    aria-invalid={Boolean(fieldErrors.email)}
                  />
                  {fieldErrors.email ? <span className="lg__erro">{fieldErrors.email}</span> : null}
                </label>
                <div className="lg__rotulo">
                  <span className="lg__rotulo-linha">
                    <label htmlFor="senha">Senha</label>
                    <button type="button" className="lg__link" onClick={() => goTo("recuperar")}>
                      Esqueci minha senha
                    </button>
                  </span>
                  <PasswordInput
                    id="senha"
                    name="senha"
                    placeholder="Sua senha"
                    autoComplete="current-password"
                    required
                    className="lg__campo"
                    aria-invalid={Boolean(fieldErrors.senha)}
                  />
                  {fieldErrors.senha ? <span className="lg__erro">{fieldErrors.senha}</span> : null}
                </div>
                <div className="lg__captcha">
                  <HcaptchaWidget
                    chaveSite={captcha}
                    ref={captchaRef}
                    theme="light"
                    onVerify={(token) => setCaptchaToken(token)}
                    onExpire={() => setCaptchaToken(null)}
                  />
                </div>
                <button type="submit" disabled={isPending} className="lg__btn">
                  {isPending ? "Entrando..." : "Entrar"}
                </button>
              </form>

            </div>
          ) : (
            <div key="recuperar" className="lg__entra">
              <button type="button" className="lg__link lg__voltar-login" onClick={() => goTo("login")}>
                ← Voltar ao login
              </button>
              {recuperacaoEnviada ? (
                <>
                  <h1 className="lg__titulo">Confira seu e-mail.</h1>
                  <p className="lg__sub">
                    Se o e-mail tiver conta na Plataforma, o link pra criar uma senha nova chega em
                    alguns minutos. Olhe também o spam.
                  </p>
                  <button
                    type="button"
                    className="lg__btn"
                    onClick={() => {
                      setRecuperacaoEnviada(false);
                      goTo("login");
                    }}
                  >
                    Voltar ao login
                  </button>
                </>
              ) : (
                <>
                  <h1 className="lg__titulo">Esqueceu a senha?</h1>
                  <p className="lg__sub">Digite seu e-mail e a gente manda um link pra criar uma nova.</p>
                  <form onSubmit={handleRecuperar} className="lg__form">
                    <label className="lg__rotulo">
                      E-mail
                      <input
                        name="email"
                        type="email"
                        inputMode="email"
                        placeholder="voce@seunegocio.com"
                        autoComplete="email"
                        required
                        className="lg__campo"
                      />
                    </label>
                    <button type="submit" disabled={isRecuperando} className="lg__btn">
                      {isRecuperando ? "Enviando..." : "Enviar link"}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>

        <p className="lg__seguro">Conexão segura · Seus dados protegidos pela LGPD</p>
      </section>
    </main>
  );
}
