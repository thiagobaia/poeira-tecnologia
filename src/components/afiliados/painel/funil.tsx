import type { Funil } from "@/lib/afiliados/painel";

function taxa(parte: number, todo: number): string | null {
  if (todo <= 0) return null;
  return `${((parte / todo) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/**
 * Funil cliques → cadastros → pagantes em barras horizontais. A largura é
 * relativa ao maior número; entre as etapas, a taxa de passagem.
 */
export function FunilBarras({ funil }: { funil: Funil }) {
  const max = Math.max(1, funil.cliques, funil.cadastros, funil.pagantes);
  const etapas = [
    { chave: "cliques", rotulo: "Cliques", valor: funil.cliques },
    { chave: "cadastros", rotulo: "Cadastros", valor: funil.cadastros, taxa: taxa(funil.cadastros, funil.cliques), de: "dos cliques" },
    { chave: "pagantes", rotulo: "Pagantes", valor: funil.pagantes, taxa: taxa(funil.pagantes, funil.cadastros), de: "dos cadastros" },
  ];
  return (
    <ol className="af-funil">
      {etapas.map((e) => (
        <li key={e.chave} data-etapa={e.chave}>
          <div className="af-funil-linha">
            <span className="af-funil-rotulo">{e.rotulo}</span>
            {e.taxa ? (
              <span className="af-funil-taxa">
                {e.taxa} {e.de}
              </span>
            ) : null}
            <span className="af-funil-valor">{e.valor.toLocaleString("pt-BR")}</span>
          </div>
          <div className="af-funil-trilho" aria-hidden="true">
            <span style={{ width: `${e.valor === 0 ? 0 : Math.max(2, (e.valor / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
