"use client";

import { Download, Printer } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** QR code do balcão: o cliente aponta a câmera e cai direto no site. */
export function QrBalcao({
  nome,
  siteUrl,
  cartazHref,
}: {
  nome: string;
  siteUrl: string;
  cartazHref: string;
}) {
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    QRCode.toDataURL(siteUrl, { width: 1024, margin: 2, errorCorrectionLevel: "M" })
      .then(setQr)
      .catch(() => setQr(null));
  }, [siteUrl]);

  const nomeArquivo = `qr-code-${nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}.png`;

  return (
    <>
      <div className="my-auto py-7">
        <div className="mx-auto size-64 overflow-hidden rounded-[24px] bg-white p-3 ring-1 ring-border">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={`QR code para ${siteUrl}`} className="size-full" />
          ) : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <a href={qr ?? undefined} download={nomeArquivo} aria-disabled={!qr} className="btn-suave flex items-center justify-center gap-2 !px-2">
          <Download className="size-4" aria-hidden />
          Baixar
        </a>
        <a href={cartazHref} target="_blank" rel="noopener noreferrer" className="btn-suave flex items-center justify-center gap-2 !px-2">
          <Printer className="size-4" aria-hidden />
          Imprimir
        </a>
      </div>
    </>
  );
}
