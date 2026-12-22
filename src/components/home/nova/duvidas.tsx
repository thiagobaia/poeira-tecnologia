"use client";

import { MONTE_ID, useHome } from "@/components/home/nova/home-estado";

/** Dúvidas: texto simples que abre e fecha, no máximo cinco. */
export function Duvidas() {
  const { oferta } = useHome();
  const itens = [
    {
      p: "Precisa de cartão pra testar?",
      r: <>Não. São {oferta.diasTrial} dias grátis, sem cartão.</>,
    },
    {
      p: "Meu cliente precisa baixar aplicativo?",
      r: <>Não. Ele marca pelo seu link, só com nome e WhatsApp.</>,
    },
    {
      p: "Funciona no celular?",
      r: <>Sim, o painel e o seu site funcionam no celular.</>,
    },
    {
      p: "Posso cancelar?",
      r: <>Pode, quando quiser, pelo próprio painel.</>,
    },
    {
      p: "E se eu não souber configurar?",
      r: (
        <>
          A gente monta pra você. É só deixar seu <a href={`#${MONTE_ID}`}>WhatsApp acima</a>.
        </>
      ),
    },
  ];
  return (
    <section className="nh-sec nh-sec--duvidas" aria-labelledby="nh-duvidas-titulo">
      <h2 id="nh-duvidas-titulo" className="nh-sec__h">
        Dúvidas
      </h2>
      <div className="nh-duvidas">
        {itens.map((i) => (
          <details key={i.p} className="nh-duvida">
            <summary>{i.p}</summary>
            <p>{i.r}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
