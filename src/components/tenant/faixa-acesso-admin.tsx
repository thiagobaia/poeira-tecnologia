/** Faixa do "acessar como cliente": sempre visível no topo enquanto ativo. */
export function FaixaAcessoAdmin({ nomeConta, demo = false }: { nomeConta: string; demo?: boolean }) {
  return (
    <div className="shrink-0 bg-[var(--color-destructive,#b42318)] text-white">
      <form
        method="post"
        action="/api/admin/clientes/sair-acesso"
        className="container-tenant flex flex-wrap items-center justify-between gap-3 py-2.5 text-[15px]"
      >
        {demo ? (
          <p>
            Editando a demo de <strong>{nomeConta}</strong>
          </p>
        ) : (
          <p>
            Você está acessando a conta de <strong>{nomeConta}</strong> como administrador
          </p>
        )}
        <button
          type="submit"
          className="shrink-0 rounded-lg bg-white px-3 py-1.5 font-semibold text-[var(--color-destructive,#b42318)]"
        >
          {demo ? "Voltar ao admin" : "Sair"}
        </button>
      </form>
    </div>
  );
}
