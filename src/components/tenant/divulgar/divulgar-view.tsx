"use client";

import { marcarLinkCompartilhado } from "@/actions/tenant/negocio-pronto";
import { QrBalcao } from "@/components/tenant/divulgar/qr-balcao";
import { Cartao } from "@/components/tenant/inicio/cartao";
import { AtSign, Check, Copy, Download, ExternalLink, ImageIcon, QrCode, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

/** Mensagem pronta pros clientes (a mesma do antigo card de divulgação). */
export function mensagemDivulgacao(nomeNegocio: string, siteUrl: string) {
  return `${nomeNegocio}: agora você marca seu horário direto por aqui, sem precisar me chamar. ${siteUrl}`;
}

export function useCopiarLink(siteUrl: string, tenantSlug?: string) {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopiado(true);
      // Checklist "Seu negócio está X% pronto": copiar o link conta como feito.
      if (tenantSlug) void marcarLinkCompartilhado(tenantSlug);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      toast.error("Não deu pra copiar. Segure o link e copie.");
    }
  }
  return { copiado, copiar };
}

/**
 * Link e QR code: tudo pra levar cliente até o site, em painéis na ordem de
 * uso — link, arte do story, QR do balcão, bio do Instagram e WhatsApp.
 */
export function DivulgarView({
  nomeNegocio,
  siteUrl,
  slug,
  cartazHref,
  clientes = "clientes",
  tenantSlug,
}: {
  nomeNegocio: string;
  siteUrl: string;
  slug: string | null;
  cartazHref: string;
  clientes?: string;
  tenantSlug?: string;
}) {
  const { copiado, copiar } = useCopiarLink(siteUrl, tenantSlug);
  const host = siteUrl.replace(/^https?:\/\//, "");
  const arteHref = slug ? `/api/arte-story?slug=${encodeURIComponent(slug)}` : null;

  return (
    <div className="grid gap-4">
      <section data-tom="noite" className="cartao px-5 py-10 text-center sm:py-14" aria-label="Seu link">
        <p className="cartao-apoio text-[15px]">Seus {clientes} marcam sozinhos por aqui</p>
        <a
          href={siteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 block text-[clamp(1.6rem,1rem+2.8vw,3.5rem)] leading-[1.1] tracking-[-0.055em] [overflow-wrap:anywhere] hover:underline hover:decoration-1 hover:underline-offset-8"
        >
          {host}
        </a>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={copiar} className="btn-pop gap-2">
            {copiado ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            <span aria-live="polite">{copiado ? "Copiado" : "Copiar link"}</span>
          </button>
          <a href={siteUrl} target="_blank" rel="noopener noreferrer" className="btn-suave inline-flex items-center gap-2">
            <ExternalLink className="size-4" aria-hidden />
            Abrir site
          </a>
          <a href={`https://wa.me/?text=${encodeURIComponent(mensagemDivulgacao(nomeNegocio, siteUrl))}`} target="_blank" rel="noopener noreferrer" className="btn-suave inline-flex items-center gap-2">
            <Send className="size-4" aria-hidden />
            Mandar pros {clientes}
          </a>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Cartao icone={QrCode} titulo="QR code do balcão" centro>
          <QrBalcao nome={nomeNegocio} siteUrl={siteUrl} cartazHref={cartazHref} />
        </Cartao>

        <Cartao icone={ImageIcon} titulo="Arte pro story" centro>
          {arteHref ? (
            <>
              <div className="my-auto py-7">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={arteHref} alt="Prévia da arte pro story" className="mx-auto aspect-[9/16] h-64 rounded-[20px] object-cover" />
              </div>
              <a href={arteHref} download={`story-${slug}.png`} className="btn-suave flex items-center justify-center gap-2">
                <Download className="size-4" aria-hidden />
                Baixar arte
              </a>
            </>
          ) : (
            <p className="my-auto py-10 text-center text-[15px] text-aco">A arte aparece quando o site tiver endereço.</p>
          )}
        </Cartao>

        <Cartao icone={AtSign} titulo="Na bio do Instagram" centro className="md:max-xl:col-span-2">
          <ol className="my-auto grid gap-2 py-7 text-center text-[15px] md:max-xl:grid-cols-3">
            {["Toque em Editar perfil", "Depois em Links e Adicionar link externo", "Cole o seu link e salve"].map((passo) => (
              <li key={passo} className="grid min-h-[76px] place-items-center rounded-[20px] bg-[var(--trilho)] px-5 py-3">
                {passo}
              </li>
            ))}
          </ol>
          <a href="https://www.instagram.com/accounts/edit/" target="_blank" rel="noopener noreferrer" className="btn-suave flex items-center justify-center gap-2">
            <ExternalLink className="size-4" aria-hidden />
            Abrir o Instagram
          </a>
        </Cartao>
      </div>
    </div>
  );
}
