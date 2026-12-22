import { AdminPageShell } from "@/components/admin/admin-page-shell";
import { Conexoes } from "@/components/admin/conexoes/conexoes";
import { requireSuperAdmin } from "@/lib/auth-guards";
import { dominioDeEmail, ligadas } from "@/lib/conexoes";
import { MARCA } from "@/marca";
import { existsSync } from "node:fs";
import path from "node:path";

const VIDEOS = ["pagamento", "email", "ia", "captcha", "protecao", "cloudflare"];

export const dynamic = "force-dynamic";
export const metadata = { title: "Conexões" };

export default async function ConexoesPage() {
  await requireSuperAdmin();
  const estado = ligadas();
  const comecando = !estado.pagamento || !estado.email;
  const origem = (process.env.APP_URL || process.env.AUTH_URL || `https://${MARCA.dominio}`).replace(/\/$/, "");
  return (
    <AdminPageShell
      title={comecando ? "Primeiros passos" : "Conexões"}
      description={comecando ? "O sistema já funciona. Ligue o que falta para vender: é colar a chave e pronto." : "O que está ligado no seu sistema."}
    >
      <Conexoes
        ligadas={estado}
        videos={VIDEOS.filter((v) => existsSync(path.join(process.cwd(), "public", "ajuda", `${v}.mp4`)))}
        webhook={`${origem}/api/webhooks/mercadopago`}
        noAr={origem.startsWith("https://") && !MARCA.dominio.endsWith(".invalid")}
        dominio={MARCA.dominio.endsWith(".invalid") ? "" : MARCA.dominio}
        dominioEmail={dominioDeEmail()}
      />
    </AdminPageShell>
  );
}
