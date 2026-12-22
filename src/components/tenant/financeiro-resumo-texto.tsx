import { Cartao } from "@/components/tenant/inicio/cartao";
import { TextQuote } from "lucide-react";

/** O período em uma frase, com os valores em destaque. */
export function FinanceiroResumoTexto({ texto }: { texto: string }) {
  return (
    <Cartao icone={TextQuote} titulo="Em uma frase">
      <p className="my-auto text-pretty pt-5 text-[17px] leading-relaxed text-aco">
        {texto.split(/(R\$\s?\d[\d.]*(?:,\d+)?|\d+(?:[.,]\d+)?%)/g).map((parte, i) =>
          /^R\$|%$/.test(parte) ? (
            <span key={i} className="font-medium text-foreground">
              {parte}
            </span>
          ) : (
            parte
          ),
        )}
      </p>
    </Cartao>
  );
}
