"use client";

import { CampoNome } from "@/components/home/nova/campo-nome";
import { LinhaDesafio } from "@/components/home/nova/hero-cadastro";
import { OFERTA_ID, useHome } from "@/components/home/nova/home-estado";
import { formatarReais, NICHO_HOME_LABEL } from "@/lib/home-nicho";

/** A oferta: a única faixa escura do miolo. Preço e plano vêm do banco. */
export function Oferta() {
  const { comFundador, oferta, lote, nicho } = useHome();

  if (!comFundador || !oferta.ancora || !lote) {
    return (
      <section id={OFERTA_ID} className="nh-oferta" aria-labelledby="nh-oferta-titulo">
        <h2 id="nh-oferta-titulo" className="nh-oferta__h">
          Tudo isso pronto em minutos.
        </h2>
        <p className="nh-oferta__linha">
          {oferta.diasTrial} dias grátis. Sem cartão.
        </p>
        <CampoNome id="oferta-nome" variante="compacto" />
      </section>
    );
  }

  const vagas = lote.vagasRestantes;
  return (
    <section id={OFERTA_ID} className="nh-oferta" aria-labelledby="nh-oferta-titulo">
      <p className="nh-oferta__eyebrow">Vaga de Fundador</p>
      <h2 id="nh-oferta-titulo" className="nh-oferta__h">
        {oferta.ancora.nome} por {formatarReais(lote.preco)}.
        <br />
        Para sempre.
      </h2>
      <div className="nh-oferta__detalhes">
        <p className="nh-oferta__linha">
          De <s>{formatarReais(oferta.ancora.preco)}</s> por mês
        </p>
        <p className="nh-oferta__linha">
          {nicho
            ? `${vagas === 1 ? "Resta 1 vaga" : `Restam ${vagas} vagas`} de Fundador para ${NICHO_HOME_LABEL[nicho].toLowerCase()}.`
            : "Vagas limitadas por segmento."}
        </p>
      </div>
      <CampoNome id="oferta-nome" variante="compacto" linha={<LinhaDesafio />} />
    </section>
  );
}
