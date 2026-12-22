"use client";

import {
  ForgotPasswordFormArea,
  ForgotPasswordLink,
  ForgotPasswordProvider,
} from "@/components/tenant-login/forgot-password-link";
import { LoginHeroPanel } from "@/components/tenant-login/login-hero-panel";
import { TenantAppDownloadCta } from "@/components/tenant-login/tenant-app-download-cta";
import { getClassicoLoginVars } from "@/components/tenant-login/tenant-login-theme-vars";
import { useTenantLogin } from "@/components/tenant-login/use-tenant-login";
import { PasswordInput } from "@/components/ui/password-input";
import localFont from "next/font/local";
import styles from "./login-classico.module.css";
import splitStyles from "./login-split.module.css";

const inter = localFont({
  src: [
    { path: "../../../public/fonts/inter/400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../../public/fonts/inter/600-normal.woff2", weight: "600", style: "normal" },
  ],
  display: "swap",
});

const playfair = localFont({
  src: [
    { path: "../../../public/fonts/playfair-display/700-normal.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
});

type LoginClassicoProps = {
  tenantSlug: string;
  nome: string;
  logo: string | null;
  coverPhoto: string | null;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  paletaSlug: string;
};

export function LoginClassico({
  tenantSlug,
  nome,
  logo,
  coverPhoto,
  efeitoFotoViva,
  efeitoFotoVivaAtivo,
  paletaSlug,
}: LoginClassicoProps) {
  const { formAction, isPending, fieldErrors } = useTenantLogin(tenantSlug);
  const themeVars = getClassicoLoginVars(paletaSlug);

  return (
    <div className={splitStyles.page} style={themeVars}>
      <LoginHeroPanel
        tema="classico"
        nome={nome}
        logo={logo}
        coverPhoto={coverPhoto}
        efeitoFotoViva={efeitoFotoViva}
        efeitoFotoVivaAtivo={efeitoFotoVivaAtivo}
        nameClassName={playfair.className}
      />

      <div className={`${splitStyles.formSide} ${styles.formSide}`}>
        <ForgotPasswordProvider>
          <div className={splitStyles.formInner}>
            <ForgotPasswordFormArea
              tenantSlug={tenantSlug}
              nome={nome}
              styles={styles}
              titleClassName={inter.className}
              subtitleClassName={inter.className}
              labelClassName={inter.className}
              inputClassName={inter.className}
              buttonClassName={inter.className}
              linkClassName={`${inter.className} ${styles.forgotLink}`}
              loginHeader={
                <>
                  <a
                    href="/"
                    className={`${inter.className} ${styles.homeLink}`}
                  >
                    ← Página inicial
                  </a>
                  <h1 className={`${inter.className} ${styles.title}`}>
                    Bem-vindo de volta
                  </h1>
                  <p className={`${inter.className} ${styles.subtitle}`}>
                    {nome}
                  </p>
                </>
              }
              loginForm={
                <form action={formAction} className={styles.form}>
                  <div className={styles.field}>
                    <label
                      htmlFor="email"
                      className={`${inter.className} ${styles.label}`}
                    >
                      E-mail
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="voce@empresa.com"
                      aria-invalid={fieldErrors.email ? true : undefined}
                      className={`${inter.className} ${styles.input}`}
                    />
                    {fieldErrors.email?.[0] ? (
                      <p className={styles.fieldError}>
                        {fieldErrors.email[0]}
                      </p>
                    ) : null}
                  </div>

                  <div className={styles.field}>
                    <label
                      htmlFor="senha"
                      className={`${inter.className} ${styles.label}`}
                    >
                      Senha
                    </label>
                    <PasswordInput
                      id="senha"
                      name="senha"
                      autoComplete="current-password"
                      required
                      placeholder="Sua senha"
                      aria-invalid={fieldErrors.senha ? true : undefined}
                      className={`${inter.className} ${styles.input}`}
                    />
                    {fieldErrors.senha?.[0] ? (
                      <p className={styles.fieldError}>
                        {fieldErrors.senha[0]}
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="submit"
                    disabled={isPending}
                    className={`${inter.className} ${styles.button}`}
                  >
                    {isPending ? "Entrando..." : "Entrar"}
                  </button>

                  <ForgotPasswordLink
                    className={`${inter.className} ${styles.forgotLink}`}
                  />
                </form>
              }
            />

            <TenantAppDownloadCta
              variant="classico"
              className={styles.appCta}
              linkClassName={`${inter.className} ${styles.appLink}`}
              qrClassName={`${inter.className} ${styles.appQr}`}
            />
          </div>
        </ForgotPasswordProvider>

        <p
          className={`${inter.className} ${splitStyles.poweredBy} ${styles.poweredBy}`}
        >
          Powered by Poeira Tecnologia
        </p>
      </div>
    </div>
  );
}
