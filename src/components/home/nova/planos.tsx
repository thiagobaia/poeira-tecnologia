"use client";

import { useHome } from "@/components/home/nova/home-estado";
import { formatarReais } from "@/lib/home-nicho";

import type { PlanoVitrine } from "@/lib/planos-vitrine";

export type PlanoHome = PlanoVitrine;

/** Planos da vitrine, do banco. O botão leva ao campo do nome no hero. */
export function Planos({ planos }: { planos: PlanoHome[] }) {
  const { irParaHero } = useHome();
  if (planos.length === 0) return null;
  return (
    <section className="nh-planos" aria-labelledby="nh-planos-titulo">
      <p className="nh-planos__pre">Prefere um plano normal?</p>
      <h2 id="nh-planos-titulo" className="nh-planos__h">
        Planos
      </h2>
      <ul className="nh-planos__lista">
        {planos.map((p) => (
          <li key={p.id} className="nh-plano">
            <h3 className="nh-plano__nome">{p.nome}</h3>
            <p className="nh-plano__preco">
              {p.precoPromocional !== null ? (
                <>
                  <s>{formatarReais(p.preco)}</s>{" "}
                  <strong>{formatarReais(p.precoPromocional)}</strong>
                </>
              ) : (
                <strong>{formatarReais(p.preco)}</strong>
              )}
              <span> por mês</span>
            </p>
            <ul className="nh-plano__itens">
              <li>
                {p.maxUnidades === 1 ? "1 unidade" : `Até ${p.maxUnidades} unidades`}
              </li>
              <li>Profissionais e atendimentos sem limite</li>
            </ul>
            <button type="button" className="nh-btn" onClick={irParaHero}>
              Começar com este
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
