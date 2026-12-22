"use client";

import { CTA_FINAL_ID, HERO_ID, OFERTA_ID, useHome } from "@/components/home/nova/home-estado";
import { useEffect, useState, type FormEvent } from "react";

/**
 * Celular (< 900px): depois que o hero sai da tela, uma barra fina com o
 * campo do nome. Some quando o hero ou a oferta estão visíveis.
 */
export function BarraFixa() {
  const { nome, setNome, irParaHero, rotuloNome } = useHome();
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const hero = document.getElementById(HERO_ID);
    const oferta = document.getElementById(OFERTA_ID);
    if (!hero || !oferta) return;
    // CTA final (landing de barbearia) também tem o campo: a barra some lá.
    const alvos = [hero, oferta, document.getElementById(CTA_FINAL_ID)].filter(
      (el): el is HTMLElement => el !== null,
    );
    const vendo = new Map<Element, boolean>();
    const obs = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => vendo.set(e.target, e.isIntersecting));
      setVisivel(alvos.every((el) => !vendo.get(el)));
    });
    alvos.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  function ver(e: FormEvent) {
    e.preventDefault();
    irParaHero();
  }

  return (
    <form
      className="nh-barra"
      data-visivel={visivel || undefined}
      aria-hidden={!visivel}
      inert={!visivel}
      onSubmit={ver}
    >
      <label htmlFor="barra-nome" className="nh-sr">
        {rotuloNome}
      </label>
      <input
        id="barra-nome"
        className="nh-campo__input"
        type="text"
        autoComplete="organization"
        placeholder={rotuloNome}
        maxLength={60}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />
      <button type="submit" className="nh-btn">
        Ver
      </button>
    </form>
  );
}
