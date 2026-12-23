import { getPlatformConfig } from "@/lib/platform-config";
import { caminhoInternoSeguro } from "@/lib/redirect-interno";
import { segmentosLigados } from "@/lib/segmentos";
import { getSiteBrandLogos } from "@/lib/site-config";
import { chave } from "@/lib/chaves";
import type { Metadata } from "next";
import LoginClient from "./login-client";

export const metadata: Metadata = {
  title: "Entrar | Poeira Tecnologia",
  description: "Entre na sua conta Poeira Tecnologia: a agenda, os clientes e o financeiro do seu negócio.",
  alternates: { canonical: "/login" },
};

type Props = { searchParams: Promise<{ modo?: string; redirect?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const [{ diasTrial }, logos, { modo, redirect }] = await Promise.all([
    getPlatformConfig(),
    getSiteBrandLogos(),
    searchParams,
  ]);
  return (
    <LoginClient
      captcha={chave("NEXT_PUBLIC_HCAPTCHA_SITE_KEY")}
      segmentos={(await segmentosLigados()).map((s) => s.nicho)}
      diasTrial={diasTrial}
      logo={logos.logoTextoPreto}
      painelInicial={modo === "criar" ? "criar" : "login"}
      destino={caminhoInternoSeguro(redirect)}
    />
  );
}
