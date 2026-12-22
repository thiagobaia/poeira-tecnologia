"use client";

import { CardFerramenta, type CardFerramentaDados } from "@/components/ferramentas/card-ferramenta";
import { categoriaFerramentaLabel } from "@/lib/ferramentas-publico";
import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

export type ItemVitrineFerramenta = CardFerramentaDados & {
  categoria: string;
  tags: string[];
};

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Busca e filtro por categoria no navegador; o HTML inicial já traz todos os itens. */
export function VitrineFerramentas({ itens }: { itens: ItemVitrineFerramenta[] }) {
  const params = useSearchParams();
  const [busca, setBusca] = useState(params.get("busca") ?? "");
  const [categoria, setCategoria] = useState<string | null>(null);

  const categorias = useMemo(
    () => [...new Set(itens.map((i) => i.categoria))],
    [itens],
  );

  const q = normalizar(busca.trim());
  const filtrados = itens.filter((i) => {
    if (categoria && i.categoria !== categoria) return false;
    if (!q) return true;
    return normalizar(
      [i.nome, i.descricaoCurta ?? "", ...i.tags].join(" "),
    ).includes(q);
  });

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <div style={{ display: "grid", gap: 14, width: "100%", maxWidth: 720, marginInline: "auto" }}>
        <label className="pp-sr" htmlFor="busca-ferramenta">
          Buscar ferramenta
        </label>
        <div style={{ position: "relative" }}>
          <Search
            aria-hidden
            size={20}
            style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", opacity: 0.55 }}
          />
          <input
            id="busca-ferramenta"
            type="search"
            className="pp-campo"
            style={{ paddingLeft: 46 }}
            placeholder="Buscar por nome ou assunto"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
        {categorias.length > 1 ? (
          <div className="pp-chips" style={{ justifyContent: "center", flexWrap: "wrap" }} role="group" aria-label="Filtrar por tipo">
            <button
              type="button"
              className="pp-chip"
              aria-pressed={categoria === null}
              onClick={() => setCategoria(null)}
            >
              Todas
            </button>
            {categorias.map((c) => (
              <button
                key={c}
                type="button"
                className="pp-chip"
                aria-pressed={categoria === c}
                onClick={() => setCategoria(categoria === c ? null : c)}
              >
                {categoriaFerramentaLabel(c)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {filtrados.length === 0 ? (
        <p className="pp-vazio">Nenhuma ferramenta com essa busca. Tente outra palavra.</p>
      ) : (
        <ul className="pp-grade pp-grade--3">
          {filtrados.map((f, i) => (
            <CardFerramenta key={f.id} f={f} prioridade={i < 3} />
          ))}
        </ul>
      )}
    </div>
  );
}
