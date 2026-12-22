"use client";

import {
  ForgotPasswordFormArea,
  ForgotPasswordLink,
  ForgotPasswordProvider,
} from "@/components/tenant-login/forgot-password-link";
import { LoginHeroPanel } from "@/components/tenant-login/login-hero-panel";
import { TenantAppDownloadCta } from "@/components/tenant-login/tenant-app-download-cta";
import { getPremiumLoginVars } from "@/components/tenant-login/tenant-login-theme-vars";
import { useTenantLogin } from "@/components/tenant-login/use-tenant-login";
import { PasswordInput } from "@/components/ui/password-input";
import localFont from "next/font/local";
import styles from "./login-premium.module.css";
import splitStyles from "./login-split.module.css";

const cormorant = localFont({
  src: [
    { path: "../../../public/fonts/cormorant-garamond/300-normal.woff2", weight: "300", style: "normal" },
    { path: "../../../public/fonts/cormorant-garamond/400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
});

const courierPrime = localFont({
  src: [
    { path: "../../../public/fonts/courier-prime/400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
});

type LoginPremiumProps = {
  tenantSlug: string;
  nome: string;
  logo: string | null;
  coverPhoto: string | null;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  paletaSlug: string;
};

export function LoginPremium({
  tenantSlug,
  nome,
  logo,
  coverPhoto,
  efeitoFotoViva,
  efeitoFotoVivaAtivo,
  paletaSlug,
}: LoginPremiumProps) {
  const { formAction, isPending, fieldErrors } = useTenantLogin(tenantSlug);
  const themeVars = getPremiumLoginVars(paletaSlug);

  return (
    <div className={splitStyles.page} style={themeVars}>
      <LoginHeroPanel
        tema="premium"
        nome={nome}
        logo={logo}
        coverPhoto={coverPhoto}
        efeitoFotoViva={efeitoFotoViva}
        efeitoFotoVivaAtivo={efeitoFotoVivaAtivo}
        nameClassName={cormorant.className}
      />

      <div className={`${splitStyles.formSide} ${styles.formSide}`}>
        <ForgotPasswordProvider>
          <div className={splitStyles.formInner}>
            <ForgotPasswordFormArea
              tenantSlug={tenantSlug}
              nome={nome}
              styles={styles}
              titleClassName={cormorant.className}
              subtitleClassName={courierPrime.className}
              labelClassName={courierPrime.className}
              inputClassName={cormorant.className}
              buttonClassName={courierPrime.className}
              linkClassName={`${courierPrime.className} ${styles.forgotLink}`}
              loginHeader={
                <>
                  <a
                    href="/"
                    className={`${courierPrime.className} ${styles.homeLink}`}
                  >
                    ← Página inicial
                  </a>
                  <h1 className={`${cormorant.className} ${styles.title}`}>
                    Bem-vindo de volta
                  </h1>
                  <p className={`${courierPrime.className} ${styles.subtitle}`}>
                    {nome}
                  </p>
                  <div className={styles.decorLine} aria-hidden />
                </>
              }
              loginForm={
                <form action={formAction} className={styles.form}>
                  <div className={styles.field}>
                    <label
                      htmlFor="email"
                      className={`${courierPrime.className} ${styles.label}`}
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
                      className={`${cormorant.className} ${styles.input}`}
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
                      className={`${courierPrime.className} ${styles.label}`}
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
                      className={`${cormorant.className} ${styles.input}`}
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
                    className={`${courierPrime.className} ${styles.button}`}
                  >
                    {isPending ? "Entrando..." : "Entrar"}
                  </button>

                  <ForgotPasswordLink
                    className={`${courierPrime.className} ${styles.forgotLink}`}
                  />
                </form>
              }
            />

            <TenantAppDownloadCta
              variant="premium"
              className={styles.appCta}
              linkClassName={`${courierPrime.className} ${styles.appLink}`}
              qrClassName={`${courierPrime.className} ${styles.appQr}`}
            />
          </div>
        </ForgotPasswordProvider>

        <p
          className={`${courierPrime.className} ${splitStyles.poweredBy} ${styles.poweredBy}`}
        >
          Powered by Poeira Tecnologia
        </p>
      </div>
    </div>
  );
}
