"use client";

import { archivo } from "@/components/tenant-public/temas/classico-fonte";
import {
  ForgotPasswordFormArea,
  ForgotPasswordLink,
  ForgotPasswordProvider,
} from "@/components/tenant-login/forgot-password-link";
import { useTenantLogin } from "@/components/tenant-login/use-tenant-login";
import { PasswordInput } from "@/components/ui/password-input";
import { getClassicoCssVars } from "@/lib/tenant-site-themes";
import Image from "next/image";
import Link from "next/link";
import styles from "./login-navalha.module.css";

type LoginNavalhaProps = {
  tenantSlug: string;
  nome: string;
  coverPhoto: string | null;
  paletaClassico?: string | null;
  corAccent?: string | null;
  baseClara?: boolean;
};

/** Login do tema Clássico ("Navalha"): mesma identidade da página pública. */
export function LoginNavalha({
  tenantSlug,
  nome,
  coverPhoto,
  paletaClassico,
  corAccent,
  baseClara = false,
}: LoginNavalhaProps) {
  const { formAction, isPending, fieldErrors } = useTenantLogin(tenantSlug);
  const n = nome.trim().length;
  const tamanho = n <= 14 ? styles.nomeG : n <= 24 ? styles.nomeM : styles.nomeP;

  return (
    <div
      className={`${archivo.className} ${styles.pagina}`}
      style={getClassicoCssVars(paletaClassico, corAccent, baseClara)}
      data-tema-store="classico"
    >
      <section className={styles.lado} data-foto={coverPhoto ? "sim" : "nao"}>
        {coverPhoto ? (
          <>
            <Image src={coverPhoto} alt="" fill priority sizes="(min-width: 1024px) 55vw, 100vw" className={styles.foto} />
            <span className={styles.gradiente} aria-hidden />
          </>
        ) : null}
        <Link href="/" className={styles.voltar}>
          ← Voltar ao site
        </Link>
        <p className={`${styles.nome} ${tamanho}`}>{nome}</p>
      </section>

      <main className={styles.formLado}>
        <ForgotPasswordProvider>
          <div className={styles.formInner}>
            <ForgotPasswordFormArea
              tenantSlug={tenantSlug}
              nome={nome}
              styles={styles}
              linkClassName={styles.link}
              loginHeader={
                <>
                  <h1 className={styles.title}>Entrar</h1>
                  <p className={styles.subtitle}>Clientes e equipe de {nome}</p>
                </>
              }
              loginForm={
                <form action={formAction} className={styles.form}>
                  <div className={styles.field}>
                    <label htmlFor="email" className={styles.label}>
                      E-mail
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="voce@email.com"
                      aria-invalid={fieldErrors.email ? true : undefined}
                      className={styles.input}
                    />
                    {fieldErrors.email?.[0] ? <p className={styles.fieldError}>{fieldErrors.email[0]}</p> : null}
                  </div>

                  <div className={`${styles.field} ${styles.senha}`}>
                    <label htmlFor="senha" className={styles.label}>
                      Senha
                    </label>
                    <PasswordInput
                      id="senha"
                      name="senha"
                      autoComplete="current-password"
                      required
                      placeholder="Sua senha"
                      aria-invalid={fieldErrors.senha ? true : undefined}
                      className={styles.input}
                    />
                    {fieldErrors.senha?.[0] ? <p className={styles.fieldError}>{fieldErrors.senha[0]}</p> : null}
                  </div>

                  <button type="submit" disabled={isPending} className={styles.button}>
                    {isPending ? "Entrando…" : "Entrar →"}
                  </button>

                  <ForgotPasswordLink className={styles.link} />
                </form>
              }
            />
          </div>
        </ForgotPasswordProvider>

        <a href="https://poeira.tech" className={styles.plataforma}>
          Feito com Poeira Tecnologia
        </a>
      </main>
    </div>
  );
}
