import { AuthProvider } from "@/components/providers/auth-provider";
import { OrigemCapture } from "@/components/tracking/origem-capture";
import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { Toaster } from "sonner";
import "./globals.css";

/* Fontes servidas localmente (public/fonts) em vez de next/font/google: o
   Turbopack falha de forma intermitente ao buscar as fontes na VPS. Mesmo
   padrão já aplicado nos temas e nas telas de login. */
/* Cada família é um único arquivo variável: declarar um peso por arquivo
   fazia o navegador baixar o mesmo woff2 várias vezes (URLs diferentes),
   atrasando a troca de fonte e o LCP. Um src com faixa de peso = 1 download. */
const bricolage = localFont({
  src: "../../public/fonts/outfit/600-normal.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-bricolage",
  display: "swap",
});

const sourceSans = localFont({
  src: "../../public/fonts/source-sans-3/400-normal.woff2",
  weight: "200 900",
  style: "normal",
  variable: "--font-source-sans",
  display: "swap",
});

const geistMono = localFont({
  src: "../../public/fonts/geist-mono/400-normal.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-geist-mono",
  display: "swap",
});

/** Design system de cobrança (Meu Plano / checkout downgrade). */
const fraunces = localFont({
  src: [
    { path: "../../public/fonts/fraunces/500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/fraunces/600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-fraunces",
  display: "swap",
  // Só as telas de cobrança usam: não disputa banda com a fonte do LCP.
  preload: false,
});

const inter = localFont({
  src: "../../public/fonts/inter/400-normal.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

/** Painel do negócio e da conta (só carrega onde é usada). */
const jakartaSans = localFont({
  src: "../../public/fonts/plus-jakarta-sans/variavel.woff2",
  weight: "200 800",
  style: "normal",
  variable: "--font-painel",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  // Sem isso as imagens de compartilhamento saem com URL de localhost.
  metadataBase: new URL("https://poeira.tech"),
  title: "Poeira Tecnologia — Gestão para negócios locais",
  description:
    "Agendamentos, clientes e o dia a dia do seu negócio rodando por baixo — para barbearias, pet shops e estéticas.",
  icons: {
    icon: "/api/favicon",
    apple: "/api/favicon",
  },
};

const GOOGLE_ADS_ID = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${bricolage.variable} ${sourceSans.variable} ${geistMono.variable} ${fraunces.variable} ${inter.variable} ${jakartaSans.variable} h-full antialiased`}
    >
      <body className="h-full bg-background font-sans text-base text-foreground">
        <AuthProvider>{children}</AuthProvider>
        <Toaster position="top-center" richColors closeButton />
        <OrigemCapture />
        {GOOGLE_ADS_ID ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`}
              strategy="afterInteractive"
            />
            <Script id="gads" strategy="afterInteractive">{`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${GOOGLE_ADS_ID}');
            `}</Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
