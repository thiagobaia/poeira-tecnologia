import { MARCA } from "@/marca";
import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: `Política de privacidade | ${MARCA.empresa}` } };

/* Modelo inicial: revise com advogado antes de vender. */
export default function Pagina() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-16 text-[17px] leading-relaxed [&_h2]:pt-5 [&_h2]:text-xl [&_h2]:font-bold">
      <h1 className="font-display text-4xl font-extrabold">Política de privacidade</h1>
      <p>{MARCA.empresa}{MARCA.documento ? `, ${MARCA.documento}` : ""}. Contato: {MARCA.email}.</p>
      <h2>O que guardamos</h2>
      <p>Dados de cadastro, de uso do sistema e os que o negócio registra sobre os próprios clientes.</p>
      <h2>Para que usamos</h2>
      <p>Para prestar o serviço, cobrar, dar suporte e cumprir obrigações legais. Não vendemos dados.</p>
      <h2>Com quem compartilhamos</h2>
      <p>Só com fornecedores necessários ao serviço, como hospedagem, pagamento e envio de e-mail.</p>
      <h2>Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão pelo e-mail {MARCA.email}, como prevê a LGPD.</p>
    </main>
  );
}
