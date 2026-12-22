"use client";

import HCaptcha from "@hcaptcha/react-hcaptcha";
import { forwardRef, useEffect, useRef } from "react";

/**
 * Token falso emitido em dev. Os formulários só liberam o submit quando têm um
 * token, então sem isso o login/cadastro ficaria travado em desenvolvimento.
 * O `verificarHcaptcha` do servidor também pula a validação em dev.
 */
export const HCAPTCHA_DEV_TOKEN = "dev-sem-captcha";

export const HcaptchaWidget = forwardRef<
  HCaptcha,
  {
    /** Vem da página: ligou em Admin > Conexões, aparece na próxima visita. Sem ela, o login entra sem captcha. */
    chaveSite: string;
    onVerify: (token: string) => void;
    onExpire?: () => void;
    theme?: "light" | "dark";
  }
>(function HcaptchaWidget({ chaveSite, onVerify, onExpire, theme }, ref) {
  // Em dev o hCaptcha não funciona (localhost responde 400).
  const desligado = process.env.NODE_ENV === "development" || !chaveSite;
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  useEffect(() => {
    if (!desligado) return;
    onVerifyRef.current(HCAPTCHA_DEV_TOKEN);
  }, [desligado]);

  if (desligado) return null;

  return (
    <HCaptcha
      ref={ref}
      sitekey={chaveSite}
      onVerify={onVerify}
      onExpire={() => onExpire?.()}
      theme={theme}
    />
  );
});
