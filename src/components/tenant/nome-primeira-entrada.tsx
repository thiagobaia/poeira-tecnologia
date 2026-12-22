"use client";

import { linkPainelNoSubdominio } from "@/actions/auth/painel-handoff";
import { salvarNomeUnidade, salvarSlug } from "@/actions/tenant/subdominio";
import { TelaEntrada } from "@/components/tenant/boas-vindas";
import s from "@/components/tenant/boas-vindas.module.css";
import type { TextosPrimeiraEntrada } from "@/lib/primeira-entrada";
import { sugerirSlug } from "@/lib/subdominio-slug";
import { useState, useTransition } from "react";

/**
 * Conta do quiz (nasce "Minha Barbearia", endereço sorteado): antes dos 3
 * passos, só o nome. O endereço sai dele sozinho; dá pra trocar no passo 3.
 */
export function NomePrimeiraEntrada({
  tenantSlug,
  textos,
}: {
  tenantSlug: string;
  textos: TextosPrimeiraEntrada;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, start] = useTransition();
  const valido = nome.trim().length >= 2;
  const prep = textos.negocioPossessivo.startsWith("sua") ? "da" : "do";

  function continuar() {
    setErro(null);
    start(async () => {
      const r = await salvarNomeUnidade(tenantSlug, nome);
      if (!r.success) {
        setErro(r.message);
        return;
      }
      // Endereço igual ao nome; já entra logado nele (o link vem junto).
      const auto = sugerirSlug(nome.trim());
      const novo = auto ? await salvarSlug(tenantSlug, auto, "/painel").catch(() => null) : null;
      if (novo?.success && novo.slug !== tenantSlug && novo.link) {
        window.location.assign(novo.link);
        return;
      }
      if (!window.location.hostname.startsWith(`${tenantSlug}.`)) {
        const link = await linkPainelNoSubdominio(tenantSlug, "/painel").catch(() => null);
        if (link) {
          window.location.assign(link);
          return;
        }
      }
      window.location.assign(window.location.pathname);
    });
  }

  return (
    <TelaEntrada total={1} indice={0} chave="nome">
      <h1 className={s.titulo}>
        Qual o nome {prep} {textos.negocioPossessivo}?
      </h1>
      <p className={s.texto}>É o nome que seus {textos.clientes} vão ver no site e no agendamento.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valido && !pendente) continuar();
        }}
      >
        <label htmlFor="primeira-nome" className={s.srOnly}>
          Nome {prep} {textos.negocio}
        </label>
        <input
          id="primeira-nome"
          autoFocus
          maxLength={60}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={textos.exemploNome}
          className={s.campo}
        />
        <p role="alert" className={s.erro}>
          {erro}
        </p>
        <button type="submit" disabled={!valido || pendente} className={s.principal}>
          {pendente ? "Salvando…" : "Continuar →"}
        </button>
      </form>
    </TelaEntrada>
  );
}
