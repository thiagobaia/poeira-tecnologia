"use client";

import { Star } from "lucide-react";
import { useState, useTransition } from "react";
import { avaliar } from "./acoes";

const DIZ = ["", "Ruim", "Podia ser melhor", "Foi ok", "Gostei", "Adorei"];
const TITULO = "text-[clamp(1.9rem,7vw,2.75rem)] font-normal leading-[1.08] tracking-[-0.045em]";

export function AvaliarForm({ tenant, codigo, negocio, servico, profissional, jaAvaliou }: { tenant: string; codigo: string; negocio: string; servico: string; profissional: string; jaAvaliou: boolean }) {
  const [nota, setNota] = useState(0);
  const [texto, setTexto] = useState("");
  const [feito, setFeito] = useState(jaAvaliou);
  const [erro, setErro] = useState("");
  const [enviando, comecar] = useTransition();

  if (feito) {
    return (
      <div role="status">
        <h1 className={TITULO}>Obrigado pela avaliação!</h1>
        <p className="mt-4 text-lg text-[#5b6167]">{negocio}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!nota) return setErro("Toque nas estrelas para dar a nota.");
        comecar(async () => {
          const r = await avaliar(tenant, codigo, nota, texto).catch(() => ({ ok: false, erro: "Não deu para enviar. Tente de novo." }));
          if (r.ok) setFeito(true);
          else setErro(r.erro ?? "Não deu para enviar.");
        });
      }}
    >
      <h1 className={TITULO}>Como foi o atendimento?</h1>
      <p className="mt-4 text-lg text-[#5b6167]">
        {[servico, `com ${profissional}`].filter(Boolean).join(" ")}, {negocio}
      </p>

      <fieldset className="mt-9">
        <legend className="sr-only">Nota de 1 a 5</legend>
        <div className="flex justify-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="grid size-14 cursor-pointer place-items-center rounded-full transition-transform duration-150 active:scale-90 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#1d1d1f] motion-reduce:transition-none">
              <input type="radio" name="nota" value={n} checked={nota === n} onChange={() => { setNota(n); setErro(""); }} className="sr-only" aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}: ${DIZ[n]}`} />
              <Star className="size-10 transition-colors duration-150" strokeWidth={1.4} fill={n <= nota ? "#f5b400" : "transparent"} color={n <= nota ? "#f5b400" : "#a7adb3"} aria-hidden />
            </label>
          ))}
        </div>
        <p className="mt-2 min-h-7 text-lg" aria-live="polite">{DIZ[nota]}</p>
      </fieldset>

      <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={600} rows={4} aria-label="Conte mais (se quiser)" placeholder="Conte mais, se quiser" className="mt-5 w-full resize-none rounded-[24px] bg-[#f1f3f5] px-6 py-5 text-base outline-none placeholder:text-[#646b72] focus-visible:ring-2 focus-visible:ring-[#1d1d1f]" />
      {erro ? <p role="alert" className="mt-3 text-base text-[#b3261e]">{erro}</p> : null}
      <button type="submit" disabled={enviando} className="mt-5 h-14 w-full rounded-full bg-[#1d1d1f] text-[17px] font-medium text-white transition-opacity disabled:opacity-60">
        {enviando ? "Enviando…" : "Enviar avaliação"}
      </button>
      <p className="mt-4 text-[15px] text-[#5b6167]">Sua avaliação pode aparecer no site, com seu primeiro nome.</p>
    </form>
  );
}
