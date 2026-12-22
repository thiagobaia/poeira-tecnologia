import { chave } from "@/lib/chaves";

const HCAPTCHA_VERIFY_URL = "https://hcaptcha.com/siteverify";

export async function verificarHcaptcha(token: string | null | undefined): Promise<boolean> {
  // Em dev (localhost responde 400) e sem as duas chaves coladas, o captcha fica
  // desligado; o widget também não aparece (ver HcaptchaWidget).
  const site = chave("NEXT_PUBLIC_HCAPTCHA_SITE_KEY");
  const segredo = chave("HCAPTCHA_SECRET_KEY");
  if (process.env.NODE_ENV === "development" || !site || !segredo) return true;

  if (!token) return false;

  try {
    const params = new URLSearchParams({ secret: segredo, response: token });
    const res = await fetch(HCAPTCHA_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
