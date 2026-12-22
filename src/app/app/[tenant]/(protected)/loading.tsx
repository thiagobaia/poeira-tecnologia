/** Aparece na hora do clique, enquanto a tela nova carrega. */
export default function Carregando() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="grid animate-pulse gap-4 pt-2">
      <div className="mb-4 h-11 w-56 rounded-full bg-foreground/[0.07]" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="cartao h-36" />
        ))}
      </div>
      <div className="cartao h-80" />
    </div>
  );
}
