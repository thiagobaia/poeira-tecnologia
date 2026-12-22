/**
 * Lê o que a IA do WhatsApp devolveu e diz o que fazer: rodar uma ação, falar
 * com o cliente ou chamar a equipe.
 *
 * O combinado é um objeto JSON, mas alguns modelos (DeepSeek, por exemplo)
 * escrevem a ação no formato interno deles. Esse formato também é entendido, e
 * o que não der para entender NUNCA vai para o cliente: volta `invalida`.
 */
export type RespostaIa = { acao?: string; args?: unknown; mensagem?: string; equipe?: boolean; invalida?: boolean };

const CHAMADA = /<[^<>]*\binvoke\s+name="([^"]+)"[^<>]*>([\s\S]*?)(?=<[^<>]*\binvoke\b|$)/;
const PARAMETRO = /<[^<>/]*\bparameter\s+name="([^"]+)"([^<>]*)>([\s\S]*?)<\/[^<>]*\bparameter\s*>/g;
/** Sobra de comando de ferramenta ou de JSON quebrado: não é conversa. */
const COMANDO = /DSML|<[^<>]*\b(invoke|tool_calls?|function_calls?|parameter)\b|"(acao|mensagem|args)"\s*:/i;

function valor(texto: string, atributos: string): unknown {
  if (!/string="false"/.test(atributos)) return texto.trim();
  try {
    return JSON.parse(texto);
  } catch {
    return texto.trim();
  }
}

export function lerResposta(bruto: string, marcaAtendente: string): RespostaIa {
  const t = bruto.trim();

  const chamada = CHAMADA.exec(t);
  if (chamada) {
    const args = Object.fromEntries([...chamada[2].matchAll(PARAMETRO)].map((p) => [p[1], valor(p[3], p[2])]));
    return { acao: chamada[1].trim(), args };
  }

  const i = t.indexOf("{");
  const j = t.lastIndexOf("}");
  if (i >= 0 && j > i) {
    try {
      const o = JSON.parse(t.slice(i, j + 1)) as Record<string, unknown>;
      return {
        acao: typeof o.acao === "string" ? o.acao : undefined,
        args: o.args,
        mensagem: typeof o.mensagem === "string" ? o.mensagem.trim() : undefined,
        equipe: o.equipe === true,
      };
    } catch {
      // cai no texto solto
    }
  }
  if (t.includes(marcaAtendente)) return { equipe: true };
  return COMANDO.test(t) ? { invalida: true } : { mensagem: t };
}
