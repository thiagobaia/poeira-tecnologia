"use client";

import { enviarLeadContato } from "@/actions/lead-contato";
import { MONTE_ID, useHome } from "@/components/home/nova/home-estado";
import { mascararWhatsapp } from "@/lib/lead-contato";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

// TODO: trocar aqui se o número do atendimento mudar.
const WHATSAPP_CONTATO = "";

const LINK_PRESSA = `https://wa.me/${WHATSAPP_CONTATO}?text=${encodeURIComponent(
  "Oi, quero que monte o sistema da minha barbearia",
)}`;

/** "Sem tempo pra configurar?": deixa nome e WhatsApp e a gente monta. */
export function MontePraVoce() {
  const { nome, rotuloNome } = useHome();
  // Começa com o nome que a pessoa já digitou no hero (se digitou).
  const [nomeNegocio, setNomeNegocio] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState("");
  const [site, setSite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const nomeAtual = nomeNegocio ?? nome;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (nomeAtual.trim().length < 2) {
      toast.error("Digite o nome da sua barbearia.");
      document.getElementById("monte-nome")?.focus();
      return;
    }
    setEnviando(true);
    try {
      const r = await enviarLeadContato({
        nomeNegocio: nomeAtual.trim(),
        whatsapp,
        nicho: "BARBEARIA",
        origem: "landing-barbearia-whatsapp",
        site,
      });
      if (r.success) setEnviado(r.message);
      else {
        toast.error(r.fieldErrors?.whatsapp ?? r.message);
        if (r.fieldErrors?.whatsapp) document.getElementById("monte-whats")?.focus();
      }
    } catch {
      toast.error("Não foi possível enviar. Tente novamente.");
    }
    setEnviando(false);
  }

  return (
    <section id={MONTE_ID} className="nh-sec nh-sec--monte" aria-labelledby="nh-monte-titulo">
      <h2 id="nh-monte-titulo" className="nh-sec__h">
        Sem tempo pra configurar? A gente monta pra você.
      </h2>
      <p className="nh-sec__p">Deixe seu WhatsApp. Eu te chamo, pego seus serviços e deixo tudo pronto.</p>
      {enviado ? (
        <p className="nh-monte__ok" role="status">
          {enviado}
        </p>
      ) : (
        <form className="nh-monte" onSubmit={enviar} noValidate>
          <label className="nh-monte__label" htmlFor="monte-nome">
            {rotuloNome}
            <input
              id="monte-nome"
              className="nh-campo__input"
              type="text"
              autoComplete="organization"
              maxLength={60}
              value={nomeAtual}
              onChange={(e) => setNomeNegocio(e.target.value)}
            />
          </label>
          <label className="nh-monte__label" htmlFor="monte-whats">
            WhatsApp
            <input
              id="monte-whats"
              className="nh-campo__input"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder="(DD) 9XXXX-XXXX"
              value={whatsapp}
              onChange={(e) => setWhatsapp(mascararWhatsapp(e.target.value))}
            />
          </label>
          {/* Honeypot: invisível pra gente, robô preenche. */}
          <input
            type="text"
            name="site"
            tabIndex={-1}
            autoComplete="off"
            className="nh-hp"
            aria-hidden="true"
            value={site}
            onChange={(e) => setSite(e.target.value)}
          />
          <button type="submit" className="nh-btn nh-btn--grande" disabled={enviando}>
            {enviando ? "Enviando..." : "Quero que montem pra mim"}
          </button>
        </form>
      )}
      <a className="nh-monte__pressa" href={LINK_PRESSA} target="_blank" rel="noopener noreferrer">
        Tem pressa? Me chama agora no WhatsApp
      </a>
    </section>
  );
}
