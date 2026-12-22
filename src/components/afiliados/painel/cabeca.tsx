import type { ReactNode } from "react";

/** Topo de cada página: sobrelinha, título enorme com ponto, subtítulo e ações à direita. */
export function CabecaPagina({
  secao,
  titulo,
  destaque,
  subtitulo,
  chip,
  ponto = true,
  children,
}: {
  secao: string;
  /** Texto do título SEM o ponto final. */
  titulo: string;
  /** Parte final do título em azul (ex.: o nome). */
  destaque?: string;
  subtitulo: ReactNode;
  chip?: ReactNode;
  /** false: títulos que já terminam em ? ou ! (nomes de peças). */
  ponto?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="cx-cabeca entra">
      <div className="cx-cabeca-texto">
        <p className="cx-sobrelinha">
          <span aria-hidden="true" className="cx-traco" />
          Poeira Tecnologia · {secao}
        </p>
        <h1 className="cx-titulo">
          {titulo}
          {destaque ? <span className="cx-titulo-destaque">{destaque}</span> : null}
          {ponto && !/[.?!…]$/.test(destaque ?? titulo) ? <span className="cx-ponto">.</span> : null}
        </h1>
        <div className="cx-subtitulo-linha">
          {chip}
          <p className="cx-subtitulo">{subtitulo}</p>
        </div>
      </div>
      {children ? <div className="cx-cabeca-acoes">{children}</div> : null}
    </header>
  );
}
