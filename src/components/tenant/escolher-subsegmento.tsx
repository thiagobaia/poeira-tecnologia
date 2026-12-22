"use client";

import { definirSubsegmentoInicial } from "@/actions/tenant/subsegmento";
import { SubSegmentoPetshopCards } from "@/components/forms/nicho-cadastro-cards";
import { SubSegmentoEsteticaCards } from "@/components/forms/sub-segmento-estetica-cards";
import { TelaEntrada } from "@/components/tenant/boas-vindas";
import s from "@/components/tenant/boas-vindas.module.css";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/**
 * Tela única antes do painel, para conta de pet shop ou estética que nasceu
 * sem subsegmento (cadastro pela home). Um toque salva e segue.
 */
export function EscolherSubsegmento({
  tenantSlug,
  unidadeId,
  nicho,
  nomeNegocio,
}: {
  tenantSlug: string;
  unidadeId: string;
  nicho: "PETSHOP" | "ESTETICA";
  nomeNegocio: string;
}) {
  const router = useRouter();
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [erro, setErro] = useState<string | undefined>();
  const [salvando, startTransition] = useTransition();

  function escolher(valor: string) {
    if (salvando) return;
    setEscolhido(valor);
    setErro(undefined);
    startTransition(async () => {
      const res = await definirSubsegmentoInicial(tenantSlug, unidadeId, valor).catch(
        () => ({ success: false, message: "Não foi possível salvar. Tente de novo." }),
      );
      if (!res.success) {
        setErro(res.message ?? "Não foi possível salvar. Tente de novo.");
        setEscolhido(null);
        return;
      }
      router.refresh();
    });
  }

  return (
    <TelaEntrada
      total={1}
      indice={0}
      chave="subsegmento"
    >
      <p className={s.selo}>{nomeNegocio}</p>
      <h1 className={s.titulo}>
        {nicho === "PETSHOP" ? "Qual é o seu tipo de pet shop?" : "Qual é o seu tipo de estética?"}
      </h1>
      <p className={s.texto}>
        Com isso o painel já abre com a agenda, os serviços e os nomes certos pro seu negócio.
      </p>
      <div aria-busy={salvando}>
        {nicho === "PETSHOP" ? (
          <SubSegmentoPetshopCards
            variant="light"
            value={escolhido as never}
            onSelect={escolher}
            error={erro}
          />
        ) : (
          <SubSegmentoEsteticaCards
            variant="light"
            value={escolhido as never}
            onSelect={escolher}
            error={erro}
          />
        )}
      </div>
      <p className={s.dica} role="status">
        {salvando ? "Preparando seu painel..." : ""}
      </p>
    </TelaEntrada>
  );
}
