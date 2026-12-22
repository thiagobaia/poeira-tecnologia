"use server";

import { verificarHcaptcha } from "@/lib/hcaptcha";

export async function verificarCaptchaAction(token: string | null): Promise<boolean> {
  return verificarHcaptcha(token);
}
