import { MARCA } from "@/marca";
import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: `Termos de uso | ${MARCA.empresa}` } };

/* Modelo inicial: revise com advogado antes de vender. */
export default function Pagina() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-5 py-16 text-[17px] leading-relaxed [&_h2]:pt-5 [&_h2]:text-xl [&_h2]:font-bold">
      <h1 className="font-display text-4xl font-extrabold">Termos de uso</h1>
      <p>{MARCA.empresa}{MARCA.documento ? `, ${MARCA.documento}` : ""}. Contato: {MARCA.email}.</p>
      <h2>O serviço</h2>
      <p>{MARCA.empresa} fornece um sistema online de site, agendamento e gestão para negócios locais.</p>
      <h2>Conta e pagamento</h2>
      <p>Quem cria a conta responde pelos dados informados e pela senha. Depois do período de teste, o uso depende de um plano ativo, que pode ser cancelado a qualquer momento.</p>
      <h2>Dados dos clientes do negócio</h2>
      <p>Os dados cadastrados pertencem ao negócio, que responde por ter permissão para usá-los.</p>
      <h2>Foro</h2>
      <p>{MARCA.cidade}.</p>
    </main>
  );
}
