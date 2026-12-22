import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT =
  "Qual serviço da sua barbearia dá mais lucro por minuto? — Poeira Tecnologia, teste 7 dias grátis";

const INK = "#0e0d0c";
const LIGHT = "#f4f1ea";
const LIGHT_2 = "#c8c1b5";
const HOT = "#ff7a4d";

/**
 * Arte de compartilhamento (og/twitter) da landing de barbearia: a pergunta
 * do hero, o cursor esperando resposta e a resposta borrada logo abaixo —
 * o mesmo gap de curiosidade da página, dentro do preview do WhatsApp.
 */
export async function renderOgBarbearia() {
  const [display, mono] = await Promise.all([
    readFile(join(process.cwd(), "assets/og/bricolage-800.ttf")),
    readFile(join(process.cwd(), "assets/og/geist-mono-500.ttf")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: `radial-gradient(90% 90% at 100% 100%, rgba(255,122,77,0.22), ${INK} 60%)`,
          color: LIGHT,
          fontFamily: "Bricolage",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 84,
            lineHeight: 1,
            letterSpacing: "-0.04em",
            flexWrap: "wrap",
            maxWidth: 1060,
          }}
        >
          <span style={{ marginRight: 20 }}>Qual serviço da sua barbearia dá mais</span>
          <span
            style={{
              color: HOT,
              borderBottom: `7px solid ${HOT}`,
              paddingBottom: 2,
            }}
          >
            lucro por minuto
          </span>
          <span>?</span>
          <span
            style={{
              width: 9,
              height: 60,
              marginLeft: 10,
              marginTop: 8,
              background: HOT,
              borderRadius: 3,
            }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "18px 26px 20px",
              borderRadius: 20,
              background: "#1c1a17",
              border: "1px solid rgba(244,241,234,0.12)",
            }}
          >
            <span
              style={{
                fontFamily: "Mono",
                fontSize: 20,
                letterSpacing: "0.12em",
                color: LIGHT_2,
                display: "flex",
                alignItems: "center",
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  background: HOT,
                  marginRight: 10,
                }}
              />
              SUA RESPOSTA
            </span>
            <span style={{ fontSize: 52, marginTop: 4, filter: "blur(12px)" }}>
              Barba · R$ 2,40/min
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontSize: 44, letterSpacing: "-0.03em" }}>Poeira Tecnologia</span>
            <span style={{ fontFamily: "Mono", fontSize: 22, color: LIGHT_2, marginTop: 6 }}>
              7 dias grátis · sem cartão
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Bricolage", data: display, weight: 800, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
    },
  );
}
