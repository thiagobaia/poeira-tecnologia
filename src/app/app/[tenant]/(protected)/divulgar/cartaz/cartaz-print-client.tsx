"use client";

import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const PRETO = "#0B0B0B";
const CINZA = "#4A4A4A";
const LARANJA_PLATAFORMA = "#E86A3C";

type CartazPrintClientProps = {
  nome: string;
  siteUrl: string;
  /** SVG do QR code gerado no servidor (lib qrcode). */
  qrSvg: string;
};

/** Cartaz A4 do balcão: QR code para o site. */
export function CartazPrintClient({
  nome,
  siteUrl,
  qrSvg,
}: CartazPrintClientProps) {
  // O portal no body só existe no navegador.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!mounted) return;
    const timer = setTimeout(() => window.print(), 800);
    return () => clearTimeout(timer);
  }, [mounted]);

  if (!mounted) return null;

  const endereco = siteUrl.replace(/^https?:\/\//, "");

  return createPortal(
    <div id="print-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800;900&display=swap');

        #print-root {
          font-family: 'Inter', sans-serif;
          color: ${PRETO};
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        #print-root * { margin: 0; padding: 0; box-sizing: border-box; }

        @media screen {
          #print-root .screen-wrapper {
            display: flex;
            justify-content: center;
            min-height: 100vh;
            padding: 32px 16px;
            background: #e5e5e5;
            overflow-x: auto;
          }
          #print-root .page { box-shadow: 0 4px 24px rgba(0,0,0,0.18); }
        }

        @media print {
          #print-root .no-print { display: none !important; }
          #print-root .screen-wrapper { display: block !important; padding: 0 !important; }
          #print-root .page { height: 297mm !important; box-shadow: none !important; }
        }

        #print-root .page {
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 210mm;
          height: 297mm;
          padding: 22mm 20mm 18mm;
          overflow: hidden;
          background: #fff;
          text-align: center;
        }
        #print-root .faixa {
          width: 36mm;
          height: 3mm;
          background: ${LARANJA_PLATAFORMA};
          border-radius: 2mm;
        }
        #print-root .nome {
          margin-top: 10mm;
          font-size: 40pt;
          font-weight: 900;
          line-height: 1.05;
          letter-spacing: -0.02em;
          text-wrap: balance;
        }
        #print-root .chamada {
          margin-top: 8mm;
          font-size: 24pt;
          font-weight: 800;
          line-height: 1.15;
        }
        #print-root .chamada em {
          font-style: normal;
          color: ${LARANJA_PLATAFORMA};
        }
        #print-root .qr {
          margin-top: 12mm;
          width: 120mm;
          height: 120mm;
          padding: 6mm;
          border: 1.2mm solid ${PRETO};
          border-radius: 6mm;
        }
        #print-root .qr svg { display: block; width: 100%; height: 100%; }
        #print-root .camera {
          margin-top: 7mm;
          font-size: 18pt;
          font-weight: 800;
        }
        #print-root .endereco {
          margin-top: 2mm;
          font-size: 12pt;
          color: ${CINZA};
          word-break: break-all;
        }
      `}</style>

      <button
        type="button"
        className="no-print"
        onClick={() => window.print()}
        style={{
          position: "fixed",
          top: 16,
          right: 16,
          zIndex: 9999,
          padding: "10px 20px",
          border: "none",
          borderRadius: 8,
          background: PRETO,
          color: "#fff",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Imprimir
      </button>

      <div className="screen-wrapper">
        <div className="page">
          <div className="faixa" aria-hidden />
          <h1 className="nome">{nome}</h1>
          <p className="chamada">
            Agende seu horário <em>pelo celular</em>
          </p>
          <div className="qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          <p className="camera">Aponte a câmera do celular</p>
          <p className="endereco">{endereco}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
