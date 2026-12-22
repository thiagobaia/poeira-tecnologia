import { dadosAplicativoUnidade } from "@/lib/aplicativo-unidade";
import { requireTenantUser } from "@/lib/auth-guards";
import QRCode from "qrcode";

import { CartazPrintClient } from "./cartaz-print-client";

type CartazPageProps = {
  params: Promise<{ tenant: string }>;
};

export default async function CartazPrintPage({ params }: CartazPageProps) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const { nome, siteUrl } = await dadosAplicativoUnidade(account);
  const qr = await QRCode.toString(siteUrl, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
  });

  return (
    <CartazPrintClient
      nome={nome}
      siteUrl={siteUrl}
      qrSvg={qr}
    />
  );
}
