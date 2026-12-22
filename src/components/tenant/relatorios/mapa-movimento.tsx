const DIAS = [
  { id: 1, nome: "seg", inteiro: "segunda" },
  { id: 2, nome: "ter", inteiro: "terça" },
  { id: 3, nome: "qua", inteiro: "quarta" },
  { id: 4, nome: "qui", inteiro: "quinta" },
  { id: 5, nome: "sex", inteiro: "sexta" },
  { id: 6, nome: "sáb", inteiro: "sábado" },
  { id: 0, nome: "dom", inteiro: "domingo" },
];

/** O pico e o buraco da semana, em palavras. */
export function lerMovimento(movimento: Record<string, number>) {
  const itens = Object.entries(movimento).map(([k, n]) => {
    const [dia, hora] = k.split("-").map(Number);
    return { dia, hora, n };
  });
  if (itens.length === 0) return null;
  const nome = (id: number) => DIAS.find((d) => d.id === id)!.inteiro;
  const pico = itens.reduce((a, b) => (b.n > a.n ? b : a));
  const porDia = DIAS.map((d) => ({ ...d, n: itens.filter((i) => i.dia === d.id).reduce((t, i) => t + i.n, 0) })).filter((d) => d.n > 0);
  const fraco = porDia.reduce((a, b) => (b.n < a.n ? b : a));
  return {
    pico: `${nome(pico.dia)} às ${pico.hora}h`,
    cheio: porDia.reduce((a, b) => (b.n > a.n ? b : a)).inteiro,
    fraco: porDia.length > 1 ? fraco.inteiro : null,
  };
}

/** Hora por dia da semana: quanto mais forte a cor, mais gente. */
export function MapaMovimento({ movimento }: { movimento: Record<string, number> }) {
  const horas = Object.keys(movimento).map((k) => Number(k.split("-")[1]));
  const de = Math.min(9, ...horas);
  const ate = Math.max(18, ...horas);
  const lista = Array.from({ length: ate - de + 1 }, (_, i) => de + i);
  const maior = Math.max(1, ...Object.values(movimento));
  const dias = DIAS.filter((d) => d.id !== 0 || lista.some((h) => movimento[`0-${h}`]));
  return (
    <table className="w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5">
      <caption className="sr-only">Atendimentos por hora e dia da semana</caption>
      <thead>
        <tr>
          <th className="w-9" aria-label="Hora" />
          {dias.map((d) => (
            <th key={d.id} scope="col" className="pb-1 text-sm font-normal text-aco">
              {d.nome}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lista.map((h) => (
          <tr key={h}>
            <th scope="row" className="pr-1 text-right text-sm font-normal tabular-nums text-aco">
              {h}h
            </th>
            {dias.map((d) => {
              const n = movimento[`${d.id}-${h}`] ?? 0;
              const forca = n / maior;
              return (
                <td key={d.id} className="p-0">
                  <span
                    title={`${d.inteiro}, ${h}h: ${n} ${n === 1 ? "atendimento" : "atendimentos"}`}
                    className="grid h-9 place-items-center rounded-[12px] text-sm tabular-nums"
                    style={{
                      background: n ? `color-mix(in srgb, var(--accent) ${Math.round(14 + forca * 86)}%, var(--surface))` : "var(--trilho)",
                      color: forca > 0.5 ? "var(--accent-contrast, #fff)" : n ? "var(--foreground)" : "transparent",
                    }}
                  >
                    {n}
                  </span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
