import { vincularAfiliadoPorCodigo } from "@/lib/afiliado-comissao";
import { lerRefDoCookie } from "@/lib/afiliado-indicacao";

/** Código do afiliado guardado no cookie plataforma_ref (formato antigo ou novo). */
export async function codigoAfiliadoDoCookie(): Promise<string | null> {
  return (await lerRefDoCookie())?.codigo ?? null;
}

/** Conta já logada (compra de ferramenta, pedido de serviço): vincula ao afiliado do cookie. */
export async function vincularAfiliadoDaContaLogada(
  accountId: string | null | undefined,
) {
  if (!accountId) return;
  await vincularAfiliadoPorCodigo(accountId, await codigoAfiliadoDoCookie());
}
