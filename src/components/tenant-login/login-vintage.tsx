"use client";

import {
  ForgotPasswordFormArea,
  ForgotPasswordLink,
  ForgotPasswordProvider,
} from "@/components/tenant-login/forgot-password-link";
import { LoginHeroPanel } from "@/components/tenant-login/login-hero-panel";
import { OrnamentDivider } from "@/components/tenant-login/ornament-divider";
import { TenantAppDownloadCta } from "@/components/tenant-login/tenant-app-download-cta";
import { getVintageLoginVars } from "@/components/tenant-login/tenant-login-theme-vars";
import { useTenantLogin } from "@/components/tenant-login/use-tenant-login";
import { PasswordInput } from "@/components/ui/password-input";
import localFont from "next/font/local";
import styles from "./login-vintage.module.css";
import splitStyles from "./login-split.module.css";

const dmSerifDisplay = localFont({
  src: [
    { path: "../../../public/fonts/dm-serif-display/400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
});

const courierPrime = localFont({
  src: [
    { path: "../../../public/fonts/courier-prime/400-normal.woff2", weight: "400", style: "normal" },
  ],
  display: "swap",
});

const lora = localFont({
  src: [
    { path: "../../../public/fonts/lora/400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../../public/fonts/lora/400-italic.woff2", weight: "400", style: "italic" },
  ],
  display: "swap",
});

type LoginVintageProps = {
  tenantSlug: string;
  nome: string;
  logo: string | null;
  coverPhoto: string | null;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  paletaSlug: string;
};

export function LoginVintage({
  tenantSlug,
  nome,
  logo,
  coverPhoto,
  efeitoFotoViva,
  efeitoFotoVivaAtivo,
  paletaSlug,
}: LoginVintageProps) {
  const { formAction, isPending, fieldErrors } = useTenantLogin(tenantSlug);
  const themeVars = getVintageLoginVars(paletaSlug);

  return (
    <div className={splitStyles.page} style={themeVars}>
      <LoginHeroPanel
        tema="vintage"
        nome={nome}
        logo={logo}
        coverPhoto={coverPhoto}
        efeitoFotoViva={efeitoFotoViva}
        efeitoFotoVivaAtivo={efeitoFotoVivaAtivo}
        nameClassName={dmSerifDisplay.className}
      />

      <div className={`${splitStyles.formSide} ${styles.formSide}`}>
        <ForgotPasswordProvider>
          <div className={splitStyles.formInner}>
            <ForgotPasswordFormArea
              tenantSlug={tenantSlug}
              nome={nome}
              styles={styles}
              titleClassName={dmSerifDisplay.className}
              subtitleClassName={courierPrime.className}
              labelClassName={courierPrime.className}
              inputClassName={lora.className}
              buttonClassName={courierPrime.className}
              linkClassName={`${lora.className} ${styles.forgotLink}`}
              loginHeader={
                <>
                  <a
                    href="/"
                    className={`${courierPrime.className} ${styles.homeLink}`}
                  >
                    ← Página inicial
                  </a>
                  <h1 className={`${dmSerifDisplay.className} ${styles.title}`}>
                    Acesso exclusivo
                  </h1>
                  <p className={`${courierPrime.className} ${styles.subtitle}`}>
                    {nome}
                  </p>
                  <OrnamentDivider />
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
                      className={`${lora.className} ${styles.input}`}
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
                      className={`${lora.className} ${styles.input}`}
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
                    className={`${lora.className} ${styles.forgotLink}`}
                  />
                </form>
              }
            />

            <TenantAppDownloadCta
              variant="vintage"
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
