import { RedefinirSenhaForm } from "@/components/forms/redefinir-senha-form";
import { prisma } from "@/lib/prisma";
import { getSiteBrandLogos } from "@/lib/site-config";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Redefinir senha | Poeira Tecnologia",
  description: "Crie uma nova senha para sua conta Poeira Tecnologia.",
};

type RedefinirSenhaPageProps = {
  searchParams: Promise<{ token?: string }>;
};

const bgStyle = {
  minHeight: "100vh",
  background: `
    radial-gradient(ellipse 1200px 760px at 50% 48%, rgba(47,106,247,0.105), transparent 58%),
    radial-gradient(ellipse 900px 520px at 74% 72%, rgba(79,70,229,0.18), transparent 62%),
    radial-gradient(ellipse 700px 460px at 23% 18%, rgba(37,99,235,0.13), transparent 58%),
    linear-gradient(180deg, #07080c 0%, #050609 48%, #040506 100%)
  `,
  color: "white",
  position: "relative" as const,
  overflow: "hidden" as const,
};

export default async function RedefinirSenhaPage({ searchParams }: RedefinirSenhaPageProps) {
  const { token } = await searchParams;
  const logos = await getSiteBrandLogos();

  if (!token) {
    return <TokenInvalido logos={logos} mensagem="Link inválido ou incompleto." />;
  }

  const user = await prisma.user.findUnique({
    where: { resetToken: token },
    select: { resetTokenExpiry: true },
  });

  const tokenValido = user?.resetTokenExpiry && user.resetTokenExpiry >= new Date();

  if (!tokenValido) {
    return <TokenInvalido logos={logos} mensagem="Este link expirou ou já foi utilizado." />;
  }

  return (
    <div style={bgStyle}>
      <Noise />
      <div style={{ position: "relative", zIndex: 1 }}>
        <RedefinirSenhaForm token={token} logos={logos} />
      </div>
    </div>
  );
}

function Noise() {
  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.04, pointerEvents: "none" }} aria-hidden>
      <filter id="k-noise">
        <feTurbulence type="fractalNoise" baseFrequency="0.68" numOctaves="4" stitchTiles="stitch"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <rect width="100%" height="100%" filter="url(#k-noise)"/>
    </svg>
  );
}

function TokenInvalido({
  logos,
  mensagem,
}: {
  logos: Awaited<ReturnType<typeof getSiteBrandLogos>>;
  mensagem: string;
}) {
  return (
    <div style={{ ...bgStyle, display: "flex", flexDirection: "column" }}>
      <Noise />
      <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", flex: 1 }}>
        <header style={{ display: "flex", alignItems: "center", padding: "20px 24px" }}>
          <Link href="/">
            {logos.logoTextoBranco
              ? <img src={logos.logoTextoBranco} alt="Poeira Tecnologia" style={{ height: "28px", width: "auto" }} />
              : <span style={{ fontSize: "22px", fontWeight: 800, color: "white" }}>Poeira Tecnologia</span>
            }
          </Link>
        </header>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", padding: "48px 16px" }}>
          <div style={{
            width: "100%", maxWidth: "420px", textAlign: "center",
            borderRadius: "24px", padding: "44px",
            background: `linear-gradient(180deg, rgba(255,255,255,0.085) 0%, rgba(255,255,255,0.035) 100%), rgba(12,14,20,0.78)`,
            backdropFilter: "blur(34px)",
            borderTop: "1px solid rgba(255,255,255,0.28)",
            borderLeft: "1px solid rgba(255,255,255,0.09)",
            borderRight: "1px solid rgba(255,255,255,0.06)",
            borderBottom: "1px solid rgba(255,255,255,0.04)",
            boxShadow: "0 80px 170px rgba(0,0,0,0.78), 0 0 120px rgba(47,106,247,0.13)",
          }}>
            <div style={{ width: "56px", height: "56px", borderRadius: "16px", background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            </div>
            <p style={{ fontSize: "22px", fontWeight: 700, color: "white", marginBottom: "8px" }}>Link inválido</p>
            <p style={{ fontSize: "15px", color: "rgba(255,255,255,0.4)", marginBottom: "28px" }}>{mensagem}</p>
            <Link href="/login" style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              padding: "14px 24px", borderRadius: "11px",
              background: "linear-gradient(135deg,#1F5C3F,#1a4fd6)",
              color: "white", fontWeight: 700, fontSize: "15px", textDecoration: "none",
              boxShadow: "0 4px 24px rgba(47,106,247,.35)",
            }}>
              Solicitar novo link
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}